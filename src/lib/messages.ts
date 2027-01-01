import type { ShownSetting } from './openNext';
import type { VideoText } from './prompts';
import type { Chapter, ChatbotKey, HistoryEntry, SidePanel } from '../types';

export type NewEntry = Omit<HistoryEntry, 'id' | 'createdAt' | 'followUps'>;

export type HistoryChange =
  | { kind: 'add'; entry: NewEntry }
  | { kind: 'edit'; id: string; fields: Partial<HistoryEntry> }
  | { kind: 'followUp'; id: string; question: string; answer: string }
  | { kind: 'remove'; id: string }
  | { kind: 'restore'; entry: HistoryEntry }
  | { kind: 'clear' }
  | { kind: 'mergeDuplicates' };

type JobPurpose =
  | { kind: 'summary'; entry: Omit<NewEntry, 'summary'>; seconds: number }
  | { kind: 'followUp'; entryId: string; videoId: string; question: string }
  | { kind: 'chapters'; videoId: string; seconds: number }
  | { kind: 'chat' };

export type JobPlace = 'hidden' | 'window' | 'tab';

export interface ChatbotJob {
  chatbot: ChatbotKey;
  prompt: string;
  place: JobPlace;
  minLength?: number;
  isPrivate?: boolean;
  purpose: JobPurpose;
}

export type JobState = 'opened' | 'sent' | 'failed' | 'writing' | 'answered' | 'refused' | 'closed';

export interface YouTubeConfig {
  clientVersion: string;
  visitorData: string;
  sessionIndex: string;
  sapisid: string;
  askToken: string;
  suggestions: string[];
}

export interface PageChapters {
  description: string;
  chapters: Chapter[];
}

interface ContinuedChat {
  chatbot: ChatbotKey;
  entry: HistoryEntry;
}

export type WatchedOutcome = 'markedWatched' | 'problem_signedOut' | 'somethingFailed';

interface BackgroundRequests {
  changeHistory: { ask: HistoryChange; answer: string };
  startJob: { ask: ChatbotJob; answer: string };
  openJob: { ask: string; answer: void };
  dropJob: { ask: string; answer: void };
  takeJob: { ask: string; answer: ChatbotJob | null };
  reportJob: { ask: { id: string; state: JobState; draft?: string; answer?: string; chatUrl?: string }; answer: void };
  frameLoaded: { ask: string; answer: void };
  endJob: { ask: string; answer: void };
  leaveChat: { ask: null; answer: void };
  chatEnded: { ask: string; answer: void };
  stayAwake: { ask: null; answer: void };
  youtubeConfig: { ask: string; answer: YouTubeConfig | null };
  pageChapters: { ask: string; answer: PageChapters | null };
  videoCategory: { ask: string; answer: string | null };
  openSidePanel: { ask: { videoId: string; panel: SidePanel; replaceOpen: boolean }; answer: boolean };
  openSettings: { ask: ShownSetting; answer: void };
  askFromPopup: { ask: { entryId: string; videoId: string; question: string; context: string; language: string }; answer: void };
  videoText: { ask: string; answer: VideoText };
  continueFromPopup: { ask: ContinuedChat; answer: void };
  watchedFromPopup: { ask: string; answer: WatchedOutcome };
}

interface HiddenPageRequests {
  openFrame: { ask: { id: string; url: string }; answer: void };
  keepFrame: { ask: string; answer: boolean };
  closeFrame: { ask: string; answer: void };
}

interface TabRequests {
  summarize: { ask: string; answer: void };
  offersSummary: { ask: null; answer: boolean };
  ask: { ask: { videoId: string; question: string; language: string }; answer: string };
  continueIn: { ask: ContinuedChat; answer: void };
  videoText: { ask: string; answer: VideoText };
  jobChanged: { ask: { id: string; state: JobState; draft?: string }; answer: void };
}

type Handlers<Requests> = {
  [Name in keyof Requests]: (
    ask: Requests[Name] extends { ask: infer Ask } ? Ask : never,
    sender: chrome.runtime.MessageSender,
  ) => Promise<Requests[Name] extends { answer: infer Answer } ? Answer : never>;
};

export type BackgroundHandlers = Handlers<BackgroundRequests>;
type TabHandlers = Handlers<TabRequests>;
type HiddenPageHandlers = Handlers<HiddenPageRequests>;

interface Envelope {
  name: string;
  ask: unknown;
}

interface Reply {
  value?: unknown;
  error?: string;
}

function open<Answer>(reply: Reply | undefined): Answer {
  if (!reply) throw new Error('No reply');
  if (reply.error) throw new Error(reply.error);
  return reply.value as Answer;
}

export async function send<Name extends keyof BackgroundRequests>(
  name: Name,
  ask: BackgroundRequests[Name]['ask'],
): Promise<BackgroundRequests[Name]['answer']> {
  return open(await chrome.runtime.sendMessage<Envelope, Reply>({ name, ask }));
}

export async function sendToTab<Name extends keyof TabRequests>(
  tabId: number,
  name: Name,
  ask: TabRequests[Name]['ask'],
): Promise<TabRequests[Name]['answer']> {
  return open(await chrome.tabs.sendMessage<Envelope, Reply>(tabId, { name, ask }));
}

export async function sendToHiddenPage<Name extends keyof HiddenPageRequests>(name: Name, ask: HiddenPageRequests[Name]['ask']): Promise<HiddenPageRequests[Name]['answer']> {
  return open(await chrome.runtime.sendMessage<Envelope, Reply>({ name, ask }));
}

export async function sendToPopup(news: TabRequests['jobChanged']['ask']): Promise<void> {
  await chrome.runtime.sendMessage<Envelope>({ name: 'jobChanged', ask: news });
}

export function listen(handlers: Partial<BackgroundHandlers> | Partial<TabHandlers> | Partial<HiddenPageHandlers>): () => void {
  const onMessage = (message: Envelope, sender: chrome.runtime.MessageSender, reply: (reply: Reply) => void) => {
    const handler = (handlers as Record<string, ((ask: unknown, sender: chrome.runtime.MessageSender) => Promise<unknown>) | undefined>)[message?.name];
    if (!handler) return false;
    handler(message.ask, sender).then(
      value => reply({ value }),
      error => reply({ error: error instanceof Error ? error.message : String(error) }),
    );
    return true;
  };
  chrome.runtime.onMessage.addListener(onMessage);
  return () => chrome.runtime.onMessage.removeListener(onMessage);
}

export function extensionIsAlive(): boolean {
  return !!chrome.runtime?.id;
}
