import { direction, t } from '../lib/i18n';
import { activeRule } from '../lib/rules';
import { shouldAskForRating, stopAskingForRating } from '../lib/rating';
import { saveSettings } from '../lib/settings';
import { reviewUrl } from '../lib/stores';
import { getVideoId } from '../lib/video';
import { markWatched } from '../lib/watched';
import type { ShownSetting } from '../lib/openNext';
import { extensionIsAlive, send, type JobState } from '../lib/messages';
import { viewChapters } from './chaptersView';
import { followLook, forgetLook, settings } from './currentSettings';
import { button, el, icon, iconButton, keepKeysFromYouTube, logo } from './dom';
import { Follower } from './follower';
import { videoTime } from './player';
import { ruleForm } from './ruleForm';
import { applyPlace, loadPlace, makeMovable, resizeEdges, placeOf, savePlace, type Place } from './panelPlace';
import { Session } from './session';
import { column, isColumnShared, showCommentsInstead } from './sidePanel';
import { viewSummary, type PanelActions } from './summaryView';
import { viewTranscript } from './transcriptView';
import { isOpenVideo, loadTranscript, loadVideo } from './videoData';
import { isMarkedWatched } from './watched';

type Tab = 'summary' | 'chapters' | 'transcript';

type Note = keyof typeof NOTE_KEYS;

const RATING_DELAY_MS = 6000;
const NOTE_KEYS = { defaultNote: 'ebutiaDefaultNoteSeen', menusNote: 'ebutiaMenusNoteSeen' };
const NOTICE_MS = 2500;
const UNDO_MS = 6000;
const JUMP_FROM = 80;
const TIME_EVENTS = ['timeupdate', 'seeking'] as const;
const BESIDE_CLASS = 'ebutia-beside';
const ALONE_CLASS = 'ebutia-alone';
const DOCK_CHECK_MS = 1000;

const isWatchPage = () => !!getVideoId(location.href);

export class Panel {
  private readonly dockButton = iconButton('dock', t('dock'), () => this.dock());
  private readonly menu = el('div', 'ebutia-menu');
  private readonly more = iconButton('more', t('more'), () => this.toggleMenu());
  private readonly summaryTab = button('ebutia-tab', t('summary'), () => this.showTab('summary'));
  private readonly chaptersTab = button('ebutia-tab', t('chapters'), () => this.showTab('chapters'));
  private readonly transcriptTab = button('ebutia-tab', t('transcript'), () => this.showTab('transcript'));
  private readonly tabs = el('nav', '', this.summaryTab, this.chaptersTab, this.transcriptTab);
  private readonly videoTitle = el('div', 'ebutia-video');
  private readonly notes = {
    defaultNote: this.buildNote('defaultNote', 'sidePanel'),
    menusNote: this.buildNote('menusNote', 'replaceMenus'),
  };
  private readonly ratingNote = this.buildStrip(t('ratingText'), t('rate'),
    () => window.open(reviewUrl, '_blank', 'noopener'),
    () => void stopAskingForRating());
  private readonly summaryPane = el('div', 'ebutia-pane');
  private readonly chaptersPane = el('div', 'ebutia-pane ebutia-chapters');
  private readonly transcriptPane = el('div', 'ebutia-pane ebutia-transcript');
  private readonly followers = {
    chapters: new Follower(this.chaptersPane, () => this.renderJump()),
    transcript: new Follower(this.transcriptPane, () => this.renderJump()),
  };
  private readonly jump = button('ebutia-jump', '', () => this.jumpAhead());
  private sticksToEnd = false;
  private readonly question = el('input');
  private readonly source = el('div', 'ebutia-source');
  private readonly notice = el('div', 'ebutia-notice');
  private readonly askForm = this.buildAskForm();
  private readonly root = this.build();
  private tab: Tab = 'summary';
  private isEditingRule = false;
  private session?: Session;
  private shown: Partial<Record<Tab, unknown>> = {};
  private place?: Place;
  private ratingTimer?: ReturnType<typeof setTimeout>;
  private dockTimer?: ReturnType<typeof setInterval>;
  private noticeTimer?: ReturnType<typeof setTimeout>;

  private build(): HTMLElement {
    this.menu.hidden = true;
    this.notice.hidden = true;
    this.notice.setAttribute('role', 'status');
    const header = el('header', '', el('span', 'ebutia-badge', logo(26)), el('b', '', 'Ebutia'), this.dockButton, this.more, iconButton('close', t('close'), () => this.leave()), this.menu);
    const root = el('section', 'ebutia-panel', header, this.tabs, this.videoTitle, ...Object.values(this.notes), this.ratingNote, this.summaryPane, this.chaptersPane, this.transcriptPane, el('footer', '', this.jump, this.askForm, this.source), this.notice);
    root.dir = direction();
    root.setAttribute('aria-label', 'Ebutia');
    this.summaryPane.addEventListener('scroll', () => this.renderJump(), { passive: true });
    this.summaryPane.addEventListener('wheel', () => { this.sticksToEnd = false; }, { passive: true });
    keepKeysFromYouTube(root);
    makeMovable(root, header, place => this.moveTo(place), () => this.rememberPlace());
    root.append(...resizeEdges(root, place => this.moveTo(place), () => this.rememberPlace()));
    return root;
  }

