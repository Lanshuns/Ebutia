import type { FollowUp, HistoryEntry } from '../types';
import type { HistoryChange, NewEntry } from './messages';

const LIMIT = 500;

function addEntry(entries: HistoryEntry[], entry: NewEntry, newId: string, now: number): HistoryEntry[] {
  const existing = entries.find(item => item.videoId === entry.videoId);
  const updated = { ...entry, id: existing?.id ?? newId, followUps: existing?.followUps ?? [], pinned: existing?.pinned, customTitle: existing?.customTitle, createdAt: now };
  return [updated, ...entries.filter(item => item !== existing)].filter((item, index) => index < LIMIT || item.pinned);
}

const hasText = (entry: HistoryEntry) => !!entry.summary || entry.followUps.length > 0;

function mergeDuplicates(entries: HistoryEntry[]): HistoryEntry[] {
  const byVideo = new Map<string, HistoryEntry[]>();
  for (const entry of entries.filter(hasText)) byVideo.set(entry.videoId, [...byVideo.get(entry.videoId) ?? [], entry]);
  return [...byVideo.values()].map(copies => ({
    ...copies.find(copy => copy.summary) ?? copies[0],
    followUps: copies.flatMap(copy => copy.followUps).sort((a, b) => a.createdAt - b.createdAt),
    pinned: copies.some(copy => copy.pinned),
  }));
}

export function applyHistoryChange(entries: HistoryEntry[], change: HistoryChange, newId: string, now: number): HistoryEntry[] {
  switch (change.kind) {
    case 'add':
      return addEntry(entries, change.entry, newId, now);
    case 'edit':
      return entries.map(entry => entry.id === change.id ? { ...entry, ...change.fields } : entry);
    case 'followUp': {
      const followUp = { question: change.question, answer: change.answer, createdAt: now };
      const isUpdate = (last: FollowUp | undefined) => last?.question === change.question;
      return entries.map(entry => entry.id === change.id
        ? { ...entry, followUps: [...isUpdate(entry.followUps.at(-1)) ? entry.followUps.slice(0, -1) : entry.followUps, followUp] }
        : entry);
    }
    case 'remove':
      return entries.filter(entry => entry.id !== change.id);
    case 'restore':
      return [...entries.filter(entry => entry.videoId !== change.entry.videoId), change.entry].sort((a, b) => b.createdAt - a.createdAt);
    case 'clear':
      return [];
    case 'mergeDuplicates':
      return mergeDuplicates(entries);
  }
}
