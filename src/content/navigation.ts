import { getVideoId } from '../lib/video';

export function onVideoChange(run: (videoId: string | null) => void): void {
  let current: string | null | undefined;
  const check = () => {
    const videoId = getVideoId(location.href);
    if (videoId === current) return;
    current = videoId;
    run(videoId);
  };
  window.addEventListener('yt-navigate-finish', check);
  window.addEventListener('yt-page-data-updated', check);
  window.addEventListener('popstate', check);
  check();
}
