import { chaptersFromAnswer, coversVideo } from '../lib/chapterText';
import { saveChapters } from '../lib/chapters';
import { callChat } from '../lib/chatCall';
import { chatbotOrigin, getChatbot, type Chatbot } from '../lib/chatbots';
import { sendToPopup, sendToTab, type BackgroundHandlers, type ChatbotJob, type JobState } from '../lib/messages';
import { recordStat } from '../lib/stats';
import { closeHiddenFrame, keepHiddenFrame, openHiddenFrame } from './hiddenPage';
import { changeHistory } from './history';
import { endChat, forgetChat, openChat, rememberChat } from './openChat';

interface StoredJob extends ChatbotJob {
  tabId?: number;
  windowId?: number;
  isOpen?: boolean;
  isAnswered?: boolean;
  chat: string;
}

const OPEN_AFTER_LOAD_MS = 2500;
const LATE_CHANGES_MS = 8000;
const ANSWER_CALL_MS = 3000;
const WINDOW_SIZE = { width: 520, height: 700 };
const ALLOW_SIZE = { width: 440, height: 360 };

const jobKey = (id: string) => `ebutiaJob:${id}`;

async function loadJob(id: string): Promise<StoredJob | undefined> {
  return (await chrome.storage.session.get(jobKey(id)))[jobKey(id)] as StoredJob | undefined;
}

function saveJob(id: string, job: StoredJob): Promise<void> {
  return chrome.storage.session.set({ [jobKey(id)]: job });
}

async function tellTab(id: string, state: JobState, draft?: string): Promise<void> {
  const job = await loadJob(id);
  if (!job) return;
  const news = { id, state, draft };
  await (job.tabId === undefined ? sendToPopup(news) : sendToTab(job.tabId, 'jobChanged', news)).catch(() => undefined);
}

function chatVideo({ purpose }: ChatbotJob): string | undefined {
  if (purpose.kind === 'summary') return purpose.entry.videoId;
  return purpose.kind === 'followUp' ? purpose.videoId : undefined;
}

async function askOpenChat(chatbot: Chatbot, id: string, url: string, job: StoredJob): Promise<boolean> {
  const open = await openChat();
  const isSameChat = job.purpose.kind === 'followUp' && open?.videoId === job.purpose.videoId;
  if (!open || open.isBusy || !isSameChat || !await keepHiddenFrame(open.chat)) return false;

  await rememberChat({ ...open, isBusy: true });
  await saveJob(id, { ...job, chat: open.chat });
  await callChat({ chat: open.chat, job: id });
  setTimeout(async () => {
    if ((await loadJob(id))?.isOpen) return;
    await closeHiddenFrame(open.chat);
    await openNewChat(chatbot, id, url, job);
  }, ANSWER_CALL_MS);
  return true;
}

async function openNewChat(chatbot: Chatbot, id: string, url: string, job: StoredJob): Promise<void> {
  const videoId = chatVideo(job);
  await saveJob(id, { ...job, chat: id });
  if (videoId) {
    const open = await openChat();
    if (open && !open.isBusy) await endChat(open.chat);
    await rememberChat({ chat: id, videoId, tabId: job.tabId, isBusy: true });
  }
  await openHiddenFrame({ id, url }, chatbot.hosts, frameLoaded);
}

async function startHidden(chatbot: Chatbot, id: string, url: string): Promise<void> {
  const job = await loadJob(id);
  if (job && !await askOpenChat(chatbot, id, url, job)) await openNewChat(chatbot, id, url, job);
}

const jobUrl = (chatbot: Chatbot, id: string) => `${chatbot.baseUrl}#ebutia=${id}`;

async function addChatbotScript(chatbot: Chatbot): Promise<void> {
  const origin = chatbotOrigin(chatbot);
  const id = `ebutia-${chatbot.key}`;
  const isBuiltIn = chrome.runtime.getManifest().host_permissions?.includes(origin);
  if (isBuiltIn || (await chrome.scripting.getRegisteredContentScripts({ ids: [id] })).length) return;
  await chrome.scripting.registerContentScripts([{ id, matches: [origin], js: ['chatbotScript.js'], runAt: 'document_start', allFrames: true }]).catch(() => undefined);
}

async function openTab(chatbot: Chatbot, id: string, tabId?: number): Promise<void> {
  await addChatbotScript(chatbot);
  const tab = tabId === undefined ? undefined : await chrome.tabs.get(tabId).catch(() => undefined);
  await chrome.tabs.create({ url: jobUrl(chatbot, id), ...tab && { index: tab.index + 1, openerTabId: tab.id, windowId: tab.windowId } });
  if (tab) await chrome.windows.update(tab.windowId, { focused: true });
}

