import type { HistoryEntry } from '../types';
import { chatText, entryTitle } from './history';
import { watchUrl } from './video';

function chatMarkdown(entry: HistoryEntry): string {
  const date = new Date(entry.createdAt).toISOString().slice(0, 10);
  return [
    `## ${entryTitle(entry)}`,
    [entry.channelName, date].filter(Boolean).join(', '),
    watchUrl(entry.videoId),
    entry.question && `Q: ${entry.question}`,
    chatText(entry.summary, entry.followUps),
  ].filter(Boolean).join('\n\n');
}

export function downloadChats(entries: HistoryEntry[]): void {
  const text = ['# Ebutia chats', ...entries.map(chatMarkdown)].join('\n\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ebutia-chats.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
