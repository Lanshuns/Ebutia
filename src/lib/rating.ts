import { loadStats, total } from './stats';

const RATING_KEY = 'ebutiaRatingPrompt';
const MIN_SUMMARIES = 3;
const MIN_DAYS = 2;

export async function shouldAskForRating(): Promise<boolean> {
  const answered = (await chrome.storage.local.get(RATING_KEY))[RATING_KEY] as { answered?: boolean } | undefined;
  if (answered?.answered) return false;
  const stats = await loadStats();
  const days = Object.values(stats).filter(day => day.summaries).length;
  return total(stats, 'summaries') >= MIN_SUMMARIES && days >= MIN_DAYS;
}

export function stopAskingForRating(): Promise<void> {
  return chrome.storage.local.set({ [RATING_KEY]: { answered: true } });
}