async function askToAllow(chatbot: Chatbot, id: string): Promise<void> {
  const url = chrome.runtime.getURL(`src/allow/index.html?chatbot=${chatbot.key}&job=${id}`);
  await chrome.windows.create({ url, type: 'popup', ...ALLOW_SIZE });
}

export const dropJob: BackgroundHandlers['dropJob'] = id => chrome.storage.session.remove(jobKey(id));

export const openJob: BackgroundHandlers['openJob'] = async id => {
  const job = await loadJob(id);
  const chatbot = getChatbot(job?.chatbot);
  if (job && chatbot) await openTab(chatbot, id, job.tabId);
};

export const startJob: BackgroundHandlers['startJob'] = async (job, sender) => {
  const chatbot = getChatbot(job.chatbot);
  const { tab } = sender;
  const tabId = tab?.id;
  if (!chatbot) throw new Error('Unknown chatbot');

  const id = crypto.randomUUID();
  await saveJob(id, { ...job, tabId, chat: id });
  const url = jobUrl(chatbot, id);
  if (job.place === 'window') {
    const opened = await chrome.windows.create({ url, type: 'popup', ...WINDOW_SIZE });
    await saveJob(id, { ...job, tabId, chat: id, windowId: opened?.id });
  } else if (job.place === 'hidden') {
    await startHidden(chatbot, id, url);
  } else if (await chrome.permissions.contains({ origins: [chatbotOrigin(chatbot)] })) {
    await openTab(chatbot, id, tabId);
  } else {
    await askToAllow(chatbot, id);
  }
  return url;
};

export async function frameLoaded(id: string): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, OPEN_AFTER_LOAD_MS));
  if (!(await loadJob(id))?.isOpen) await tellTab(id, 'failed');
}

export const takeJob: BackgroundHandlers['takeJob'] = async id => {
  const job = await loadJob(id);
  if (job) await saveJob(id, { ...job, prompt: '', isOpen: true });
  void tellTab(id, 'opened');
  return job ?? null;
};

const ending = new Map<string, ReturnType<typeof setTimeout>>();

function endLater(chat: string, ms: number): void {
  clearTimeout(ending.get(chat));
  ending.set(chat, setTimeout(() => {
    ending.delete(chat);
    void endChat(chat);
  }, ms));
}

async function afterAnswer(chat: string): Promise<void> {
  const open = await openChat();
  if (open?.chat !== chat || !await keepHiddenFrame(chat)) return endLater(chat, LATE_CHANGES_MS);
  await rememberChat({ ...open, isBusy: false });
}

export async function endJob(id: string): Promise<void> {
  const job = await loadJob(id);
  if (job) await endChat(job.chat);
}

export async function chatEnded(chat: string): Promise<void> {
  await forgetChat(chat);
  await closeHiddenFrame(chat);
}

function countAnswer({ purpose, isAnswered }: StoredJob): void {
  if (isAnswered) return;
  if (purpose.kind === 'followUp') void recordStat('questions');
  if (purpose.kind !== 'summary') return;
  void recordStat('summaries');
  void recordStat('seconds', purpose.seconds);
}

async function saveAnswer({ purpose }: StoredJob, answer: string, chatUrl?: string): Promise<boolean> {
  switch (purpose.kind) {
    case 'summary':
      await changeHistory({ kind: 'add', entry: { ...purpose.entry, summary: answer, chatUrl } });
      return true;
    case 'followUp':
      await changeHistory({ kind: 'followUp', id: purpose.entryId, question: purpose.question, answer });
      return true;
    case 'chapters': {
      const chapters = chaptersFromAnswer(answer);
      const isComplete = coversVideo(chapters, purpose.seconds);
      if (isComplete) await saveChapters(purpose.videoId, chapters);
      return isComplete;
    }
    case 'chat':
      return false;
  }
}

export const reportJob: BackgroundHandlers['reportJob'] = async ({ id, state, draft, answer, chatUrl }) => {
  const job = await loadJob(id);
  if (!job || (answer && !await saveAnswer(job, answer, chatUrl))) return;
  if (answer) {
    countAnswer(job);
    await saveJob(id, { ...job, isAnswered: true });
  }
  await tellTab(id, state, draft);
  const isOver = state === 'answered' || state === 'refused' || state === 'failed';
  if (isOver && job.place === 'hidden') await (state === 'answered' ? afterAnswer(job.chat) : endChat(job.chat));
  if (isOver && job.windowId !== undefined) {
    await saveJob(id, { ...job, isAnswered: !!answer, windowId: undefined });
    await chrome.windows.remove(job.windowId).catch(() => undefined);
  }
};

chrome.windows.onRemoved.addListener(async windowId => {
  const stored = await chrome.storage.session.get(null);
  const key = Object.keys(stored).find(name => name.startsWith(jobKey('')) && (stored[name] as StoredJob).windowId === windowId);
  if (key) await tellTab(key.slice(jobKey('').length), 'closed');
});
