import type { HistoryEntry } from '../types';
import { toSeconds } from './captions.ts';
import { bestTime, withoutTimes } from './timeRefs.ts';

export interface SummaryPoint {
  text: string;
  time?: string;
  seconds?: number;
}

interface SummaryParts {
  lead: string;
  points: SummaryPoint[];
  rest: string;
}

const BULLET = /^\s*(?:[*•-]|\d{1,2}[.)])\s+/;
const HEADING = /^\s*(?:#{1,4}\s.*|\*\*[^*]+\*\*:?|-{3,})\s*$/;
const LEAD_LIMIT = 320;
const MIN_POINTS = 2;

function toPoint(line: string): SummaryPoint {
  const text = line.replace(BULLET, '').trim();
  const time = bestTime(text);
  return time ? { text: withoutTimes(text), time, seconds: toSeconds(time) } : { text };
}

export function parseSummary(summary: string): SummaryParts | null {
  const lines = summary.split('\n').map(line => line.trimEnd()).filter(line => line.trim());
  const [lead, ...others] = lines;
  if (!lead || BULLET.test(lead) || lead.startsWith('#') || withoutTimes(lead).length > LEAD_LIMIT) return null;

  const end = others.findIndex(line => !BULLET.test(line));
  const bullets = end === -1 ? others : others.slice(0, end);
  const points = bullets.map(toPoint);
  if (points.length < MIN_POINTS || !points.some(point => point.time)) return null;
  return { lead: withoutTimes(lead), points, rest: end === -1 ? '' : others.slice(end).join('\n') };
}

export function parseOverview(summary: string): { lead: string; rest: string } | null {
  const [lead, ...paragraphs] = summary.trim().split(/\n\s*\n/);
  if (!paragraphs.length || BULLET.test(lead) || withoutTimes(lead).length > LEAD_LIMIT) return null;
  return { lead: withoutTimes(lead), rest: paragraphs.join('\n\n') };
}

function viewersStart(lines: string[], isOverview?: boolean): number {
  if (isOverview) return lines.findIndex(line => HEADING.test(line) || BULLET.test(line));
  return lines.findLastIndex(line => BULLET.test(line) && bestTime(line)) + 1;
}

export function splitViewers({ chatbot, question, summary, isOverview, isCustom }: Pick<HistoryEntry, 'chatbot' | 'question' | 'summary' | 'isOverview' | 'isCustom'>): { main: string; viewers: string } {
  const lines = summary.split('\n');
  const start = viewersStart(lines, isOverview);
  if (!chatbot || question || isCustom || start < 1) return { main: summary, viewers: '' };
  const viewers = lines.slice(start).filter(line => !HEADING.test(line)).join('\n').trim();
  return { main: lines.slice(0, start).join('\n').trim(), viewers };
}
