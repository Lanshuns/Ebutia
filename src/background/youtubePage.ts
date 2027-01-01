import type { PageChapters, YouTubeConfig } from '../lib/messages';
import type { SidePanel } from '../types';

async function runInPage<Args extends unknown[], Result>(tabId: number, func: (...args: Args) => Result, args: Args): Promise<Result | null> {
  const [injection] = await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func, args });
  return (injection?.result as Result | undefined) ?? null;
}

export function readYouTubeConfig(tabId: number, videoId: string): Promise<YouTubeConfig | null> {
  return runInPage(tabId, (expected: string) => {
    type Json = Record<string, unknown>;
    type Page = Element & { data?: { currentVideoEndpoint?: { watchEndpoint?: { videoId?: string } } } };
    const ytcfg = (window as unknown as { ytcfg?: { get: (key: string) => string | undefined } }).ytcfg;
    if (!ytcfg) return null;

    const findAll = (value: unknown, key: string, found: Json[] = []): Json[] => {
      if (!value || typeof value !== 'object') return found;
      const node = value as Json;
      if (node[key]) found.push(node[key] as Json);
      for (const child of Object.values(node)) findAll(child, key, found);
      return found;
    };
    const page = (document.querySelector('ytd-watch-flexy') as Page | null)?.data;
    const askPanel = page?.currentVideoEndpoint?.watchEndpoint?.videoId === expected ? findAll(page, 'engagementPanelSectionListRenderer') : [];
    const query = findAll(askPanel, 'sendUserQueryCommand')[0] as { innertubeCommand?: { continuationCommand?: { token?: string } } } | undefined;
    const suggestions = findAll(askPanel, 'suggestedPromptViewModel').map(prompt => (prompt.text as { content?: string } | undefined)?.content ?? '');

    return {
      clientVersion: ytcfg.get('INNERTUBE_CLIENT_VERSION') ?? '',
      visitorData: ytcfg.get('VISITOR_DATA') ?? '',
      sessionIndex: String(ytcfg.get('SESSION_INDEX') ?? '0'),
      sapisid: document.cookie.match(/(?:^|; )SAPISID=([^;]+)/)?.[1] ?? '',
      askToken: query?.innertubeCommand?.continuationCommand?.token ?? '',
      suggestions: [...new Set(suggestions)].filter(Boolean),
    };
  }, [videoId]);
}

export function readPageChapters(tabId: number, videoId: string): Promise<PageChapters | null> {
  return runInPage(tabId, (expected: string) => {
    interface Text { simpleText?: string; runs?: { text?: string }[] }
    interface Images { thumbnails?: { url?: string }[] }
    interface Marker { value?: { chapters?: { chapterRenderer?: { title?: Text; timeRangeStartMillis?: number; thumbnail?: Images } }[] } }
    interface ListItem { macroMarkersListItemRenderer?: { title?: Text; thumbnail?: Images; onTap?: { watchEndpoint?: { startTimeSeconds?: number } } } }
    interface Panel { engagementPanelSectionListRenderer?: { targetId?: string; content?: { macroMarkersListRenderer?: { contents?: ListItem[] } } } }
    interface PlayerBar { playerBar?: { multiMarkersPlayerBarRenderer?: { markersMap?: Marker[] } } }
    type Player = Element & { getPlayerResponse?: () => { videoDetails?: { videoId?: string; shortDescription?: string } } | null };
    type Page = Element & { data?: {
      currentVideoEndpoint?: { watchEndpoint?: { videoId?: string } };
      engagementPanels?: Panel[];
      playerOverlays?: { playerOverlayRenderer?: { decoratedPlayerBarRenderer?: { decoratedPlayerBarRenderer?: PlayerBar } } };
    } };
    const page = (document.querySelector('ytd-watch-flexy') as Page | null)?.data;
    if (page?.currentVideoEndpoint?.watchEndpoint?.videoId !== expected) return null;

    const read = (text?: Text) => text?.simpleText ?? text?.runs?.map(run => run.text ?? '').join('') ?? '';
    const image = (images?: Images) => images?.thumbnails?.at(-1)?.url;
    const markers = page.playerOverlays?.playerOverlayRenderer?.decoratedPlayerBarRenderer?.decoratedPlayerBarRenderer
      ?.playerBar?.multiMarkersPlayerBarRenderer?.markersMap;
    const onBar = (markers?.find(marker => marker.value?.chapters?.length)?.value?.chapters ?? []).map(({ chapterRenderer }) => ({
      start: Math.floor((chapterRenderer?.timeRangeStartMillis ?? 0) / 1000),
      title: read(chapterRenderer?.title),
      image: image(chapterRenderer?.thumbnail),
    }));
    const inList = (page.engagementPanels ?? [])
      .map(panel => panel.engagementPanelSectionListRenderer)
      .filter(panel => panel?.targetId?.includes('chapters'))
      .flatMap(panel => panel?.content?.macroMarkersListRenderer?.contents ?? [])
      .flatMap(({ macroMarkersListItemRenderer: item }) => item?.onTap?.watchEndpoint ? [{
        start: item.onTap.watchEndpoint.startTimeSeconds ?? 0,
        title: read(item.title),
        image: image(item.thumbnail),
      }] : []);

    const details = (document.querySelector('#movie_player') as Player | null)?.getPlayerResponse?.()?.videoDetails;
    return {
      description: details?.videoId === expected ? details.shortDescription ?? '' : '',
      chapters: onBar.length ? onBar : inList,
    };
  }, [videoId]);
}

