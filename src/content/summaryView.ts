import { CHATBOTS, chatbotIcon } from '../lib/chatbots';
import { formatTime } from '../lib/captions';
import { formatSummary } from '../lib/formatSummary';
import { direction, t } from '../lib/i18n';
import { startAfterChoices } from '../lib/startAfter';
import { textDirection } from '../lib/textDirection';
import { saveSettings } from '../lib/settings';
import { parseOverview, parseSummary, splitViewers, type SummaryPoint } from '../lib/summaryText';
import type { AskProblem } from '../lib/youtubeAsk';
import type { HistoryEntry } from '../types';
import { settings } from './currentSettings';
import { button, dropdown, el, iconButton, image } from './dom';
import { playFrom } from './player';
import { progressView, waitingLines } from './progressView';
import type { Session, SummaryState } from './session';
import { isOpenVideo } from './videoData';

export interface PanelActions {
  hasRule: () => boolean;
  copy: (text: string) => void;
  videoActions: () => HTMLElement[];
}

const WORDS_PER_MINUTE = 200;
const MAX_SUGGESTIONS = 2;
const GENERIC_SUGGESTIONS = 2;

function readingTime(text: string): string {
  return String(Math.max(1, Math.round(text.split(/\s+/).length / WORDS_PER_MINUTE)));
}

function markdown(className: string, text: string): HTMLElement {
  const node = el('div', className);
  node.dir = textDirection(text);
  node.innerHTML = formatSummary(text);
  return node;
}

function inlineMarkdown(className: string, text: string): HTMLElement {
  const node = el('span', className);
  node.append(...markdown('', text).querySelector('p')?.childNodes ?? [text]);
  return node;
}

function pointRow(videoId: string, { text, time, seconds }: SummaryPoint): HTMLElement {
  const jump = time !== undefined && seconds !== undefined && button('ebutia-time', time, () => playFrom(videoId, seconds));
  return el('li', '', jump || el('span'), inlineMarkdown('', text));
}

function opening(lead: string, summary: string, seconds: number): HTMLElement[] {
  const title = inlineMarkdown('ebutia-lead', lead);
  if (!seconds) return [title];
  const meta = el('p', 'ebutia-meta', t('readingTime', readingTime(summary), formatTime(seconds)));
  meta.dir = direction();
  return [title, meta];
}

function overviewParts(summary: string, seconds: number): HTMLElement[] {
  const parts = parseOverview(summary);
  return parts ? [...opening(parts.lead, summary, seconds), markdown('ebutia-text', parts.rest)] : [markdown('ebutia-text', summary)];
}

function summaryParts(videoId: string, summary: string, seconds: number): HTMLElement[] {
  const parts = parseSummary(summary);
  if (!parts) return [markdown('ebutia-text', summary)];
  const points = el('ul', 'ebutia-points', ...parts.points.map(point => pointRow(videoId, point)));
  return [...opening(parts.lead, summary, seconds), points, ...parts.rest ? [markdown('ebutia-text', parts.rest)] : []];
}

function viewersSection(viewers: string): HTMLElement {
  const title = el('h3', '', t('viewersSay'));
  title.dir = direction();
  return el('section', 'ebutia-viewers', title, markdown('ebutia-text', viewers));
}

function summaryText(videoId: string, main: string, seconds: number, isOverview = false, viewers = ''): HTMLElement {
  const parts = isOverview ? overviewParts(main, seconds) : summaryParts(videoId, main, seconds);
  const text = el('div', '', ...parts, viewers && viewersSection(viewers));
  text.dir = textDirection(main);
  return text;
}

function foldable(title: string, setting: 'showContinue' | 'showOptions', content: HTMLElement, badge?: string): HTMLElement {
  const fold = el('details', 'ebutia-fold', el('summary', 'ebutia-meta', title, badge && el('span', 'ebutia-badge-on', badge)), content);
  fold.open = settings()[setting];
  fold.addEventListener('toggle', () => {
    if (fold.open !== settings()[setting]) void saveSettings({ [setting]: fold.open });
  });
  return fold;
}

function continueRow(session: Session, entry: HistoryEntry): HTMLElement {
  const buttons = CHATBOTS.map(({ key, name }) => {
    const node = button('ebutia-chatbot', image(chatbotIcon(key), 22), () => void session.continueIn(key, entry));
    node.title = t('continueWithName', name);
    node.setAttribute('aria-label', node.title);
    return node;
  });
  return foldable(t('continueChatWith'), 'showContinue', el('div', 'ebutia-chatbots', ...buttons));
}

function answerActions(...buttons: HTMLElement[]): HTMLElement {
  const row = el('div', 'ebutia-actions', ...buttons);
  row.dir = direction();
  return row;
}

function overviewNote(session: Session): HTMLElement {
  return el('p', 'ebutia-switched', t('overviewNote'),
    button('ebutia-link', t('summarizeWithTimes'), () => void session.summarize()));
}

