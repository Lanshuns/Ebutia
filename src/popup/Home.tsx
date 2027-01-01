import { useEffect, useMemo, useState } from 'react';
import { entryTitle, loadHistory, onHistoryChange } from '../lib/history';
import { getCurrentLocale, t } from '../lib/i18n';
import { sendToTab } from '../lib/messages';
import { openNext } from '../lib/openNext';
import { hasHostPermissions, requestHostPermissions } from '../lib/permissions';
import { shouldAskForRating, stopAskingForRating } from '../lib/rating';
import { matchInText, searchHistory } from '../lib/search';
import { lastDays, loadStats, total, type DayTotal } from '../lib/stats';
import { reviewUrl } from '../lib/stores';
import { formatRelativeTime } from '../lib/time';
import { getVideoId } from '../lib/video';
import { dismissNews, hasNews } from '../lib/whatsNew';
import type { HistoryEntry, Settings } from '../types';
import { Icon, IconButton } from './ui';

const PAGE_SIZE = 30;
const CHART_DAYS = 30;

interface OpenVideo {
  tabId: number;
  videoId: string;
  title: string;
}

async function findOpenVideo(): Promise<OpenVideo | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const videoId = tab?.url ? getVideoId(tab.url) : null;
  if (tab?.id === undefined || !videoId || await sendToTab(tab.id, 'offersSummary', null).catch(() => false)) return null;
  return { tabId: tab.id, videoId, title: (tab.title ?? '').replace(/^\(\d+\) | - YouTube$/g, '') };
}

const thumbnailUrl = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

function savedTime(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? t('minutes', String(minutes)) : t('hoursMinutes', String(Math.floor(minutes / 60)), String(minutes % 60));
}

function OpenVideoRow() {
  const [video, setVideo] = useState<OpenVideo | null>(null);
  useEffect(() => { void findOpenVideo().then(setVideo); }, []);
  if (!video) return null;

  const reloadAndSummarize = async () => {
    await openNext('summary');
    await chrome.tabs.reload(video.tabId);
  };
  const summarize = () => void sendToTab(video.tabId, 'summarize', video.videoId).catch(reloadAndSummarize).then(() => window.close());
  return (
    <div className="open-video">
      <b dir="auto">{video.title}</b>
      <button type="button" className="button small" onClick={summarize}>{t('summarize')}</button>
    </div>
  );
}

function PermissionCard() {
  const [isMissing, setIsMissing] = useState(false);
  useEffect(() => { void hasHostPermissions().then(has => setIsMissing(!has)); }, []);
  if (!isMissing) return null;
  return (
    <div className="card">
      <h2>{t('permissionTitle')}</h2>
      <p>{t('permissionText')}</p>
      <button type="button" className="button" onClick={() => void requestHostPermissions().then(granted => setIsMissing(!granted))}>{t('permissionButton')}</button>
    </div>
  );
}

function RatingCard() {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => { void shouldAskForRating().then(setIsShown); }, []);
  if (!isShown) return null;
  const answer = (rate: boolean) => {
    setIsShown(false);
    void stopAskingForRating();
    if (rate) void chrome.tabs.create({ url: reviewUrl });
  };
  return (
    <div className="strip rating">
      <span>{t('ratingText')}</span>
      <button type="button" className="link" onClick={() => answer(true)}>{t('rate')}</button>
      <button type="button" className="link faint" onClick={() => answer(false)}>{t('noThanks')}</button>
    </div>
  );
}

function NewsCard({ onOpen }: { onOpen: () => void }) {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => { void hasNews().then(setIsShown); }, []);
  if (!isShown) return null;
  const answer = (isOpening: boolean) => {
    setIsShown(false);
    void dismissNews();
    if (isOpening) onOpen();
  };
  return (
    <div className="strip">
      <span>{t('ebutiaUpdated', chrome.runtime.getManifest().version)}</span>
      <button type="button" className="link" onClick={() => answer(true)}>{t('whatsNew')}</button>
      <button type="button" className="link faint" onClick={() => answer(false)}>{t('close')}</button>
    </div>
  );
}

