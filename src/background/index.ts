import { initLocale, onLocaleChange, t } from '../lib/i18n';
import { listen, sendToTab } from '../lib/messages';
import { openNext } from '../lib/openNext';
import { loadSettings, onSettingsChange } from '../lib/settings';
import { recordStat } from '../lib/stats';
import { HOMEPAGE_URL } from '../lib/stores';
import { getVideoId, watchUrl } from '../lib/video';
import { markWatched } from '../lib/watched';
import { announceUpdate } from '../lib/whatsNew';
import { changeHistory } from './history';
import { chatEnded, dropJob, endJob, frameLoaded, openJob, reportJob, startJob, takeJob } from './jobs';
import { leaveChat } from './openChat';
import { cleanOldData } from './cleanup';
import './turns';
import { openSidePanel, readCategory, readPageChapters, readYouTubeConfig } from './youtubePage';

const SUMMARIZE_LINK = 'ebutia-summarize';
const TAB_READY_TRIES = 60;
const TAB_READY_WAIT_MS = 500;

function tabOf(sender: chrome.runtime.MessageSender): number {
  if (sender.tab?.id === undefined) throw new Error('Not a tab');
  return sender.tab.id;
}

const isUnreachable = (error: unknown) => String(error).includes('Receiving end does not exist');

async function inOpenTab<Answer>(run: (tabId: number) => Promise<Answer>): Promise<{ answer: Answer } | undefined> {
  for (const tab of await chrome.tabs.query({ url: 'https://www.youtube.com/*' })) {
    try {
      return { answer: await run(tab.id!) };
    } catch (error) {
      if (!isUnreachable(error)) throw error;
    }
  }
}

async function inNewTab<Answer>(run: (tabId: number) => Promise<Answer>): Promise<Answer> {
  const tab = await chrome.tabs.create({ url: 'https://www.youtube.com/', active: false });
  try {
    for (let tries = TAB_READY_TRIES; tries > 0; tries--) {
      await new Promise(resolve => setTimeout(resolve, TAB_READY_WAIT_MS));
      try {
        return await run(tab.id!);
      } catch (error) {
        if (!isUnreachable(error)) throw error;
      }
    }
    throw new Error('YouTube did not load');
  } finally {
    await chrome.tabs.remove(tab.id!);
  }
}

async function onYouTube<Answer>(run: (tabId: number) => Promise<Answer>): Promise<Answer> {
  const done = await inOpenTab(run);
  return done ? done.answer : inNewTab(run);
}

listen({
  changeHistory,
  startJob,
  openJob,
  dropJob,
  takeJob,
  reportJob,
  frameLoaded,
  endJob,
  chatEnded,
  leaveChat: (_nothing, sender) => leaveChat(sender.tab?.id),
  stayAwake: async () => undefined,
  askFromPopup: async ({ entryId, videoId, question, context, language }) => {
    const answer = await onYouTube(tabId => sendToTab(tabId, 'ask', { videoId, question: `${context}\n\n${question}`, language }));
    await changeHistory({ kind: 'followUp', id: entryId, question, answer });
    await recordStat('questions');
  },
  videoText: videoId => onYouTube(tabId => sendToTab(tabId, 'videoText', videoId)),
  continueFromPopup: chat => onYouTube(tabId => sendToTab(tabId, 'continueIn', chat)),
  watchedFromPopup: videoId => markWatched(videoId),
  youtubeConfig: (videoId, sender) => readYouTubeConfig(tabOf(sender), videoId),
  pageChapters: (videoId, sender) => readPageChapters(tabOf(sender), videoId),
  videoCategory: (videoId, sender) => readCategory(tabOf(sender), videoId),
  openSettings: async (setting, sender) => {
    await openNext(setting);
    await chrome.action.openPopup({ windowId: sender.tab?.windowId }).catch(() => chrome.tabs.create({ url: chrome.runtime.getURL('src/popup/index.html') }));
  },
  openSidePanel: ({ videoId, panel, replaceOpen }, sender) => openSidePanel(tabOf(sender), videoId, panel, replaceOpen),
});

async function summarizeIn(tab: chrome.tabs.Tab | undefined, url: string | undefined): Promise<void> {
  const videoId = url && getVideoId(url);
  if (tab?.id === undefined || !videoId) return;
  try {
    await sendToTab(tab.id, 'summarize', videoId);
  } catch {
    await openNext('summary');
    await chrome.tabs.update(tab.id, { url: watchUrl(videoId) });
  }
}

async function welcome(): Promise<void> {
  await chrome.tabs.create({ url: `${HOMEPAGE_URL}/welcome` });
}

async function showBadge(): Promise<void> {
  const { enabled } = await loadSettings();
  await chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
  await chrome.action.setBadgeBackgroundColor({ color: '#6b7280' });
}

async function buildMenu(): Promise<void> {
  await initLocale();
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: SUMMARIZE_LINK,
    title: t('summarizeWithEbutia'),
    contexts: ['link'],
    documentUrlPatterns: ['https://www.youtube.com/*'],
    targetUrlPatterns: ['*://*.youtube.com/watch?v=*', '*://youtu.be/*'],
  });
}

chrome.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
  void buildMenu();
  void showBadge();
  void cleanOldData();
  void changeHistory({ kind: 'mergeDuplicates' });
  void chrome.runtime.setUninstallURL(`${HOMEPAGE_URL}/uninstall`);
  if (reason === 'install') void welcome();
  if (reason === 'update') void announceUpdate(previousVersion);
});
chrome.runtime.onStartup.addListener(() => void showBadge());
chrome.contextMenus.onClicked.addListener((info, tab) => void summarizeIn(tab, info.linkUrl));
onSettingsChange(() => void showBadge());
onLocaleChange(() => void buildMenu());
