import { send } from '../lib/messages';
import { isOpenVideo, loadVideo } from './videoData';

const CHECK_EVERY_MS = 200;
const TRIES = 225;
const CATEGORY_TRIES = 25;
const MUSIC = 'Music';

const COLUMNS = ['ytd-watch-flexy:not([hidden]) #secondary-inner', 'ytd-watch-flexy:not([hidden]) #secondary'];

const isPlaylist = () => new URLSearchParams(location.search).has('list');

export const isColumnShared = () => isPlaylist() || !!document.querySelector('ytd-watch-flexy:not([hidden]) ytd-live-chat-frame');

export function column(): HTMLElement | undefined {
  return COLUMNS.map(selector => document.querySelector<HTMLElement>(selector)).find(found => !!found?.getBoundingClientRect().width) ?? undefined;
}

export async function hasFreeColumn(videoId: string): Promise<boolean> {
  if (isPlaylist() || (await loadVideo(videoId)).isLive) return false;
  for (let tries = TRIES; tries > 0 && isOpenVideo(videoId); tries--) {
    if (column()) return true;
    await new Promise(resolve => setTimeout(resolve, CHECK_EVERY_MS));
  }
  return false;
}

export async function isMusic(videoId: string): Promise<boolean> {
  for (let tries = CATEGORY_TRIES; tries > 0 && isOpenVideo(videoId); tries--) {
    const category = await send('videoCategory', videoId).catch(() => '');
    if (category !== null) return category === MUSIC;
    await new Promise(resolve => setTimeout(resolve, CHECK_EVERY_MS));
  }
  return false;
}

export function showCommentsInstead(videoId: string): void {
  const hasRail = !!document.querySelector('yt-side-rail-view-model [role="tab"]');
  if (hasRail && isOpenVideo(videoId)) void openSidePanel(videoId, 'comments');
}

export async function openSidePanel(videoId: string, panel: 'comments' | 'description', replaceOpen = false): Promise<void> {
  if (isPlaylist()) return;
  for (let tries = TRIES; tries > 0 && isOpenVideo(videoId); tries--) {
    const isRailReady = !!document.querySelector('yt-side-rail-view-model [role="tab"]');
    if (isRailReady && await send('openSidePanel', { videoId, panel, replaceOpen }).catch(() => true)) return;
    await new Promise(resolve => setTimeout(resolve, CHECK_EVERY_MS));
  }
}