export function readCategory(tabId: number, videoId: string): Promise<string | null> {
  return runInPage(tabId, (expected: string) => {
    type Player = Element & { getPlayerResponse?: () => {
      videoDetails?: { videoId?: string };
      microformat?: { playerMicroformatRenderer?: { category?: string } };
    } | null };
    const response = (document.querySelector('#movie_player') as Player | null)?.getPlayerResponse?.();
    if (response?.videoDetails?.videoId !== expected) return null;
    return response.microformat?.playerMicroformatRenderer?.category ?? '';
  }, [videoId]);
}

const PANEL_IDS: Partial<Record<SidePanel, string>> = {
  comments: 'engagement-panel-comments-section',
  description: 'engagement-panel-structured-description',
};

export async function openSidePanel(tabId: number, videoId: string, panel: SidePanel, replaceOpen: boolean): Promise<boolean> {
  const panelId = PANEL_IDS[panel];
  if (!panelId) return true;
  return await runInPage(tabId, (expected: string, targetId: string, replaceOpen: boolean) => {
    interface Command { scrollToEngagementPanelCommand?: { targetId?: string } }
    interface RailButton { toggleButtonViewModel?: { defaultButtonViewModel?: { buttonViewModel?: {
      title?: string;
      onTap?: { innertubeCommand?: { commandExecutorCommand?: { commands?: Command[] } } };
    } } } }
    type Page = Element & { data?: {
      currentVideoEndpoint?: { watchEndpoint?: { videoId?: string } };
      contents?: { twoColumnWatchNextResults?: {
        fixedSideMenu?: { sideRailViewModel?: { buttons?: RailButton[] } };
        conversationBar?: { liveChatRenderer?: { initialDisplayState?: string } };
      } };
    } };
    const page = document.querySelector('ytd-watch-flexy') as Page | null;
    if (page?.data?.currentVideoEndpoint?.watchEndpoint?.videoId !== expected) return false;
    const columns = page.data.contents?.twoColumnWatchNextResults;
    const showsLiveChat = columns?.conversationBar?.liveChatRenderer?.initialDisplayState === 'LIVE_CHAT_DISPLAY_STATE_EXPANDED';
    if (showsLiveChat || (!replaceOpen && page.hasAttribute('fixed-panel-expanded'))) return true;

    const title = columns?.fixedSideMenu?.sideRailViewModel?.buttons
      ?.map(button => button.toggleButtonViewModel?.defaultButtonViewModel?.buttonViewModel)
      .find(button => button?.onTap?.innertubeCommand?.commandExecutorCommand?.commands
        ?.some(command => command.scrollToEngagementPanelCommand?.targetId === targetId))?.title;
    if (!title) return true;
    const tab = [...page.querySelectorAll<HTMLElement>('yt-side-rail-view-model [role="tab"]')]
      .find(button => button.parentElement?.textContent?.trim() === title);
    if (!tab?.offsetWidth) return false;
    if (tab.getAttribute('aria-selected') !== 'true') tab.click();
    return true;
  }, [videoId, panelId, replaceOpen]) ?? false;
}
