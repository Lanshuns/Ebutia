import type { HistoryEntry } from '../types';
import { chatText, entryTitle } from './history.ts';

const ARABIC_MARKS = /[\u0640\u064b-\u0652\u0670]/g;
const SAME_LETTERS: [RegExp, string][] = [[/[\u0622\u0623\u0625\u0671]/g, '\u0627'], [/\u0649/g, '\u064a'], [/\u0629/g, '\u0647']];

function normalize(text: string): string {
  return SAME_LETTERS.reduce((result, [letters, letter]) => result.replace(letters, letter), text.toLowerCase().replace(ARABIC_MARKS, ''));
}

const WORDS_BEFORE = 4;
const SNIPPET_WORDS = 16;

const wordsOf = (query: string) => normalize(query).split(/\s+/).filter(Boolean);

export function searchHistory(entries: HistoryEntry[], query: string): HistoryEntry[] {
  const words = wordsOf(query);
  if (!words.length) return entries;
  return entries.filter(entry => {
    const text = normalize([entryTitle(entry), entry.channelName, chatText(entry.summary, entry.followUps)].join(' '));
    return words.every(word => text.includes(word));
  });
}

export function matchInText(entry: HistoryEntry, query: string): string | undefined {
  const heading = normalize(`${entryTitle(entry)} ${entry.channelName}`);
  const wanted = wordsOf(query).filter(word => !heading.includes(word));
  if (!wanted.length) return undefined;
  const text = chatText(entry.summary, entry.followUps).replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '$1').replace(/[*#`]+|^\s*- /gm, '').split(/\s+/);
  const at = text.findIndex(word => wanted.some(part => normalize(word).includes(part)));
  if (at < 0) return undefined;
  const start = Math.max(0, at - WORDS_BEFORE);
  return `${start ? '… ' : ''}${text.slice(start, start + SNIPPET_WORDS).join(' ')}`;
}
