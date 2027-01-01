import { formatTime, type Caption } from '../lib/captions';
import { t } from '../lib/i18n';
import { textDirection } from '../lib/textDirection';
import { button, dropdown, el, iconButton } from './dom';
import { waitingLines } from './progressView';
import { playFrom } from './player';
import type { Session } from './session';

const DIRECTION_SAMPLE = 20;

function lineRow({ start, text }: Caption): HTMLElement {
  const row = el('button', 'ebutia-line', el('b', '', formatTime(start)), el('span', '', text));
  row.type = 'button';
  row.value = String(start);
  return row;
}

function searchBox(lines: HTMLElement[]): HTMLElement {
  const input = el('input', 'ebutia-search');
  input.type = 'search';
  input.placeholder = t('searchTranscript');
  input.setAttribute('aria-label', t('searchTranscript'));
  input.dir = 'auto';
  input.addEventListener('input', () => {
    const wanted = input.value.trim().toLowerCase();
    for (const line of lines) line.hidden = !line.textContent?.toLowerCase().includes(wanted);
  });
  return input;
}

function languagePicker(session: Session): HTMLElement | false {
  const { captionLanguages = [], captionsUrl = '' } = session.video ?? {};
  if (captionLanguages.length < 2) return false;
  const choices = captionLanguages.map(({ name, url }) => ({ value: url, label: url === captionsUrl ? t('originalLanguage', name) : name }));
  return dropdown(t('transcriptLanguage'), session.captionsUrl ?? captionsUrl, choices, url => void session.changeTranscriptLanguage(url));
}

export function viewTranscript(session: Session, copy: () => void): HTMLElement[] {
  const { videoId, transcript } = session;
  if (transcript.kind === 'loading') return waitingLines();
  const picker = languagePicker(session);
  if (transcript.kind === 'none') return [el('div', 'ebutia-center', el('p', 'ebutia-meta', t('transcriptNone')), picker)];
  if (transcript.kind === 'failed') {
    return [el('div', 'ebutia-center', el('p', 'ebutia-meta', t('problem_connection')), button('ebutia-button', t('tryAgain'), () => void session.loadTranscript()), picker)];
  }
  const lines = transcript.lines.map(lineRow);
  const list = el('div', '', ...lines);
  list.addEventListener('click', event => {
    const row = (event.target as Element).closest<HTMLButtonElement>('.ebutia-line');
    if (row) playFrom(videoId, Number(row.value));
  });
  list.dir = textDirection(transcript.lines.slice(0, DIRECTION_SAMPLE).map(line => line.text).join(' '));
  return [el('div', 'ebutia-tools', searchBox(lines), picker, iconButton('copy', t('copyTranscript'), copy)), list];
}
