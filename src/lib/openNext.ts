const KEY = 'ebutiaOpenNext';

export type ShownSetting = 'sidePanel' | 'replaceMenus';
type Place = 'summary' | ShownSetting;

export function openNext(place: Place): Promise<void> {
  return chrome.storage.local.set({ [KEY]: place });
}

export async function takeOpenNext<Wanted extends Place>(...places: Wanted[]): Promise<Wanted | undefined> {
  const stored: unknown = (await chrome.storage.local.get(KEY))[KEY];
  const place = places.find(wanted => wanted === stored);
  if (place) await chrome.storage.local.remove(KEY);
  return place;
}