  private buildStrip(text: string, action: string, onAction: () => void, onAnswer: () => void): HTMLElement {
    const answer = (run?: () => void) => () => {
      strip.hidden = true;
      onAnswer();
      run?.();
    };
    const strip = el('div', 'ebutia-strip', el('p', '', text), button('ebutia-link', action, answer(onAction)), iconButton('close', t('close'), answer()));
    strip.hidden = true;
    return strip;
  }

  private buildNote(note: Note, setting: ShownSetting): HTMLElement {
    return this.buildStrip(t(note), t('changeDefault'),
      () => void send('openSettings', setting),
      () => void chrome.storage.local.set({ [NOTE_KEYS[note]]: true }));
  }

  async showNote(note: Note): Promise<void> {
    const key = NOTE_KEYS[note];
    this.notes[note].hidden = !!(await chrome.storage.local.get(key))[key];
  }

  private hideNotes(): void {
    for (const note of Object.values(this.notes)) note.hidden = true;
    this.ratingNote.hidden = true;
  }

  private askForRatingSoon(): void {
    clearTimeout(this.ratingTimer);
    this.ratingTimer = setTimeout(() => void shouldAskForRating().then(isTime => {
      if (isTime && this.isOpen && Object.values(this.notes).every(note => note.hidden)) this.ratingNote.hidden = false;
    }), RATING_DELAY_MS);
  }

