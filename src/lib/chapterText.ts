import type { Chapter } from '../types';
import { toSeconds } from './captions.ts';

const MIN_CHAPTERS = 3;
const MIN_GAP_SECONDS = 5;
const MAX_TITLE_CHARS = 100;
const LONG_VIDEO_SECONDS = 20 * 60;

const FORMAT = 'a bulleted list, one chapter per bullet as "M:SS Title" (H:MM:SS past one hour), in order, starting at 0:00 and covering the video to its end, 4 to 15 chapters, each title under 8 words';

export const CHAPTERS_QUESTION = `Split this whole video into chapters. Reply only with ${FORMAT}.`;

const TIME = '\\d{1,3}(?::\\d{2}){1,2}';
const LEADING_TIME = new RegExp(`^(?:\\d{1,3}[.)]\\s+)?[\\[(]?(${TIME})[\\])]?(?:\\s*[-–—]\\s*[\\[(]?${TIME}[\\])]?)?[\\s\\-–—:.]*(\\D.*|\\d.*)$`);
const INLINE_TIME = new RegExp(`(?<![-–—]\\s*)\\s+(?=[\\[(]?${TIME}(?!\\d))`, 'g');
const TRAILING_TIME = new RegExp(`^(.+?)[\\s\\-–—:]*[\\[(]?(?<![\\d:])(${TIME})[\\])]?$`);

function cleanLine(line: string): string {
  return line
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*`|#>•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-–—]\s*/, '');
}

function parseLine(line: string): Chapter | null {
  const leading = LEADING_TIME.exec(line);
  const trailing = leading ? null : TRAILING_TIME.exec(line);
  const time = leading?.[1] || trailing?.[2];
  const title = (leading?.[2] || trailing?.[1] || '').trim();
  if (!time || !title) return null;
  return { start: toSeconds(time), title: title.slice(0, MAX_TITLE_CHARS) };
}

export function parseChapters(text: string): Chapter[] {
  const chapters: Chapter[] = [];
  for (const line of text.split('\n')) {
    const chapter = parseLine(cleanLine(line));
    if (!chapter) continue;
    const previous = chapters[chapters.length - 1];
    if (previous && chapter.start < previous.start + MIN_GAP_SECONDS) continue;
    chapters.push(chapter);
  }
  return chapters.length >= MIN_CHAPTERS ? chapters : [];
}

export function chaptersFromAnswer(answer: string): Chapter[] {
  const onePerLine = answer.split('\n').map(line => ` ${cleanLine(line)}`.replace(INLINE_TIME, '\n')).join('\n');
  return parseChapters(onePerLine);
}

export function coversVideo(chapters: Chapter[], duration: number): boolean {
  const last = chapters[chapters.length - 1];
  if (!last || (duration && last.start >= duration)) return false;
  return duration < LONG_VIDEO_SECONDS || last.start > duration / 2;
}
