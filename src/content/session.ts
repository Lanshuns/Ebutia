import { findChapters, makeChapters } from './chapterSource';
import { topComments } from './comments';
import { settings } from './currentSettings';
import { drawChapterMarks } from './player';
import { isOpenVideo, channelHandle, loadCaptions, loadTranscript, loadVideo, type Video } from './videoData';
import { fitTranscript, joinCaptions, type Caption } from '../lib/captions';
import { savedChapters } from '../lib/chapters';
import { Job, type JobNews, type JobRequest } from '../lib/chatbotJob';
import { getChatbot } from '../lib/chatbots';
import { resumeGemini } from '../lib/geminiPause';
import { chatText, savedSummary } from '../lib/history';
import { t } from '../lib/i18n';
import { youtubeLanguage } from '../lib/languages';
import { send, type JobPlace, type JobState, type NewEntry } from '../lib/messages';
import { answerLanguage, chaptersRequest, chatbotPrompt, followUpRequest, isBriefPrompt, isDefaultPrompt, languageRequest, summaryRequest, viewersQuestion, withLanguage, withViewersNote, type SummaryRequest, type VideoText } from '../lib/prompts';
import { ConnectionError } from '../lib/patientFetch';
import { activeRule, needsHandle } from '../lib/rules';
import { recordStat } from '../lib/stats';
import { AskError, askYouTube, type AskProblem } from '../lib/youtubeAsk';
import { saveVideoText } from '../lib/videoTexts';
import type { Chapter, ChatbotKey, HistoryEntry, Source } from '../types';

const SHORTEST_SUMMARY = 200;
const LINE_SECONDS = 8;
const SHORT_TRANSCRIPT = 1500;
const USUAL_DESCRIPTION = 3000;
const READ_NO_CHAPTERS_MS = 2500;
const COMMENTS_GRACE_MS = 1500;
const LONGEST_GRACE_MS = 5000;

export type Stage = 'reading' | 'sending' | 'writing';

export interface Progress {
  source: Source;
  stage: Stage;
  draft?: string;
  note?: string;
}

const STAGE_AFTER: Partial<Record<JobNews, Stage>> = { queued: 'sending', retrying: 'sending', opened: 'sending', sent: 'writing', writing: 'writing' };

const NOTE_FOR: Partial<Record<JobNews, string>> = { queued: 'waitingTurn', retrying: 'geminiRetry' };

export type SummaryState =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'waiting'; seconds: number }
  | ({ kind: 'working' } & Progress)
  | { kind: 'summary'; entry: HistoryEntry; suggestions: string[]; asking?: string; draft?: string; unanswered?: string }
  | { kind: 'choose'; problem: AskProblem; question?: string }
  | { kind: 'problem'; reason: 'noText' | 'busy' | 'noAnswer' | 'connection' | 'other' };

type ChaptersState =
  | { kind: 'loading' }
  | { kind: 'list'; chapters: Chapter[]; madeByEbutia: boolean }
  | { kind: 'none'; problem?: 'youtube' | 'chatbot'; isStarting?: boolean }
  | ({ kind: 'making' } & Progress);

type TranscriptState = { kind: 'loading' } | { kind: 'none' } | { kind: 'failed' } | { kind: 'list'; lines: Caption[] };

