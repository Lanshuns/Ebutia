import { HISTORY_KEY, loadHistory } from '../lib/history';
import { applyHistoryChange } from '../lib/historyChanges';
import type { HistoryChange } from '../lib/messages';

let queue: Promise<unknown> = Promise.resolve();

export function changeHistory(change: HistoryChange): Promise<string> {
  const written = queue.then(async () => {
    const entries = applyHistoryChange(await loadHistory(), change, crypto.randomUUID(), Date.now());
    await chrome.storage.local.set({ [HISTORY_KEY]: entries });
    return 'id' in change ? change.id : entries[0]?.id ?? '';
  });
  queue = written.catch(() => undefined);
  return written;
}
