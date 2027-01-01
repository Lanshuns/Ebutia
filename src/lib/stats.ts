type StatKind = 'summaries' | 'watched' | 'questions' | 'seconds';
type Stats = Record<string, Partial<Record<StatKind, number>>>;

const STATS_KEY = 'ebutiaStats';
const KEEP_DAYS = 400;

let queue: Promise<void> = Promise.resolve();

function dayKey(date = new Date()): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}

export async function loadStats(): Promise<Stats> {
  const stored: unknown = (await chrome.storage.local.get(STATS_KEY))[STATS_KEY];
  return stored && typeof stored === 'object' ? stored as Stats : {};
}

export function recordStat(kind: StatKind, amount = 1): Promise<void> {
  queue = queue.then(async () => {
    const stats = await loadStats();
    const day = stats[dayKey()] ?? {};
    stats[dayKey()] = { ...day, [kind]: (day[kind] ?? 0) + amount };
    const recent = Object.entries(stats).sort(([a], [b]) => a.localeCompare(b)).slice(-KEEP_DAYS);
    await chrome.storage.local.set({ [STATS_KEY]: Object.fromEntries(recent) });
  }).catch(() => undefined);
  return queue;
}

export interface DayTotal {
  date: Date;
  value: number;
}

export function lastDays(stats: Stats, kind: StatKind, days: number): DayTotal[] {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - days + 1 + index);
    return { date, value: stats[dayKey(date)]?.[kind] ?? 0 };
  });
}

export function total(stats: Stats, kind: StatKind): number {
  return Object.values(stats).reduce((sum, day) => sum + (day[kind] ?? 0), 0);
}
