const KEY = 'ebutiaHasNews';
const NEWS_VERSION = 3;

export async function announceUpdate(previousVersion = ''): Promise<void> {
  if (parseInt(previousVersion) < NEWS_VERSION) await chrome.storage.local.set({ [KEY]: true });
}

export async function hasNews(): Promise<boolean> {
  return !!(await chrome.storage.local.get(KEY))[KEY];
}

export function dismissNews(): Promise<void> {
  return chrome.storage.local.remove(KEY);
}
