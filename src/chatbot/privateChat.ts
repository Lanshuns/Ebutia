import type { Chatbot } from '../lib/chatbots';
import { until } from './wait';

const TURNED_ON_KEY = 'ebutiaTurnedOnTemporaryChat';
const BUTTON_WAIT_MS = 3000;
const SWITCH_WAIT_MS = 2000;

const needsNothing = async () => undefined;

export async function startPrivateChat({ account, privateChat }: Chatbot): Promise<(() => Promise<void>) | null> {
  if (!account || !privateChat || !document.querySelector(account)) return needsNothing;
  const button = () => document.querySelector<HTMLElement>(privateChat.button);
  const isOn = () => !!document.querySelector(privateChat.on);
  if (!await until(() => !!button(), BUTTON_WAIT_MS)) return null;

  const wasLeftOn = !!(await chrome.storage.local.get(TURNED_ON_KEY))[TURNED_ON_KEY];
  if (isOn() && !wasLeftOn) return needsNothing;
  await chrome.storage.local.set({ [TURNED_ON_KEY]: true });
  if (!isOn()) button()?.click();
  if (!await until(isOn, SWITCH_WAIT_MS)) return null;

  return async () => {
    if (!button()) document.querySelector<HTMLElement>(privateChat.newChat)?.click();
    if (!await until(() => !!button(), BUTTON_WAIT_MS)) return;
    if (isOn()) button()?.click();
    if (await until(() => !!button() && !isOn(), SWITCH_WAIT_MS)) await chrome.storage.local.remove(TURNED_ON_KEY);
  };
}
