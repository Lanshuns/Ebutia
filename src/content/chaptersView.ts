import { formatTime } from '../lib/captions';
import { t } from '../lib/i18n';
import { storyboardFrame } from '../lib/storyboard';
import { textDirection } from '../lib/textDirection';
import { saveSettings } from '../lib/settings';
import type { Chapter } from '../types';
import { settings } from './currentSettings';
import { button, el, image } from './dom';
import { playFrom } from './player';
import type { Session } from './session';
import { progressView, waitingLines } from './progressView';

const IMAGE_WIDTH = 104;
const IMAGE_HEIGHT = 58;
const INTO_CHAPTER = 3;

function chapterImage({ start, image: url }: Chapter, storyboard?: string): HTMLElement {
  if (url) {
    const picture = image(url, IMAGE_WIDTH);
    picture.height = IMAGE_HEIGHT;
    picture.loading = 'lazy';
    return picture;
  }
  const picture = el('i');
  const frame = storyboard ? storyboardFrame(storyboard, start + INTO_CHAPTER) : undefined;
  if (frame) {
    picture.style.cssText = `width:${frame.width}px;height:${frame.height}px;zoom:${IMAGE_WIDTH / frame.width}`;
    picture.style.backgroundImage = `url("${frame.url}")`;
    picture.style.backgroundPosition = `-${frame.left}px -${frame.top}px`;
  }
  return picture;
}

function chapterRow(videoId: string, chapter: Chapter, storyboard?: string): HTMLElement {
  const title = el('span', '', chapter.title);
  title.dir = 'auto';
  const row = button('ebutia-chapter', chapterImage(chapter, storyboard), () => playFrom(videoId, chapter.start));
  row.append(el('div', '', title, el('b', '', formatTime(chapter.start))));
  return row;
}

function chapterList(videoId: string, chapters: Chapter[], storyboard?: string): HTMLElement {
  const list = el('div', '', ...chapters.map(chapter => chapterRow(videoId, chapter, storyboard)));
  list.dir = textDirection(chapters.map(chapter => chapter.title).join(' '));
  return list;
}

function autoChaptersChoice(session: Session): HTMLElement {
  const box = el('input');
  box.type = 'checkbox';
  box.checked = settings().autoChapters;
  box.addEventListener('change', () => {
    void saveSettings({ autoChapters: box.checked });
    if (box.checked) void session.generateChapters();
  });
  return el('label', 'ebutia-check', box, t('autoChapters'));
}

function startingView(session: Session): HTMLElement[] {
  return [el('div', 'ebutia-center',
    el('h2', 'ebutia-lead', t('chaptersNone')),
    el('p', 'ebutia-status', t('chaptersStarting')),
    autoChaptersChoice(session),
  )];
}

function noChaptersView(session: Session, problem?: string): HTMLElement[] {
  const useGemini = !!problem || settings().summarizeWith !== 'youtube';
  return [el('div', 'ebutia-center',
    el('h2', 'ebutia-lead', t(problem && session.hasTriedChapters ? `chapters_${problem}` : 'chaptersNone')),
    useGemini
      ? button('ebutia-button', t('makeChaptersWithGemini'), () => void session.makeChaptersWithGemini())
      : button('ebutia-button', t('makeChapters'), () => void session.generateChapters()),
    useGemini && el('p', 'ebutia-meta', t('geminiNote')),
    autoChaptersChoice(session),
  )];
}

export function viewChapters(session: Session): HTMLElement[] {
  const state = session.chapters;
  switch (state.kind) {
    case 'loading': return waitingLines();
    case 'making': return progressView(state, true);
    case 'list': return [chapterList(session.videoId, state.chapters, session.video?.storyboard)];
    case 'none': return state.isStarting ? startingView(session) : noChaptersView(session, state.problem);
  }
}
