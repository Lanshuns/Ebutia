import { saveChapters, savedChapters } from '../lib/chapters';
import { coversVideo, parseChapters } from '../lib/chapterText';
import { send } from '../lib/messages';
import { chaptersRequest } from '../lib/prompts';
import { askYouTube } from '../lib/youtubeAsk';
import type { Chapter } from '../types';
import { isOpenVideo, loadVideo, type Video } from './videoData';

const PAGE_TRIES = 20;
const PAGE_WAIT_MS = 1000;

interface FoundChapters {
  chapters: Chapter[];
  madeByEbutia: boolean;
  isPageRead: boolean;
}

async function chaptersOnPage(videoId: string) {
  for (let tries = PAGE_TRIES; tries > 0 && isOpenVideo(videoId); tries--) {
    const page = await send('pageChapters', videoId).catch(() => null);
    if (page) return page;
    await new Promise(resolve => setTimeout(resolve, PAGE_WAIT_MS));
  }
  return null;
}

export async function findChapters(videoId: string): Promise<FoundChapters> {
  const page = await chaptersOnPage(videoId);
  const isPageRead = !!page;
  if (page?.chapters.length) return { chapters: page.chapters, madeByEbutia: false, isPageRead };
  const described = parseChapters(page?.description || (await loadVideo(videoId)).description);
  if (described.length) return { chapters: described, madeByEbutia: false, isPageRead };
  return { chapters: await savedChapters(videoId), madeByEbutia: true, isPageRead };
}

export async function makeChapters(video: Video, language: string): Promise<Chapter[]> {
  const { text } = await askYouTube(video.id, chaptersRequest(language), 'aside');
  const chapters = parseChapters(text);
  if (!coversVideo(chapters, video.seconds)) return [];
  await saveChapters(video.id, chapters);
  return chapters;
}
