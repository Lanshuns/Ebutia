import type { FollowUp, HistoryEntry } from '../types';

export const HISTORY_KEY = 'ebutiaHistory';

export async function loadHistory(): Promise<HistoryEntry[]> {
  const stored: unknown = (await chrome.storage.local.get(HISTORY_KEY))[HISTORY_KEY];
  return Array.isArray(stored) ? stored as HistoryEntry[] : [];
}

export async function savedSummary(videoId: string): Promise<HistoryEntry | undefined> {
  return (await loadHistory()).find(entry => entry.videoId === videoId);
}

export function onHistoryChange(run: () => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[HISTORY_KEY]) run();
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

export function entryTitle(entry: HistoryEntry): string {
  return entry.customTitle?.trim() || entry.videoTitle || entry.videoId;
}

export function chatText(summary: string, followUps: FollowUp[] = []): string {
  return [summary, ...followUps.flatMap(turn => [`Q: ${turn.question}`, turn.answer])].join('\n\n');
}
