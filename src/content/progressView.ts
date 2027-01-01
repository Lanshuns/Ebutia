import { t } from '../lib/i18n';
import { saveSettings } from '../lib/settings';
import { settings } from './currentSettings';
import { button, el } from './dom';
import type { Progress, Stage } from './session';

const STAGES: Record<Progress['source'], Stage[]> = {
  youtube: ['reading', 'writing'],
  gemini: ['reading', 'sending', 'writing'],
};

const skeleton = (...widths: number[]) => widths.map(width => {
  const line = el('div', 'ebutia-skeleton');
  line.style.width = `${width}%`;
  return line;
});

export function waitingLines(): HTMLElement[] {
  return skeleton(94, 82, 60);
}

function chapterLines(): HTMLElement[] {
  return [70, 52, 64].map(width => {
    const row = el('div', 'ebutia-chapter', el('i', 'ebutia-skeleton'), el('div', '', ...skeleton(width, 24)));
    row.setAttribute('aria-hidden', 'true');
    return row;
  });
}

function noteLine(note: string): HTMLElement[] {
  if (note === t('waitingTurn')) return [el('p', 'ebutia-switched ebutia-waits', note)];
  if (note !== t('switchedToGemini')) return [el('p', 'ebutia-switched', note)];
  if (!settings().showSwitched) return [];
  const line = el('p', 'ebutia-switched', note, button('ebutia-link', t('dontShowAgain'), () => {
    line.remove();
    void saveSettings({ showSwitched: false });
  }));
  return [line];
}

export function progressView({ source, stage, note }: Progress, makesChapters = false): HTMLElement[] {
  const current = STAGES[source].indexOf(stage);
  const steps = STAGES[source].map((step, index) => {
    const row = el('li', index < current ? 'done' : index === current ? 'now' : '', t(makesChapters ? `chapters_stage_${step}` : `stage_${source}_${step}`));
    row.toggleAttribute('aria-current', index === current);
    return row;
  });
  const list = el('ol', 'ebutia-steps', ...steps);
  list.setAttribute('aria-live', 'polite');
  return [...note ? noteLine(note) : [], list, ...makesChapters ? chapterLines() : waitingLines(), el('p', 'ebutia-slow', t('slowNote'))];
}