function summaryView(session: Session, state: Extract<SummaryState, { kind: 'summary' }>, actions: PanelActions): HTMLElement[] {
  const { entry, asking, draft, unanswered } = state;
  const { main, viewers } = splitViewers(entry);
  const turns = entry.followUps.flatMap(({ question, answer }) => [
    el('p', 'ebutia-question', question),
    markdown('ebutia-text', answer),
    answerActions(iconButton('copy', t('copyAnswer'), () => actions.copy(answer))),
  ]);
  const questions = state.suggestions.slice(GENERIC_SUGGESTIONS, GENERIC_SUGGESTIONS + MAX_SUGGESTIONS);
  const chips = el('div', 'ebutia-chips',
    ...questions.map(question => button('ebutia-chip', question, () => void session.ask(question, { isSuggested: true }))),
    !viewers && button('ebutia-chip', t('askViewers'), () => void session.ask(t('askViewers'), { withComments: true, isSuggested: true })),
  );
  return [
    entry.question && el('p', 'ebutia-question', entry.question),
    entry.isOverview && !asking && isOpenVideo(entry.videoId) && overviewNote(session),
    summaryText(entry.videoId, main, session.video?.seconds ?? 0, entry.isOverview, viewers),
    answerActions(
      iconButton('copy', t('copySummary'), () => actions.copy(entry.summary)),
      iconButton('again', t('summarizeAgain'), () => void session.summarize(settings().summarizeWith, entry.question)),
    ),
    ...turns,
    asking && el('p', 'ebutia-question', asking),
    draft && markdown('ebutia-text', draft),
    ...asking && !draft ? waitingLines() : [],
    unanswered && el('p', 'ebutia-error', t('askFailed')),
    unanswered && entry.chatbot && button('ebutia-button', t('showGemini'), () => void session.showGemini(unanswered)),
    unanswered && button('ebutia-button quiet', t('tryAgain'), () => void session.askAgain(unanswered)),
    !asking && !entry.followUps.length && chips,
    !asking && foldable(t('moreOptions'), 'showOptions', el('div', 'ebutia-tiles', ...actions.videoActions()), actions.hasRule() ? t('ruleOn') : undefined),
    !asking && continueRow(session, entry),
  ].filter((part): part is HTMLElement => !!part);
}

function autoSummarizeChoice(): HTMLElement {
  const box = el('input');
  box.type = 'checkbox';
  box.checked = settings().autoSummarize;
  const details = el('div', '',
    el('label', 'ebutia-source', t('startAfter'),
      dropdown(t('startAfter'), String(settings().startAfter), startAfterChoices(), seconds => void saveSettings({ startAfter: Number(seconds) }))),
    el('p', 'ebutia-meta', t('autoSummarizeNote')),
  );
  details.hidden = !box.checked;
  box.addEventListener('change', () => {
    details.hidden = !box.checked;
    void saveSettings({ autoSummarize: box.checked });
  });
  return el('div', 'ebutia-auto', el('label', 'ebutia-check', box, t('autoSummarize')), details);
}

function readyView(session: Session): HTMLElement[] {
  const seconds = session.video?.seconds;
  return [el('div', 'ebutia-center',
    el('h2', 'ebutia-lead', t('readyTitle')),
    !!seconds && el('p', 'ebutia-meta', t('videoLength', formatTime(seconds))),
    button('ebutia-button', t('summarize'), () => void session.summarize()),
    autoSummarizeChoice(),
  )];
}

function waitingView(session: Session, seconds: number): HTMLElement[] {
  const bar = el('div', 'ebutia-countdown', el('i'));
  bar.style.setProperty('--seconds', `${seconds}s`);
  return [el('div', 'ebutia-center',
    el('p', 'ebutia-status', t('startingSoon')),
    bar,
    button('ebutia-link', t('notThisVideo'), () => session.skipWaiting()),
  )];
}

function workingView(session: Session, state: Extract<SummaryState, { kind: 'working' }>): HTMLElement[] {
  const parts = state.draft
    ? [el('p', 'ebutia-status', t(`stage_${state.source}_writing`)), summaryText(session.videoId, state.draft, 0, session.isOverview)]
    : progressView(state);
  return session.nextQuestion ? [...parts, el('p', 'ebutia-question', session.nextQuestion)] : parts;
}

function chooseView(session: Session, problem: AskProblem, question?: string): HTMLElement[] {
  const always = el('input');
  always.type = 'checkbox';
  always.checked = true;
  const gemini = button('ebutia-button', '', () => {
    if (always.checked) void saveSettings({ ifUnavailable: 'gemini' });
    void session.summarize('gemini', question);
  });
  gemini.append(image(chatbotIcon('gemini'), 18), t('summarizeWithGemini'));
  return [el('div', 'ebutia-center', el('div', 'ebutia-card',
    el('h3', '', t(`problem_${problem}`)),
    el('p', '', t('geminiNote')),
    gemini,
    el('label', 'ebutia-check', always, t('everyTime')),
  ))];
}

function problemView(session: Session, reason: string): HTMLElement[] {
  return [el('div', 'ebutia-center', el('div', 'ebutia-card',
    el('h3', '', t(`problem_${reason}`)),
    reason === 'busy' && el('p', '', t('busyNote')),
    reason === 'busy' && button('ebutia-button', t('showGemini'), () => void session.showGemini()),
    button(reason === 'busy' ? 'ebutia-button quiet' : 'ebutia-button', t('tryAgain'), () => void session.tryAgain()),
  ))];
}

export function viewSummary(session: Session, actions: PanelActions): HTMLElement[] {
  const state = session.summary;
  switch (state.kind) {
    case 'loading': return waitingLines();
    case 'waiting': return waitingView(session, state.seconds);
    case 'ready': return readyView(session);
    case 'working': return workingView(session, state);
    case 'summary': return summaryView(session, state, actions);
    case 'choose': return chooseView(session, state.problem, state.question);
    case 'problem': return problemView(session, state.reason);
  }
}
