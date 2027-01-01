const KEY = 'ebutiaGeminiPausedUntil';
const PAUSE_MS = 10 * 60_000;

export async function isGeminiPaused(): Promise<boolean> {
  const until = (await chrome.storage.local.get(KEY))[KEY] as number | undefined;
  return !!until && Date.now() < until;
}

export function pauseGemini(): Promise<void> {
  return chrome.storage.local.set({ [KEY]: Date.now() + PAUSE_MS });
}

export function resumeGemini(): Promise<void> {
  return chrome.storage.local.remove(KEY);
}
