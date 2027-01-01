const LIFE_MS = 5 * 60_000;
const EMPTY_PAGE_MS = 10_000;

interface OpenFrame {
  frame: HTMLIFrameElement;
  timer: ReturnType<typeof setTimeout>;
}

const frames = new Map<string, OpenFrame>();

export interface HiddenFrame {
  id: string;
  url: string;
}

const closeInTime = (id: string) => setTimeout(() => closeFrame(id), LIFE_MS);

export function openFrame({ id, url }: HiddenFrame, onLoad: (id: string) => void): void {
  const frame = document.createElement('iframe');
  frame.width = '900';
  frame.height = '700';
  frame.src = url;
  frame.addEventListener('load', () => onLoad(id));
  frames.set(id, { frame, timer: closeInTime(id) });
  document.body.append(frame);
}

export function keepFrame(id: string): boolean {
  const open = frames.get(id);
  if (!open) return false;
  clearTimeout(open.timer);
  open.timer = closeInTime(id);
  return true;
}

function closeEmptyPage(): void {
  if (!frames.size) window.close();
}

export function closeFrame(id: string): void {
  const open = frames.get(id);
  clearTimeout(open?.timer);
  open?.frame.remove();
  frames.delete(id);
  if (location.pathname.endsWith('/hidden/index.html')) setTimeout(closeEmptyPage, EMPTY_PAGE_MS);
}
