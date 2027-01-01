import { initLocale, onLocaleChange } from '../lib/i18n';
import { extensionIsAlive, listen } from '../lib/messages';
import { takeOpenNext } from '../lib/openNext';
import { answerLanguage, withLanguage } from '../lib/prompts';
import { askYouTube } from '../lib/youtubeAsk';
import type { SidePanel } from '../types';
import { settings, startSettings } from './currentSettings';
import { onVideoChange } from './navigation';
import { Panel } from './panel';
import { addPlayerButton, clearChapterMarks, removePlayerButton } from './player';
import { RailButton } from './rail';
import { showRefreshNote } from './refreshNote';
import { Session } from './session';
import { hasFreeColumn, isMusic, openSidePanel } from './sidePanel';
import { startThumbnailButton } from './thumbnails';
import { isOpenVideo } from './videoData';
import { startWatched } from './watched';
import { onYouTubeMenu } from './youtubeMenus';

const SETTLE_MS = 1500;

const LEFTOVERS = ['panel', 'rail-button', 'player-button', 'thumbnail-button', 'chapter-marks', 'refresh'].map(name => `.ebutia-${name}`).join();

function removeLeftovers(): void {
  document.querySelectorAll(LEFTOVERS).forEach(node => node.remove());
}

function untilVisible(): Promise<void> {
  if (!document.hidden) return Promise.resolve();
  return new Promise(resolve => document.addEventListener('visibilitychange', () => resolve(), { once: true }));
}

async function start(): Promise<void> {
  removeLeftovers();
  await initLocale();
  let videoId: string | null = null;
  let panel = new Panel();

  const whenAlive = (run: () => void) => extensionIsAlive() ? run() : showRefreshNote();
  const summarize = (id: string) => whenAlive(() => void panel.open(id).summarizeOnce());
  const onVideo = (run: (id: string) => void) => () => { if (videoId) run(videoId); };
  const toggle = (id: string) => whenAlive(() => {
    if (panel.isOpen && panel.videoId === id) panel.leave();
    else void panel.open(id).open();
  });

  const isCovering = () => panel.isOpen && !panel.isMoved;
  const rail = new RailButton({
    open: onVideo(toggle),
    isCovering,
    leave: () => panel.close(),
  });

  const showChapters = async (session: Session) => {
    const isPageRead = await session.loadChapters();
    if (isPageRead && session.chapters.kind === 'none' && settings().summarizeWith === 'youtube' && !session.chapters.problem && !document.hidden) await session.startChapters(() => session.makeChapters());
  };

  const opensByItself = async (id: string) => await hasFreeColumn(id) && !(settings().skipMusic && await isMusic(id));

  const openBeside = async (id: string, tab: 'summary' | 'chapters', isAsked: boolean) => {
    const isFree = isAsked || await opensByItself(id);
    if (!isFree || !isOpenVideo(id) || panel.isOpen) return;
    void panel.open(id, tab, isAsked).open();
    void panel.showNote('defaultNote');
  };

  const startSidePanel = (id: string, choice: SidePanel, replaceOpen = false) => {
    if (choice === 'comments' || choice === 'description') void openSidePanel(id, choice, replaceOpen);
    else if (choice !== 'videos') void openBeside(id, choice === 'chapters' ? 'chapters' : 'summary', replaceOpen);
  };

  const summarizeByItself = async (id: string) => {
    await untilVisible();
    if (!await opensByItself(id) || videoId !== id || panel.isOpen) return;
    whenAlive(() => void panel.open(id, 'summary', false).summarizeAfter(settings().startAfter));
    void panel.showNote('defaultNote');
  };

  let hasShownRefresh = false;
  const showVideo = async (id: string) => {
    if (!settings().enabled) return;
    if (!extensionIsAlive()) {
      if (!hasShownRefresh) showRefreshNote();
      hasShownRefresh = true;
      return;
    }
    rail.show();
    void addPlayerButton(onVideo(summarize));
    if (await takeOpenNext('summary')) summarize(id);
    else if (settings().autoSummarize) void summarizeByItself(id);
    else startSidePanel(id, settings().sidePanel);
    await new Promise(resolve => setTimeout(resolve, SETTLE_MS));
    const showsOther = panel.isOpen && panel.videoId !== id;
    if (videoId === id && !showsOther) void showChapters(panel.sessionFor(id));
  };

  const leaveVideo = () => {
    panel.close();
    rail.hide();
    clearChapterMarks();
  };

  const startOver = () => {
    leaveVideo();
    removePlayerButton();
    if (videoId) void showVideo(videoId);
  };

  onLocaleChange(() => void initLocale().then(() => {
    panel.close();
    panel = new Panel();
    startOver();
  }));

  await startSettings((before, now) => {
    if (before.enabled !== now.enabled) startOver();
    if (before.playerButton !== now.playerButton) {
      removePlayerButton();
      if (videoId) void addPlayerButton(onVideo(summarize));
    }
    if (before.rules !== now.rules) panel.refreshOptions();
    if (videoId && before.railButton !== now.railButton) rail.show();
    if (videoId && now.enabled && before.sidePanel !== now.sidePanel) {
      panel.close();
      startSidePanel(videoId, now.sidePanel, true);
    }
  });

  await startWatched(() => panel.refreshOptions());

  listen({
    summarize: async id => summarize(id),
    offersSummary: async () => settings().playerButton || panel.isOpen,
    ask: async ({ videoId: id, question, language }) => (await askYouTube(id, withLanguage(question, answerLanguage(language)), 'followUp')).text,
    continueIn: async ({ chatbot, entry }) => new Session(entry.videoId, () => undefined).continueIn(chatbot, entry),
    videoText: async id => new Session(id, () => undefined).videoText('gemini'),
    jobChanged: async ({ id, state, draft }) => panel.jobChanged(id, state, draft),
  });
  onYouTubeMenu({
    open: menu => {
      if (!videoId || !extensionIsAlive()) return false;
      void panel.open(videoId, menu).open();
      void panel.showNote('menusNote');
      return true;
    },
    makeRoom: () => { if (isCovering()) panel.close(); },
  });
  startThumbnailButton(summarize);
  onVideoChange(id => {
    videoId = id;
    leaveVideo();
    if (id) void showVideo(id);
  });
}

void start();