function Dashboard() {
  const [stats, setStats] = useState<Awaited<ReturnType<typeof loadStats>>>({});
  useEffect(() => { void loadStats().then(setStats); }, []);
  const seconds = total(stats, 'seconds');
  if (!seconds) return null;

  const days = lastDays(stats, 'seconds', CHART_DAYS);
  const longest = Math.max(...days.map(day => day.value), 1);
  const week = days.slice(-7).reduce((sum, day) => sum + day.value, 0);
  const dayTitle = ({ date, value }: DayTotal) => `${date.toLocaleDateString(getCurrentLocale(), { day: 'numeric', month: 'short' })}: ${savedTime(value)}`;
  return (
    <section className="dashboard">
      <p className="saved"><strong>{savedTime(seconds)}</strong> {t('timeSaved')}</p>
      <div className="days" role="img" aria-label={t('lastDays', String(CHART_DAYS))}>
        {days.map(day => <i key={day.date.getTime()} title={dayTitle(day)}><b style={{ blockSize: `${(day.value / longest) * 100}%` }} /></i>)}
      </div>
      <p className="range"><span>{t('lastDays', String(CHART_DAYS))}</span><span>{t('thisWeek', savedTime(week))}</span></p>
      <ul className="counts">
        {(['summaries', 'questions', 'watched'] as const).map(kind => <li key={kind}><strong>{total(stats, kind)}</strong> {t(`stat_${kind}`)}</li>)}
      </ul>
    </section>
  );
}

interface HomeProps {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
  onOpenSettings: () => void;
  onOpenNews: () => void;
  onOpenChat: (entry: HistoryEntry) => void;
}

export default function Home({ settings, onChange, onOpenSettings, onOpenNews, onOpenChat }: HomeProps) {
  const [entries, setEntries] = useState<HistoryEntry[]>();
  const [query, setQuery] = useState('');
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    const load = () => void loadHistory().then(setEntries);
    load();
    return onHistoryChange(load);
  }, []);

  const hasStarred = !!entries?.some(entry => entry.pinned);
  const isFiltered = onlyStarred && hasStarred;

  const found = useMemo(() => {
    const matches = searchHistory(entries ?? [], query);
    return isFiltered ? matches.filter(entry => entry.pinned) : matches;
  }, [entries, query, isFiltered]);

  return (
    <div className="page">
      <header className="header">
        <img src={chrome.runtime.getURL('public/icons/ebutia.png')} alt="" width={26} height={26} />
        <h1>Ebutia</h1>
        <button type="button" role="switch" aria-checked={settings.enabled} className="icon-button power" title={t(settings.enabled ? 'turnOff' : 'turnOn')}
          aria-label={t(settings.enabled ? 'turnOff' : 'turnOn')} onClick={() => onChange({ enabled: !settings.enabled })}><Icon name="power" /></button>
        <IconButton name="settings" label={t('settings')} onClick={onOpenSettings} />
      </header>
      <main>
        <PermissionCard />
        <NewsCard onOpen={onOpenNews} />
        {settings.enabled ? <OpenVideoRow /> : <div className="card"><h2>{t('isOff')}</h2><button type="button" className="button" onClick={() => onChange({ enabled: true })}>{t('turnOn')}</button></div>}
        <Dashboard />
        {!!entries?.length && (
          <div className="find">
            <label className="search">
              <Icon name="search" />
              <input type="search" dir="auto" placeholder={t('searchSummaries')} value={query} onChange={event => setQuery(event.target.value)} />
            </label>
            {hasStarred && <button type="button" className="star-filter" aria-pressed={isFiltered} title={t('onlyStarred')} aria-label={t('onlyStarred')} onClick={() => setOnlyStarred(!isFiltered)}><Icon name="star" filled={isFiltered} /></button>}
          </div>
        )}
        {entries && !entries.length && <p className="empty">{t('noSummaries')}</p>}
        {!!query && !found.length && <p className="empty">{t('nothingFound')}</p>}
        <div className="entries">
          {found.slice(0, limit).map(entry => {
            const match = matchInText(entry, query);
            return <button type="button" key={entry.id} className="entry" onClick={() => onOpenChat(entry)}>
              <img src={thumbnailUrl(entry.videoId)} alt="" loading="lazy" />
              <div>
                <b dir="auto">{entryTitle(entry)}</b>
                <small>{[entry.channelName, formatRelativeTime(entry.createdAt)].filter(Boolean).join(', ')}</small>
                {match && <small className="match" dir="auto">{match}</small>}
              </div>
              {entry.pinned && <Icon name="star" filled />}
            </button>;
          })}
        </div>
        {found.length > limit && <button type="button" className="link" onClick={() => setLimit(limit + PAGE_SIZE)}>{t('showMore')}</button>}
      </main>
      <RatingCard />
    </div>
  );
}
