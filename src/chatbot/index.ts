import { nextCall } from '../lib/chatCall';
import { chatbotForHost, type Chatbot } from '../lib/chatbots';
import { initLocale, t } from '../lib/i18n';
import { send, type ChatbotJob } from '../lib/messages';
import { readFollowUp, withoutPromotion } from '../lib/prompts';
import { captureAnswer } from './answerCapture';
import { sendPrompt } from './fill';
import { startPrivateChat } from './privateChat';
import { collapseSentPrompt } from './promptCollapse';
import { wait } from './wait';

const SHORTEST_REPLY = 20;
const LOAD_LIMIT_MS = 20_000;
const SWITCH_SAVES_MS = 700;
const IDLE_LIMIT_MS = 3 * 60_000;
const STAY_AWAKE_MS = 20_000;
const SIGN_IN_LINK = 'a[href*="ServiceLogin"], a[href*="/login"], a[href*="signin"], a[href*="sign-in"]';

function savedChatUrl({ chatPath }: Chatbot): string | undefined {
  const isSaved = !!chatPath && new RegExp(chatPath).test(location.pathname) && !document.querySelector(SIGN_IN_LINK);
  return isSaved ? location.origin + location.pathname : undefined;
}

function readReply({ purpose, minLength = SHORTEST_REPLY }: ChatbotJob, reply: string): string | undefined {
  const text = withoutPromotion(reply);
  if (purpose.kind === 'followUp') return readFollowUp(text);
  return text.length >= minLength ? text : undefined;
}

function pageLoaded(): Promise<void> {
  if (document.readyState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    window.addEventListener('load', () => resolve(), { once: true });
    setTimeout(resolve, LOAD_LIMIT_MS);
  });
}

function answer(chatbot: Chatbot, id: string, job: ChatbotJob, beforeReport: () => Promise<void>): { done: Promise<void>; stop: () => void } {
  let stop = () => {};
  const done = new Promise<void>(resolve => {
    const report = async (news: { state: 'answered'; answer: string } | { state: 'refused' }) => {
      const chatUrl = savedChatUrl(chatbot);
      await beforeReport();
      await send('reportJob', { id, chatUrl, ...news });
      resolve();
    };
    const start = captureAnswer(chatbot, job.prompt, text => readReply(job, text), {
      onDraft: draft => void send('reportJob', { id, state: 'writing', draft }),
      onAnswer: text => void report({ state: 'answered', answer: text }),
      onRefusal: () => void report({ state: 'refused' }),
    });
    void sendPrompt(chatbot, job.prompt).then(async isSent => {
      await send('reportJob', { id, state: isSent ? 'sent' : 'failed' });
      if (!isSent || job.purpose.kind === 'chat') return resolve();
      stop = start();
    });
  });
  return { done, stop: () => stop() };
}

async function waitForCall(chat: string): Promise<string | undefined> {
  const staysAwake = process.env.BROWSER === 'firefox' ? setInterval(() => void send('stayAwake', null), STAY_AWAKE_MS) : undefined;
  const next = await nextCall(chat, IDLE_LIMIT_MS);
  clearInterval(staysAwake);
  return next;
}

async function run(chat: string): Promise<void> {
  const chatbot = chatbotForHost(location.hostname);
  let job = chatbot && await send('takeJob', chat);
  if (!chatbot || !job) return;

  await Promise.all([initLocale(), pageLoaded()]);
  const isHidden = job.place === 'hidden';
  const endPrivateChat = job.isPrivate ? await startPrivateChat(chatbot) : undefined;
  if (endPrivateChat === null && isHidden) return send('reportJob', { id: chat, state: 'failed' });
  if (!isHidden) collapseSentPrompt(job.prompt, t('requestFromEbutia'));

  const beforeReport = async () => {
    if (isHidden || !endPrivateChat) return;
    await endPrivateChat();
    await wait(SWITCH_SAVES_MS);
  };
  for (let id: string | undefined = chat; id && job;) {
    const { done, stop } = answer(chatbot, id, job, beforeReport);
    await done;
    if (!isHidden) return;
    id = await waitForCall(chat);
    stop();
    job = id ? await send('takeJob', id) : null;
  }
  await endPrivateChat?.();
  await send('chatEnded', chat);
}

const firstJob = new URLSearchParams(location.hash.slice(1)).get('ebutia');
if (firstJob) void run(firstJob);
