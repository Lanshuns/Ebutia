import type { Chapter } from '../types';
import { t } from '../lib/i18n';
import { watchUrl } from '../lib/video';
import { settings } from './currentSettings';
import { button, el, logo, waitForElement } from './dom';
import { isOpenVideo } from './videoData';

const BUTTON_CLASS = 'ebutia-player-button';
const MARKS_CLASS = 'ebutia-chapter-marks';

function mainVideo(): HTMLVideoElement | null {
  return document.querySelector<HTMLVideoElement>('#movie_player video');
}

const isAdShowing = () => !!document.querySelector('#movie_player.ad-showing');

function afterAd(run: () => void): void {
  const player = document.querySelector('#movie_player');
  if (!player || !isAdShowing()) return run();
  const observer = new MutationObserver(() => {
    if (isAdShowing()) return;
    observer.disconnect();
    run();
  });
  observer.observe(player, { attributes: true, attributeFilter: ['class'] });
}

export function videoTime(): number | undefined {
  return isAdShowing() ? undefined : mainVideo()?.currentTime;
}

let wantedTime: number | undefined;

export function playFrom(videoId: string, seconds: number): void {
  if (!isOpenVideo(videoId) || !mainVideo()) {
    window.open(watchUrl(videoId, seconds), '_blank');
    return;
  }
  const isWaiting = wantedTime !== undefined;
  wantedTime = seconds;
  if (isWaiting) return;
  afterAd(() => {
    const video = mainVideo();
    if (video && wantedTime !== undefined && isOpenVideo(videoId)) {
      video.currentTime = wantedTime;
      void video.play().catch(() => undefined);
    }
    wantedTime = undefined;
  });
}

export async function addPlayerButton(run: () => void): Promise<void> {
  const controls = await waitForElement('#movie_player .ytp-right-controls');
  const isWanted = settings().enabled && settings().playerButton;
  if (!controls || !isWanted || document.querySelector(`.${BUTTON_CLASS}`)) return;
  const node = button(`ytp-button ${BUTTON_CLASS}`, logo(24), run);
  node.title = t('summarizeWithEbutia');
  node.setAttribute('aria-label', node.title);
  controls.prepend(node);
}

export function removePlayerButton(): void {
  document.querySelector(`.${BUTTON_CLASS}`)?.remove();
}

export function clearChapterMarks(): void {
  document.querySelector(`.${MARKS_CLASS}`)?.remove();
}

export function drawChapterMarks(videoId: string, chapters: Chapter[]): void {
  afterAd(() => { if (isOpenVideo(videoId)) drawMarks(chapters); });
}

function drawMarks(chapters: Chapter[]): void {
  clearChapterMarks();
  const duration = mainVideo()?.duration;
  const bar = document.querySelector('#movie_player .ytp-progress-bar');
  if (!bar || !duration || !Number.isFinite(duration)) return;
  const marks = chapters.filter(chapter => chapter.start > 0 && chapter.start < duration).map(chapter => {
    const mark = el('span');
    mark.style.left = `${(chapter.start / duration) * 100}%`;
    return mark;
  });
  bar.append(el('div', MARKS_CLASS, ...marks));
}
