import { loadWatched, onWatchedChange } from '../lib/watched';

let watched = new Set<string>();

export const isMarkedWatched = (videoId: string) => watched.has(videoId);

export async function startWatched(onChange: () => void): Promise<void> {
  onWatchedChange(videoIds => {
    watched = new Set(videoIds);
    onChange();
  });
  watched = new Set(await loadWatched());
}
