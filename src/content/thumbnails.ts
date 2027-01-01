import config from '../../config.json';
import { t } from '../lib/i18n';
import { getVideoId } from '../lib/video';
import { settings } from './currentSettings';
import { button, logo } from './dom';

const { videoSelectors, thumbnailSelectors, thumbnailLinkSelectors, overlaySelectors, endpointSelector } = config.youtube.hover;
const MIN_WIDTH = 150;
const HIDE_DELAY_MS = 300;

function videoIdOf(card: Element): string | null {
  const link = card.querySelector(thumbnailLinkSelectors) ?? card.querySelector(endpointSelector);
  const href = link?.getAttribute('href');
  return href ? getVideoId(href) : null;
}

function cardUnder({ target, clientX, clientY }: MouseEvent): Element | null {
  const element = target as Element;
  if (!element.closest(overlaySelectors)) return element.closest(videoSelectors);
  const covered = document.elementsFromPoint(clientX, clientY).find(item => item.closest(videoSelectors));
  return covered?.closest(videoSelectors) ?? null;
}

export function startThumbnailButton(summarize: (videoId: string) => void): void {
  let card: Element | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const node = button('ebutia-thumbnail-button', logo(26), () => {
    const videoId = card && videoIdOf(card);
    hide();
    if (videoId) summarize(videoId);
  });
  function hide(): void {
    clearTimeout(hideTimer);
    node.remove();
    card = null;
  }

  function place(): void {
    const box = card?.querySelector(thumbnailSelectors)?.getBoundingClientRect();
    if (!box || box.width < MIN_WIDTH) return hide();
    node.style.left = `${box.left + 8}px`;
    node.style.top = `${box.top + 8}px`;
  }

  function show(next: Element): void {
    if (!videoIdOf(next)) return;
    card = next;
    node.title = t('summarizeWithEbutia');
    node.setAttribute('aria-label', node.title);
    document.body.append(node);
    place();
  }

  document.addEventListener('mouseover', event => {
    const next = node.contains(event.target as Node) ? card : cardUnder(event);
    if (next && next === card) {
      clearTimeout(hideTimer);
    } else if (next && settings().enabled && settings().thumbnailButton && !document.fullscreenElement) {
      hide();
      show(next);
    } else if (card) {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(hide, HIDE_DELAY_MS);
    }
  });
  window.addEventListener('scroll', () => { if (card) place(); }, { passive: true });
  window.addEventListener('yt-navigate-start', hide);
}
