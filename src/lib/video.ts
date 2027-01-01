export function getVideoId(url: string): string | null {
  const { hostname, pathname, searchParams } = new URL(url, 'https://www.youtube.com');
  if (hostname === 'youtu.be') return pathname.slice(1) || null;
  return hostname.endsWith('youtube.com') && pathname === '/watch' ? searchParams.get('v') : null;
}

export function watchUrl(videoId: string, seconds?: number): string {
  return `https://www.youtube.com/watch?v=${videoId}${seconds === undefined ? '' : `&t=${Math.floor(seconds)}s`}`;
}
