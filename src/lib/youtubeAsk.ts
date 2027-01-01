import { findFirst } from './jsonSearch';
import { send, type YouTubeConfig } from './messages';
import { patientFetch } from './patientFetch';
import { watchUrl } from './video';

const ORIGIN = 'https://www.youtube.com';
const MIN_ANSWER_LENGTH = 2;
const ANSWER_LIMIT_MS = 60_000;

export type AskProblem = 'signedOut' | 'unavailable' | 'failed';

export class AskError extends Error {
  constructor(readonly problem: AskProblem) {
    super(problem);
  }
}

interface AskPanel {
  sendUserQueryCommand?: { innertubeCommand?: { continuationCommand?: { token?: string } } };
}

interface ChatItem {
  text?: { content?: string; commandRuns?: unknown[] };
}

async function authorization(sapisid: string): Promise<string> {
  const seconds = Math.floor(Date.now() / 1000);
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(`${seconds} ${sapisid} ${ORIGIN}`));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return `SAPISIDHASH ${seconds}_${hash}`;
}

async function fetchAskToken(videoId: string): Promise<string | undefined> {
  const response = await patientFetch(watchUrl(videoId), { credentials: 'include' });
  const html = await response.text();
  const json = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1];
  if (!json) return undefined;
  const panel = findFirst<AskPanel>(JSON.parse(json), 'chatInputViewModel', found => !!found.sendUserQueryCommand);
  return panel?.sendUserQueryCommand?.innertubeCommand?.continuationCommand?.token;
}

const tokens = new Map<string, string>();
const lastMessages = new Map<string, string>();

async function askToken(videoId: string, config: YouTubeConfig): Promise<string> {
  const token = tokens.get(videoId) || config.askToken || await fetchAskToken(videoId);
  if (!token) throw new AskError('unavailable');
  tokens.set(videoId, token);
  return token;
}

interface AskAnswer {
  text: string;
  suggestions: string[];
}

type AskMode = 'newChat' | 'followUp' | 'aside';

let lastRequest: Promise<unknown> = Promise.resolve();

export function askYouTube(videoId: string, question: string, mode: AskMode): Promise<AskAnswer> {
  const answer = lastRequest.then(() => requestAnswer(videoId, question, mode));
  lastRequest = answer.catch(() => undefined);
  return answer;
}

async function requestAnswer(videoId: string, question: string, mode: AskMode, isRetry = false): Promise<AskAnswer> {
  const config = await send('youtubeConfig', videoId);
  if (!config?.clientVersion) throw new AskError('failed');
  if (!config.sapisid) throw new AskError('signedOut');

  const messageId = `youchat-${Date.now()}`;
  const response = await patientFetch(`${ORIGIN}/youtubei/v1/get_panel?prettyPrint=false`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: await authorization(config.sapisid),
      'X-Origin': ORIGIN,
      'X-Goog-AuthUser': config.sessionIndex,
    },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: config.clientVersion, visitorData: config.visitorData } },
      continuation: await askToken(videoId, config),
      formData: { inputComposerFormData: {
        clientMessageId: messageId,
        previousClientMessageId: mode === 'followUp' ? lastMessages.get(videoId) : undefined,
        playerOffsetMs: '0',
        userInputText: question,
      } },
    }),
  }, ANSWER_LIMIT_MS);
  if (!response.ok) {
    tokens.delete(videoId);
    throw new AskError('failed');
  }

  const json: unknown = await response.json();
  const item = findFirst<ChatItem>(json, 'youChatItemViewModel', found => (found.text?.content?.length ?? 0) >= MIN_ANSWER_LENGTH);
  const text = item?.text?.content?.trim();
  if (!text) throw new AskError('failed');
  const isRefusal = !item?.text?.commandRuns?.length && !findFirst(json, 'chipsData', () => true);
  if (isRefusal && !isRetry) return requestAnswer(videoId, question, mode, true);
  if (isRefusal && mode === 'newChat') throw new AskError('failed');
  if (mode !== 'aside') lastMessages.set(videoId, messageId);
  return { text, suggestions: config.suggestions };
}
