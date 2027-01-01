import config from '../../config.json';
import { captionLanguages, originalTrack, type CaptionLanguage, type CaptionList } from '../lib/captionTracks';
import { captionsToText, parseCaptions, type Caption } from '../lib/captions';
import { recordDebugEvent } from '../lib/debug';
import { getCurrentLocale, t } from '../lib/i18n';
import type { Channel } from '../types';
import { patientFetch } from '../lib/patientFetch';
import { getVideoId, watchUrl } from '../lib/video';
import { waitForElement } from './dom';
import { innertube } from './innertube';
import { readTranscriptPanel } from './transcriptPanel';

const CACHE_LIMIT = 20;
const TITLE_WAIT_MS = 1500;

interface PlayerResponse {
  videoDetails?: { videoId?: string; title?: string; author?: string; channelId?: string; lengthSeconds?: string; shortDescription?: string; isLive?: boolean };
  storyboards?: { playerStoryboardSpecRenderer?: { spec?: string } };
  captions?: { playerCaptionsTracklistRenderer?: CaptionList };
}

export interface Video {
  id: string;
  title: string;
  channel: Channel;
  description: string;
  seconds: number;
  captionsUrl?: string;
  captionLanguages: CaptionLanguage[];
  storyboard?: string;
  isUnreachable: boolean;
  isLive: boolean;
}

const CARD = 'ytd-video-renderer, ytd-rich-item-renderer, ytd-compact-video-renderer, yt-lockup-view-model, ytd-playlist-panel-video-renderer';
const CARD_TITLE = '#video-title, .yt-lockup-metadata-view-model__title, h3';

export function isOpenVideo(videoId: string): boolean {
  return getVideoId(location.href) === videoId;
}

async function openVideoTitle(videoId: string): Promise<string> {
  const details = await waitForElement(`ytd-watch-metadata[video-id="${CSS.escape(videoId)}"]`, TITLE_WAIT_MS);
  return details?.querySelector(config.youtube.title)?.textContent?.trim() ?? '';
}

async function titleOnPage(videoId: string): Promise<string> {
  if (isOpenVideo(videoId)) return openVideoTitle(videoId);
  const card = document.querySelector(`a[href*="${videoId}"]`)?.closest(CARD);
  return card?.querySelector(CARD_TITLE)?.textContent?.trim() ?? '';
}

const videos = new Map<string, Promise<Video>>();
const captions = new Map<string, Promise<Caption[]>>();

function remember<Value>(cache: Map<string, Promise<Value>>, id: string, load: () => Promise<Value>): Promise<Value> {
  const known = cache.get(id);
  if (known) return known;
  if (cache.size >= CACHE_LIMIT) cache.clear();
  const loading = load();
  cache.set(id, loading);
  loading.catch(() => cache.delete(id));
  return loading;
}

async function requestVideo(id: string): Promise<Video> {
  const [player, pageTitle] = await Promise.all([
    innertube<PlayerResponse>('player', 'ANDROID', { videoId: id }).catch(() => null),
    titleOnPage(id),
  ]);
  const details = player?.videoDetails?.videoId === id ? player.videoDetails : undefined;
  if (!details) {
    videos.delete(id);
    recordDebugEvent('metadata_unavailable', id);
  }
  const captionList = (details && player?.captions?.playerCaptionsTracklistRenderer) ?? {};
  return {
    id,
    title: pageTitle || details?.title || '',
    channel: { id: details?.channelId, name: details?.author ?? '' },
    description: details?.shortDescription ?? '',
    seconds: Number(details?.lengthSeconds ?? 0),
    captionsUrl: originalTrack(captionList)?.baseUrl,
    captionLanguages: captionLanguages(captionList, getCurrentLocale(), t('automatic')),
    isUnreachable: !details,
    isLive: !!details?.isLive,
    storyboard: details && player?.storyboards?.playerStoryboardSpecRenderer?.spec,
  };
}

export function loadVideo(id: string): Promise<Video> {
  return remember(videos, id, () => requestVideo(id));
}

export async function channelHandle(videoId: string): Promise<string | undefined> {
  const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl(videoId))}`);
  const { author_url: url } = await response.json() as { author_url?: string };
  return url?.match(/@([^/?]+)/)?.[1].toLowerCase();
}

async function requestCaptions(video: Video, captionsUrl?: string): Promise<Caption[]> {
  if (captionsUrl) {
    const url = new URL(captionsUrl);
    url.searchParams.set('fmt', 'srv1');
    const response = await patientFetch(url, { credentials: 'omit' });
    const parsed = response.ok ? parseCaptions(await response.text()) : [];
    if (parsed.length) return parsed;
    recordDebugEvent('transcript_failed', video.id, `captions_http_${response.status}`);
  }
  return captionsUrl === video.captionsUrl && isOpenVideo(video.id) ? readTranscriptPanel() : [];
}

export function loadCaptions(video: Video, url = video.captionsUrl): Promise<Caption[]> {
  const key = url ?? video.id;
  const loading = remember(captions, key, () => requestCaptions(video, url));
  void loading.then(found => { if (!found.length) captions.delete(key); }, () => undefined);
  return loading;
}

export async function loadTranscript(video: Video, url?: string): Promise<string> {
  return captionsToText(await loadCaptions(video, url));
}
