const LOG_KEY = 'ebutiaDebugLog';
const ENABLED_KEY = 'ebutiaDiagnostics';
const LIMIT = 100;

interface DebugEvent {
  at: number;
  type: 'metadata_unavailable' | 'transcript_failed';
  videoId: string;
  detail?: string;
}

let queue: Promise<void> = Promise.resolve();

export async function diagnosticsEnabled(): Promise<boolean> {
  return (await chrome.storage.local.get(ENABLED_KEY))[ENABLED_KEY] === true;
}

export async function loadDebugLog(): Promise<DebugEvent[]> {
  const stored: unknown = (await chrome.storage.local.get(LOG_KEY))[LOG_KEY];
  return Array.isArray(stored) ? stored as DebugEvent[] : [];
}

export function recordDebugEvent(type: DebugEvent['type'], videoId: string, detail?: string): void {
  queue = queue.then(async () => {
    if (!await diagnosticsEnabled()) return;
    const log = [{ at: Date.now(), type, videoId, detail }, ...await loadDebugLog()].slice(0, LIMIT);
    await chrome.storage.local.set({ [LOG_KEY]: log });
  }).catch(() => undefined);
}

export async function setDiagnostics(enabled: boolean): Promise<void> {
  await chrome.storage.local.set({ [ENABLED_KEY]: enabled });
  if (!enabled) await chrome.storage.local.remove(LOG_KEY);
}
