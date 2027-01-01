const KEY = 'ebutiaHasNews';

export async function announceUpdate(previousVersion?: string): Promise<void> {
  if (previousVersion !== chrome.runtime.getManifest().version) await chrome.storage.local.set({ [KEY]: true });
}

export async function hasNews(): Promise<boolean> {
  return !!(await chrome.storage.local.get(KEY))[KEY];
}

export function dismissNews(): Promise<void> {
  return chrome.storage.local.remove(KEY);
}
