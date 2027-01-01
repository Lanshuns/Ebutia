import type { WatchedOutcome } from './messages';
import { patientFetch } from './patientFetch';
import { recordStat } from './stats';
import { watchUrl } from './video';

const KEY = 'ebutiaWatched';
const LIMIT = 1000;
const CPN_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';

export async function loadWatched(): Promise<string[]> {
  return (await chrome.storage.local.get(KEY))[KEY] as string[] | undefined ?? [];
}

async function saveWatched(videoId: string): Promise<void> {
  const others = (await loadWatched()).filter(id => id !== videoId);
  await chrome.storage.local.set({ [KEY]: [videoId, ...others].slice(0, LIMIT) });
}

export function onWatchedChange(run: (videoIds: string[]) => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[KEY]) run(changes[KEY].newValue as string[] | undefined ?? []);
  });
}

function trackingUrl(html: string, name: string): string | undefined {
  const quoted = html.match(new RegExp(`"${name}":\\{"baseUrl":("[^"]+")`))?.[1];
  return quoted && (JSON.parse(quoted) as string).replace('//s.youtube.com', '//www.youtube.com');
}

export async function markWatched(videoId: string): Promise<WatchedOutcome> {
  const html = await (await patientFetch(watchUrl(videoId), { credentials: 'include' })).text();
  if (!html.includes('"LOGGED_IN":true')) return 'problem_signedOut';
  const playback = trackingUrl(html, 'videostatsPlaybackUrl');
  const watchtime = trackingUrl(html, 'videostatsWatchtimeUrl');
  if (!playback || !watchtime) return 'somethingFailed';

  const seconds = html.match(/"lengthSeconds":"(\d+)"/)?.[1] ?? '60';
  const cpn = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => CPN_CHARS[byte & 63]).join('');
  const started = await patientFetch(`${playback}&ver=2&cpn=${cpn}&final=1`, { credentials: 'include' });
  const finished = started.ok && await patientFetch(`${watchtime}&ver=2&cpn=${cpn}&st=0&et=${seconds}&state=paused&final=1`, { credentials: 'include' });
  if (!finished || !finished.ok) return 'somethingFailed';
  if (!(await loadWatched()).includes(videoId)) void recordStat('watched');
  await saveWatched(videoId);
  return 'markedWatched';
}