const commentsGrace = (elapsed: number) => Math.min(Math.max(elapsed, COMMENTS_GRACE_MS), LONGEST_GRACE_MS);
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export class Session {
  summary: SummaryState = { kind: 'loading' };
  chapters: ChaptersState = { kind: 'loading' };
  transcript: TranscriptState = { kind: 'loading' };
  video?: Video;
  isOverview = false;
  private isCustom = false;
  private isEnded = false;
  captionsUrl?: string;
  nextQuestion?: string;
  private run = 0;
  private starting?: Promise<void>;
  hasTriedChapters = false;
  private question?: string;
  private source: Source = 'youtube';
  private place: JobPlace = 'hidden';
  private summaryJob?: Job;
  private chaptersJob?: Job;

  constructor(readonly videoId: string, private readonly onChange: () => void) {}

  end(): void {
    this.isEnded = true;
    this.run++;
    this.summaryJob?.stop();
    this.chaptersJob?.stop();
  }

  private showSummary(summary: SummaryState): void {
    this.summary = summary;
    this.onChange();
    const question = summary.kind === 'summary' && this.nextQuestion;
    if (!question) return;
    this.nextQuestion = undefined;
    void this.ask(question);
  }

  private showChapters(chapters: ChaptersState): void {
    this.chapters = chapters;
    if (chapters.kind === 'list' && chapters.madeByEbutia) drawChapterMarks(this.videoId, chapters.chapters);
    this.onChange();
  }

  private startRun(source: Source, note?: string): () => boolean {
    const run = ++this.run;
    this.summaryJob?.cancel();
    this.summaryJob = undefined;
    this.showSummary({ kind: 'working', source, stage: 'reading', note });
    return () => run === this.run;
  }

  private async loadVideo(): Promise<Video> {
    if (!this.video || this.video.isUnreachable) this.video = await loadVideo(this.videoId);
    return this.video;
  }

  private async loadSaved(): Promise<void> {
    await this.loadVideo();
    const entry = await savedSummary(this.videoId);
    const isUntouched = this.summary.kind === 'loading' || this.summary.kind === 'ready';
    if (entry && isUntouched) this.showSummary({ kind: 'summary', entry, suggestions: [] });
  }

  async open(): Promise<void> {
    await this.loadSaved();
    if (this.summary.kind === 'loading') this.showSummary({ kind: 'ready' });
  }

  async summarizeAfter(seconds: number): Promise<void> {
    await this.loadSaved();
    if (this.summary.kind !== 'loading') return;
    if (seconds) {
      const { run } = this;
      this.showSummary({ kind: 'waiting', seconds });
      await wait(seconds * 1000);
      if (run !== this.run || !this.isWaiting) return;
    }
    await this.summarize();
  }

  private get isWaiting(): boolean {
    return this.summary.kind === 'waiting';
  }

  skipWaiting(): void {
    if (this.isWaiting || this.summary.kind === 'loading') this.showSummary({ kind: 'ready' });
  }

  summarizeOnce(): Promise<void> {
    this.starting ??= this.loadSaved().then(async () => {
      const isBusyOrDone = ['working', 'summary'].includes(this.summary.kind);
      if (!isBusyOrDone) await this.summarize();
    }).finally(() => { this.starting = undefined; });
    return this.starting;
  }

  private async rule() {
    const { rules } = settings();
    const video = await this.loadVideo();
    if (needsHandle(rules)) video.channel.handle ??= await channelHandle(video.id).catch(() => undefined);
    return activeRule(rules, video.channel);
  }

  async summarize(source: Source = settings().summarizeWith, question?: string, note?: string): Promise<void> {
    const isCurrent = this.startRun(source, note);
    this.question = question;
    this.source = source;
    try {
      const request = summaryRequest(settings(), await this.rule(), youtubeLanguage(), isOpenVideo(this.videoId));
      if (!isCurrent()) return;
      this.isOverview = !question && request.isOverview;
      this.isCustom = !question && !isDefaultPrompt(request.prompt);
      if (source === 'gemini') return await this.useGemini(request, isCurrent, question);
      this.showSummary({ kind: 'working', source, stage: 'writing' });

      const answer = await askYouTube(this.videoId, withLanguage(question ?? request.prompt, question ? answerLanguage(request.language) : languageRequest(request.language)), 'newChat');
      const entry = await this.save({ ...this.newEntry(request, question), summary: answer.text });
      if (isCurrent()) this.showSummary({ kind: 'summary', entry, suggestions: answer.suggestions });
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof AskError) this.handleProblem(error.problem, question);
      else this.showSummary({ kind: 'problem', reason: error instanceof ConnectionError ? 'connection' : 'other' });
    }
  }

  private handleProblem(problem: AskProblem, question?: string): void {
    if (settings().ifUnavailable === 'gemini') void this.summarize('gemini', question, t('switchedToGemini'));
    else this.showSummary({ kind: 'choose', problem, question });
  }

  private newEntry({ language }: SummaryRequest, question?: string): Omit<NewEntry, 'summary'> {
    const { id, title, channel } = this.video!;
    const { isCustom, isOverview } = this;
    return { videoId: id, videoTitle: title, channelId: channel.id ?? '', channelName: channel.name, question, language, isCustom, isOverview };
  }

  private async save(entry: NewEntry): Promise<HistoryEntry> {
    void recordStat('summaries');
    void recordStat('seconds', this.video!.seconds);
    const id = await send('changeHistory', { kind: 'add', entry });
    return await savedSummary(this.videoId) ?? { ...entry, id, followUps: [], createdAt: Date.now() };
  }

  async videoText(chatbot: ChatbotKey): Promise<VideoText> {
    const video = await this.loadVideo();
    if (video.isUnreachable) throw new ConnectionError();
    const started = Date.now();
    const comments = settings().includeComments ? topComments(video.id) : Promise.resolve([]);
    const limit = (getChatbot(chatbot)?.transcriptLimit ?? Infinity) - Math.max(0, video.description.length - USUAL_DESCRIPTION);
    const transcript = fitTranscript(await loadTranscript(video), limit);
    const readyComments = transcript ? await Promise.race([comments, wait(commentsGrace(Date.now() - started)).then(() => [])]) : await comments;
    return { title: video.title, channel: video.channel.name, description: video.description, transcript, comments: readyComments };
  }

  private async useGemini(request: SummaryRequest, isCurrent: () => boolean, question?: string): Promise<void> {
    const text = await this.videoText('gemini');
    if (!isCurrent()) return;
    if (!text.transcript && !text.description && !text.comments.length) {
      this.showSummary({ kind: 'problem', reason: 'noText' });
      return;
    }
    void saveVideoText(this.videoId, text);
    const { language } = request;
    const isBrief = isBriefPrompt(request.prompt);
    const isLongAnswer = !question && isDefaultPrompt(request.prompt) && !isBrief && text.transcript.length > SHORT_TRANSCRIPT;
    const summaryPrompt = text.comments.length && !isBrief ? withViewersNote(request.prompt) : request.prompt;
    const prompt = chatbotPrompt(question ?? summaryPrompt, question ? answerLanguage(language) : languageRequest(language), text);
    await this.startSummaryJob({
      chatbot: 'gemini',
      prompt,
      minLength: isLongAnswer ? SHORTEST_SUMMARY : undefined,
      purpose: { kind: 'summary', entry: { ...this.newEntry(request, question), chatbot: 'gemini' }, seconds: this.video!.seconds },
    });
  }

  private async startSummaryJob(request: JobRequest): Promise<void> {
    this.summaryJob?.cancel();
    const job = new Job(request, (news, draft) => void this.summaryNews(news, draft));
    this.summaryJob = job;
    if (this.summary.kind === 'working') this.showSummary({ ...this.summary, stage: 'sending' });
    await job.start(this.place);
    this.onChange();
  }

  private async summaryNews(news: JobNews, draft?: string): Promise<void> {
    const { summary } = this;
    const stage = STAGE_AFTER[news];
    if (news === 'answered') {
      const entry = await savedSummary(this.videoId);
      this.showSummary(entry ? { kind: 'summary', entry, suggestions: [] } : { kind: 'problem', reason: 'noAnswer' });
    } else if (stage && summary.kind === 'working') {
      const note = summary.note === t('waitingTurn') ? undefined : summary.note;
      this.showSummary({ ...summary, stage, draft, note: NOTE_FOR[news] ? t(NOTE_FOR[news]) : note });
    } else if (stage && summary.kind === 'summary' && summary.asking && draft) {
      this.showSummary({ ...summary, draft });
    } else if (stage || (summary.kind === 'summary' && !summary.asking)) {
      return;
    } else if (summary.kind === 'summary') {
      this.showSummary({ ...summary, asking: undefined, draft: undefined, unanswered: summary.asking });
    } else {
      this.showSummary({ kind: 'problem', reason: news === 'blocked' ? 'busy' : 'noAnswer' });
    }
  }

  async showGemini(followUp?: string): Promise<void> {
    this.place = 'window';
    await (followUp ? this.ask(followUp) : this.summarize('gemini', this.question));
    this.place = 'hidden';
  }

  async tryAgain(): Promise<void> {
    await resumeGemini();
    await this.summarize(this.source, this.question);
  }

  async continueIn(chatbot: ChatbotKey, entry: HistoryEntry): Promise<void> {
    const chat = `Help me continue this conversation about the video. Reply with one short line saying you are ready.\n\n${chatText(entry.summary, entry.followUps)}`;
    const prompt = chatbotPrompt(chat, languageRequest(entry.language ?? ''), { ...await this.videoText(chatbot), comments: [] });
    await send('startJob', { chatbot, prompt, place: 'tab', purpose: { kind: 'chat' } });
  }

  async ask(question: string, { withComments = false, isSuggested = false } = {}): Promise<void> {
    if (this.summary.kind === 'working') {
      this.nextQuestion = question;
      return this.showSummary({ ...this.summary });
    }
    if (this.summary.kind !== 'summary') return this.summarize(settings().summarizeWith, question);
    const state = { ...this.summary, unanswered: undefined, asking: question };
    const language = state.entry.language || youtubeLanguage();
    const languageNote = isSuggested ? languageRequest(language) : answerLanguage(language);
    this.showSummary(state);
    try {
      if (state.entry.chatbot) return await this.askGemini(state.entry, question, languageNote);
      const comments = withComments ? await topComments(this.videoId) : [];
      const { text } = await askYouTube(this.videoId, withLanguage(viewersQuestion(question, comments), languageNote), 'followUp');
      await send('changeHistory', { kind: 'followUp', id: state.entry.id, question, answer: text });
      void recordStat('questions');
      const followUps = [...state.entry.followUps, { question, answer: text, createdAt: Date.now() }];
      if (this.summary === state) this.showSummary({ ...state, asking: undefined, entry: { ...state.entry, followUps } });
    } catch {
      if (this.summary === state) this.showSummary({ ...state, asking: undefined, unanswered: question });
    }
  }

  private async askGemini(entry: HistoryEntry, question: string, languageNote: string): Promise<void> {
    this.summaryJob?.stop();
    const prompt = chatbotPrompt(followUpRequest(chatText(entry.summary, entry.followUps), question), languageNote, await this.videoText('gemini'));
    await this.startSummaryJob({ chatbot: 'gemini', prompt, purpose: { kind: 'followUp', entryId: entry.id, videoId: this.videoId, question } });
  }

  async askAgain(question: string): Promise<void> {
    await resumeGemini();
    await this.ask(question);
  }

  async loadChapters(): Promise<boolean> {
    const { chapters } = this;
    const isSettled = chapters.kind === 'making' || (chapters.kind === 'none' && chapters.isStarting) || (chapters.kind === 'list' && !chapters.madeByEbutia);
    if (isSettled) return true;
    const { isPageRead, ...found } = await findChapters(this.videoId);
    if (this.chapters === chapters) this.showChapters(found.chapters.length ? { kind: 'list', ...found } : { kind: 'none', problem: chapters.kind === 'none' ? chapters.problem : undefined });
    return isPageRead;
  }

  async openChapters(): Promise<void> {
    const isPageRead = await this.loadChapters();
    if (isPageRead && !this.hasTriedChapters) await this.startChapters(() => this.generateChapters());
  }

  async startChapters(make: () => Promise<void>): Promise<void> {
    if (this.chapters.kind !== 'none' || this.chapters.isStarting || !settings().autoChapters) return;
    const { problem } = this.chapters;
    if (problem && !this.mayUseGemini) return;
    const starting: ChaptersState = { kind: 'none', problem, isStarting: true };
    this.showChapters(starting);
    await wait(READ_NO_CHAPTERS_MS);
    if (this.isEnded || this.chapters !== starting) return;
    if (settings().autoChapters) await make();
    else this.showChapters({ kind: 'none', problem });
  }

  private get mayUseGemini(): boolean {
    const { summarizeWith, ifUnavailable } = settings();
    return summarizeWith === 'gemini' || ifUnavailable === 'gemini';
  }

  async generateChapters(): Promise<void> {
    const youtubeCanTry = this.chapters.kind === 'none' && !this.chapters.problem;
    this.hasTriedChapters = true;
    if (settings().summarizeWith === 'youtube' && youtubeCanTry) await this.makeChapters();
    if (this.chapters.kind === 'none' && this.mayUseGemini) await this.makeChaptersWithGemini();
  }

  async loadTranscript(): Promise<void> {
    if (this.transcript.kind === 'list') return;
    const { captionsUrl } = this;
    const transcript = await this.readTranscript().catch(() => ({ kind: 'failed' as const }));
    if (captionsUrl !== this.captionsUrl) return;
    this.transcript = transcript;
    this.onChange();
  }

  async changeTranscriptLanguage(url: string): Promise<void> {
    this.captionsUrl = url;
    this.transcript = { kind: 'loading' };
    this.onChange();
    await this.loadTranscript();
  }

  private async readTranscript(): Promise<TranscriptState> {
    const video = await this.loadVideo();
    if (video.isUnreachable) return { kind: 'failed' };
    const lines = joinCaptions(await loadCaptions(video, this.captionsUrl), LINE_SECONDS);
    return lines.length ? { kind: 'list', lines } : { kind: 'none' };
  }

  async makeChapters(): Promise<void> {
    this.showChapters({ kind: 'making', source: 'youtube', stage: 'writing' });
    const video = await this.loadVideo();
    const chapters = await makeChapters(video, settings().language || youtubeLanguage()).catch(() => []);
    this.showChapters(chapters.length ? { kind: 'list', chapters, madeByEbutia: true } : { kind: 'none', problem: 'youtube' });
  }

  async makeChaptersWithGemini(): Promise<void> {
    this.showChapters({ kind: 'making', source: 'gemini', stage: 'reading' });
    await resumeGemini();
    const text = await this.videoText('gemini').catch(() => undefined);
    if (!text?.transcript) return this.showChapters({ kind: 'none', problem: 'chatbot' });
    const prompt = chatbotPrompt(chaptersRequest(settings().language || youtubeLanguage()), '', { ...text, comments: [] });
    this.chaptersJob = new Job(
      { chatbot: 'gemini', prompt, purpose: { kind: 'chapters', videoId: this.videoId, seconds: this.video!.seconds } },
      news => this.chaptersNews(news),
    );
    this.showChapters({ kind: 'making', source: 'gemini', stage: 'sending' });
    await this.chaptersJob.start();
    this.onChange();
  }

  private chaptersNews(news: JobNews): void {
    const stage = STAGE_AFTER[news];
    if (stage && this.chapters.kind === 'making') this.showChapters({ ...this.chapters, stage });
    else if (news === 'answered' || news === 'blocked' || news === 'unanswered') void this.takeMadeChapters();
    else this.onChange();
  }

  private async takeMadeChapters(): Promise<void> {
    const chapters = await savedChapters(this.videoId);
    this.showChapters(chapters.length ? { kind: 'list', chapters, madeByEbutia: true } : { kind: 'none', problem: 'chatbot' });
  }

  jobChanged(id: string, state: JobState, draft?: string): void {
    this.summaryJob?.changed(id, state, draft);
    this.chaptersJob?.changed(id, state);
  }
}
