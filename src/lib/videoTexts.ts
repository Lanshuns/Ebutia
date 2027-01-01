import type { VideoText } from './prompts';

const KEY = 'ebutiaVideoTexts';
const LIMIT = 20;

interface SavedText {
  videoId: string;
  text: VideoText;
}

async function loadAll(): Promise<SavedText[]> {
  return (await chrome.storage.local.get(KEY))[KEY] as SavedText[] | undefined ?? [];
}

export async function savedVideoText(videoId: string): Promise<VideoText | undefined> {
  return (await loadAll()).find(saved => saved.videoId === videoId)?.text;
}

export async function saveVideoText(videoId: string, text: VideoText): Promise<void> {
  const others = (await loadAll()).filter(saved => saved.videoId !== videoId);
  await chrome.storage.local.set({ [KEY]: [{ videoId, text }, ...others].slice(0, LIMIT) });
}

export async function forgetVideoText(videoId: string): Promise<void> {
  await chrome.storage.local.set({ [KEY]: (await loadAll()).filter(saved => saved.videoId !== videoId) });
}

export function forgetVideoTexts(): Promise<void> {
  return chrome.storage.local.remove(KEY);
}
