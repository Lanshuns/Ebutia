import { send, type ChatbotJob, type JobPlace, type JobState } from './messages';
import { isGeminiPaused, pauseGemini, resumeGemini } from './geminiPause';
import { loadSettings } from './settings';
import { Turn } from './turn';

const OPEN_LIMIT_MS = 30_000;
const SEND_LIMIT_MS = 75_000;
const WRITING_LIMIT_MS = 45_000;

export type JobNews = JobState | 'queued' | 'retrying' | 'blocked' | 'unanswered';

export type JobRequest = Omit<ChatbotJob, 'place' | 'isPrivate'>;

export class Job {
  private id = '';
  private isOpen = false;
  private isDone = false;
  private isRetry = false;
  private isStopped = false;
  private readonly turn = new Turn();
  private place: JobPlace = 'hidden';
  private timer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly request: JobRequest,
    private readonly onNews: (news: JobNews, draft?: string) => void,
  ) {}

  async start(place: JobPlace = 'hidden'): Promise<void> {
    this.place = place;
    this.isOpen = false;
    if (place === 'hidden') {
      if (this.request.purpose.kind !== 'followUp') await this.turn.take(() => this.onNews('queued'));
      if (this.isStopped) return this.turn.leave();
      if (await isGeminiPaused()) return this.giveUp('blocked');
    }
    const { saveToGemini } = await loadSettings();
    const url = await send('startJob', { ...this.request, isPrivate: !saveToGemini, place }).catch(() => undefined);
    if (!url) return this.giveUp('unanswered');
    this.id = url.split('ebutia=')[1];
    if (this.isStopped) this.end();
    else this.expectWithin(OPEN_LIMIT_MS);
  }

  stop(): void {
    this.isStopped = true;
    this.turn.leave();
    clearTimeout(this.timer);
    this.id = '';
  }

  cancel(): void {
    this.end();
    this.stop();
  }

  private end(): void {
    if (this.id && !this.isDone && this.place === 'hidden') void send('endJob', this.id);
    this.id = '';
  }

  changed(id: string, state: JobState, draft?: string): void {
    if (id !== this.id) return;
    if (state === 'opened') this.isOpen = true;
    if (state === 'answered') {
      this.isDone = true;
      this.turn.leave();
    }
    const isOver = state === 'refused' || state === 'failed' || state === 'closed';
    if (isOver && !this.isOpen) {
      void pauseGemini();
      return this.giveUp('blocked');
    }
    if (isOver) return this.tryOnceMore();
    if (state === 'opened') this.expectWithin(SEND_LIMIT_MS);
    else if (state === 'sent' || state === 'writing') this.expectWithin(WRITING_LIMIT_MS);
    else clearTimeout(this.timer);
    if (state === 'answered' && this.place === 'window') void resumeGemini();
    this.onNews(state, draft);
  }

  private tryOnceMore(): void {
    if (this.isRetry || this.place !== 'hidden') this.giveUp('unanswered');
    else void this.retry();
  }

  private async retry(): Promise<void> {
    this.isRetry = true;
    this.end();
    this.onNews('retrying');
    await this.start();
  }

  private giveUp(news: 'blocked' | 'unanswered'): void {
    this.cancel();
    this.onNews(news);
  }

  private expectWithin(ms: number): void {
    clearTimeout(this.timer);
    if (this.place === 'hidden') this.timer = setTimeout(() => this.tryOnceMore(), ms);
  }
}