  private buildAskForm(): HTMLFormElement {
    this.question.placeholder = t('askPlaceholder');
    this.question.setAttribute('aria-label', t('askPlaceholder'));
    this.question.dir = 'auto';
    const submit = el('button', 'ebutia-send', icon('send'));
    submit.setAttribute('aria-label', t('ask'));
    const form = el('form', 'ebutia-ask', this.question, submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const question = this.question.value.trim();
      if (!question || !this.session) return;
      this.question.value = '';
      this.showTab('summary');
      void this.session.ask(question);
    });
    return form;
  }

  get isOpen(): boolean {
    return this.root.isConnected;
  }

  get isMoved(): boolean {
    return !!this.place;
  }

  get videoId(): string | undefined {
    return this.session?.videoId;
  }

  sessionFor(videoId: string): Session {
    if (this.session?.videoId !== videoId) {
      if (this.session) this.leaveChat();
      this.session?.end();
      this.shown = {};
      this.session = new Session(videoId, () => this.render());
    }
    return this.session!;
  }

  open(videoId: string, tab: Tab = 'summary', isAsked = true): Session {
    const isAlreadyHere = this.isOpen && this.videoId === videoId;
    const session = this.sessionFor(videoId);
    this.hideNotes();
    if (isWatchPage() && !isAlreadyHere) this.release();
    if (!isAlreadyHere) this.shown = {};
    this.mount();
    if (!isWatchPage()) void this.restorePlace();
    else if (isAsked) this.bringIntoView();
    this.tabs.hidden = !isOpenVideo(videoId);
    this.showTab(this.tabs.hidden ? 'summary' : tab);
    return session;
  }

  leave(): void {
    const { videoId } = this;
    const wasBeside = this.isOpen && !this.place && isWatchPage();
    this.close();
    if (wasBeside && videoId) showCommentsInstead(videoId);
  }

  close(): void {
    clearInterval(this.dockTimer);
    clearTimeout(this.ratingTimer);
    for (const type of TIME_EVENTS) document.removeEventListener(type, this.onTime, true);
    window.removeEventListener('pagehide', this.leaveChat);
    if (this.isOpen) this.leaveChat();
    this.session?.skipWaiting();
    this.root.remove();
    forgetLook(this.root);
    this.markBeside(false);
  }

  private readonly leaveChat = () => {
    if (extensionIsAlive()) void send('leaveChat', null).catch(() => undefined);
  };

  private mount(): void {
    followLook(this.root);
    clearInterval(this.dockTimer);
    const dock = () => {
      if (!extensionIsAlive()) return this.close();
      const target = this.place ? undefined : column();
      this.root.classList.toggle('at-edge', !target);
      this.markBeside(!!target);
      const parent = target ?? document.body;
      if (this.root.parentElement !== parent) parent.prepend(this.root);
    };
    dock();
    this.dockTimer = setInterval(dock, DOCK_CHECK_MS);
    for (const type of TIME_EVENTS) document.addEventListener(type, this.onTime, true);
    window.addEventListener('pagehide', this.leaveChat);
  }

  private markBeside(isBeside: boolean): void {
    document.body.classList.toggle(BESIDE_CLASS, isBeside);
    document.body.classList.toggle(ALONE_CLASS, isBeside && settings().hideVideos && !isColumnShared());
  }

  private moveTo(place: Place): void {
    this.place = place;
    if (this.root.parentElement !== document.body) document.body.prepend(this.root);
    this.markBeside(false);
    applyPlace(this.root, place);
    this.dockButton.hidden = false;
  }

  private rememberPlace(): void {
    if (!this.place) return;
    this.place = placeOf(this.root);
    if (!isWatchPage()) void savePlace(this.place);
  }

  private async restorePlace(): Promise<void> {
    const place = await loadPlace();
    if (isWatchPage()) return;
    this.dockButton.hidden = !place;
    if (place) this.moveTo(place);
  }

  private release(): void {
    this.place = undefined;
    applyPlace(this.root, undefined);
    this.dockButton.hidden = true;
  }

  private bringIntoView(): void {
    const { top } = this.root.getBoundingClientRect();
    if (top < 0 || top > innerHeight / 2) this.root.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  private dock(): void {
    if (!isWatchPage()) void savePlace(undefined);
    this.release();
    this.mount();
  }

  private readonly onTime = () => {
    const now = videoTime();
    if (now !== undefined && this.tab !== 'summary') this.followers[this.tab].mark(now);
  };

  private get textBelow(): number {
    const { scrollHeight, scrollTop, clientHeight } = this.summaryPane;
    return scrollHeight - scrollTop - clientHeight;
  }

  private renderJump(): void {
    if (this.tab === 'summary') {
      this.jump.hidden = this.textBelow < JUMP_FROM;
      this.jump.replaceChildren(icon('down'));
      this.jump.setAttribute('aria-label', t('goToEnd'));
      return;
    }
    const follower = this.followers[this.tab];
    this.jump.hidden = follower.isFollowing || !follower.hasRows;
    this.jump.replaceChildren(t('syncToVideo'));
    this.jump.removeAttribute('aria-label');
  }

  private jumpAhead(): void {
    if (this.tab !== 'summary') return this.followers[this.tab].sync();
    this.sticksToEnd = this.session?.summary.kind === 'working';
    this.summaryPane.scrollTo({ top: this.summaryPane.scrollHeight, behavior: 'smooth' });
  }

  private showTab(tab: Tab): void {
    this.tab = tab;
    this.isEditingRule = false;
    this.askForm.hidden = tab !== 'summary';
    if (tab === 'chapters') void this.session?.openChapters();
    if (tab === 'transcript') void this.session?.loadTranscript();
    this.render();
  }

  private render(): void {
    const { session } = this;
    if (!session || !this.isOpen) return;
    const { summary } = session;
    for (const [tab, node, pane] of [['summary', this.summaryTab, this.summaryPane], ['chapters', this.chaptersTab, this.chaptersPane], ['transcript', this.transcriptTab, this.transcriptPane]] as const) {
      node.toggleAttribute('aria-current', this.tab === tab);
      pane.hidden = this.tab !== tab;
    }
    const isNew = !this.isEditingRule && this.fill('summary', this.summaryPane, summary, () => viewSummary(session, this.actionsFor(session)));
    if (isNew && summary.kind === 'summary' && !summary.asking) this.askForRatingSoon();
    const { chapters, transcript } = session;
    if (this.fill('chapters', this.chaptersPane, chapters, () => viewChapters(session))) {
      this.follow('chapters', chapters.kind === 'list' ? chapters.chapters : []);
    }
    if (this.fill('transcript', this.transcriptPane, transcript, () => viewTranscript(session, () => void this.copyTranscript(session)))) {
      this.follow('transcript', transcript.kind === 'list' ? transcript.lines : []);
    }
    this.renderVideo(session);
    this.renderSource(session);
    this.onTime();
    if (this.sticksToEnd) this.summaryPane.scrollTop = this.summaryPane.scrollHeight;
    if (summary.kind !== 'working') this.sticksToEnd = false;
    this.renderJump();
  }

  private follow(tab: 'chapters' | 'transcript', parts: { start: number }[]): void {
    const pane = tab === 'chapters' ? this.chaptersPane : this.transcriptPane;
    const rows = [...pane.querySelectorAll<HTMLElement>('.ebutia-chapter, .ebutia-line')];
    this.followers[tab].track(rows, parts.map(part => part.start));
  }

  private renderVideo({ summary, video, videoId }: Session): void {
    const [title, channel] = summary.kind === 'summary' ? [summary.entry.videoTitle, summary.entry.channelName] : [video?.title, video?.channel.name];
    const lines = [el('b', '', title), el('span', '', channel)];
    for (const line of lines) line.dir = 'auto';
    this.videoTitle.hidden = !title || isOpenVideo(videoId);
    this.videoTitle.replaceChildren(...lines);
  }

  private fill(tab: Tab, pane: HTMLElement, state: unknown, view: () => HTMLElement[]): boolean {
    if (this.shown[tab] === state) return false;
    this.shown[tab] = state;
    const content = view();
    pane.replaceChildren(...content);
    const isWaiting = pane.querySelector('.ebutia-skeleton') && pane.querySelector('.ebutia-question');
    if (isWaiting) pane.scrollTop = pane.scrollHeight;
    return true;
  }

  private actionsFor(session: Session): PanelActions {
    return {
      hasRule: () => this.hasRule(session),
      copy: text => void this.copy(Promise.resolve(text)),
      videoActions: () => this.videoActions(session),
    };
  }

  private renderSource({ chapters }: Session): void {
    const isOurs = this.tab === 'chapters' && chapters.kind === 'list' && chapters.madeByEbutia;
    this.source.replaceChildren(isOurs ? t('chaptersMade') : '');
  }

  private async editRule(session: Session): Promise<void> {
    this.showTab('summary');
    const { channel } = await loadVideo(session.videoId);
    if (this.session !== session) return;
    if (!channel.name) return this.notify(t('problem_connection'));
    this.isEditingRule = true;
    this.shown.summary = undefined;
    const { rules } = settings();
    this.summaryPane.replaceChildren(ruleForm(channel, outcome => {
      this.isEditingRule = false;
      this.render();
      if (outcome) this.notify(t(outcome), outcome === 'ruleDeleted' ? () => void saveSettings({ rules }) : undefined);
    }));
  }

  refreshOptions(): void {
    if (!this.summaryPane.querySelector('.ebutia-tiles')) return;
    this.shown.summary = undefined;
    this.render();
  }

  private hasRule({ video }: Session): boolean {
    return !!video && !!activeRule(settings().rules, video.channel);
  }

  private videoActions(session: Session): HTMLElement[] {
    const item = (name: Parameters<typeof icon>[0], label: string, run: () => void | Promise<void>) => {
      const node = button('ebutia-menu-item', icon(name), () => {
        this.menu.hidden = true;
        node.disabled = true;
        void Promise.resolve(run()).finally(() => { node.disabled = false; });
      });
      node.append(label);
      return node;
    };
    const isWatched = isMarkedWatched(session.videoId);
    const watched = item(isWatched ? 'check' : 'watched', t(isWatched ? 'markedWatched' : 'markWatched'), async () => {
      const outcome = await markWatched(session.videoId).catch(() => 'somethingFailed');
      this.notify(t(outcome));
    });
    watched.classList.toggle('is-done', isWatched);
    const hasRule = this.hasRule(session);
    const rule = item('rule', t(hasRule ? 'ruleOn' : 'ruleForChannel'), () => this.editRule(session));
    rule.classList.toggle('is-done', hasRule);
    return [
      rule,
      item('transcript', t('copyTranscript'), () => this.copyTranscript(session)),
      watched,
    ];
  }

  private toggleMenu(): void {
    this.menu.hidden = !this.menu.hidden;
    if (this.menu.hidden || !this.session) return;
    this.menu.replaceChildren(...this.videoActions(this.session));
    document.addEventListener('click', this.closeMenu, true);
  }

  private readonly closeMenu = (event: Event) => {
    if ([this.menu, this.more].some(node => node.contains(event.target as Node))) return;
    this.menu.hidden = true;
    document.removeEventListener('click', this.closeMenu, true);
  };

  private copyTranscript(session: Session): Promise<void> {
    return this.copy(loadVideo(session.videoId).then(video => loadTranscript(video, session.captionsUrl)));
  }

  private async copy(text: Promise<string>): Promise<void> {
    const ready = await text.catch(() => '');
    if (!ready) return this.notify(t('noTranscript'));
    await navigator.clipboard.writeText(ready).then(() => this.notify(t('copied')), () => this.notify(t('somethingFailed')));
  }

  private notify(text: string, undo?: () => void): void {
    const hide = () => { this.notice.hidden = true; };
    clearTimeout(this.noticeTimer);
    this.notice.replaceChildren(text);
    if (undo) this.notice.append(button('ebutia-link', t('undo'), () => { undo(); hide(); }));
    this.notice.hidden = false;
    this.noticeTimer = setTimeout(hide, undo ? UNDO_MS : NOTICE_MS);
  }

  jobChanged(id: string, state: JobState, draft?: string): void {
    this.session?.jobChanged(id, state, draft);
  }
}
