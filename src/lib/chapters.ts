import type { Chapter } from '../types';

const INDEX_KEY = 'ebutiaChaptersIndex';
const LIMIT = 200;

const chaptersKey = (videoId: string) => `ebutiaChapters:${videoId}`;

export async function savedChapters(videoId: string): Promise<Chapter[]> {
  const key = chaptersKey(videoId);
  const stored: unknown = (await chrome.storage.local.get(key))[key];
  return Array.isArray(stored) ? stored as Chapter[] : [];
}

export async function saveChapters(videoId: string, chapters: Chapter[]): Promise<void> {
  const stored: unknown = (await chrome.storage.local.get(INDEX_KEY))[INDEX_KEY];
  const known = Array.isArray(stored) ? stored as string[] : [];
  const index = [videoId, ...known.filter(id => id !== videoId)];
  const dropped = index.splice(LIMIT);
  await chrome.storage.local.set({ [chaptersKey(videoId)]: chapters, [INDEX_KEY]: index });
  if (dropped.length) await chrome.storage.local.remove(dropped.map(chaptersKey));
}
