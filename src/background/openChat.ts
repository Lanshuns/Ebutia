import { callChat } from '../lib/chatCall';
import { closeHiddenFrame } from './hiddenPage';

const KEY = 'ebutiaOpenChat';
const GOODBYE_MS = 8000;

interface OpenChat {
  chat: string;
  videoId: string;
  tabId?: number;
  isBusy: boolean;
}

export async function openChat(): Promise<OpenChat | undefined> {
  return (await chrome.storage.session.get(KEY))[KEY] as OpenChat | undefined;
}

export function rememberChat(chat: OpenChat): Promise<void> {
  return chrome.storage.session.set({ [KEY]: chat });
}

export async function forgetChat(chat: string): Promise<void> {
  if ((await openChat())?.chat === chat) await chrome.storage.session.remove(KEY);
}

export async function endChat(chat: string): Promise<void> {
  await forgetChat(chat);
  await callChat({ chat });
  setTimeout(() => void closeHiddenFrame(chat), GOODBYE_MS);
}

export async function leaveChat(tabId: number | undefined): Promise<void> {
  const open = await openChat();
  if (!open || open.tabId !== tabId) return;
  if (open.isBusy) await forgetChat(open.chat);
  else await endChat(open.chat);
}
