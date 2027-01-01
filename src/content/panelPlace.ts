import { el } from './dom';

const PLACE_KEY = 'ebutiaPanelPlace';
const DRAG_STARTS_AT = 4;
const MARGIN = 8;
const MIN_VISIBLE = 80;
const MIN_WIDTH = 300;
const MIN_HEIGHT = 320;

export interface Place {
  left: number;
  top: number;
  width: number;
  height: number;
}

export async function loadPlace(): Promise<Place | undefined> {
  return (await chrome.storage.local.get(PLACE_KEY))[PLACE_KEY] as Place | undefined;
}

export function savePlace(place: Place | undefined): Promise<void> {
  return place ? chrome.storage.local.set({ [PLACE_KEY]: place }) : chrome.storage.local.remove(PLACE_KEY);
}

export function applyPlace(panel: HTMLElement, place: Place | undefined): void {
  panel.classList.toggle('is-floating', !!place);
  if (!place) {
    panel.removeAttribute('style');
    return;
  }
  panel.style.left = `${Math.min(Math.max(place.left, MARGIN), innerWidth - MIN_VISIBLE)}px`;
  panel.style.top = `${Math.min(Math.max(place.top, MARGIN), innerHeight - MIN_VISIBLE)}px`;
  panel.style.width = `${place.width}px`;
  panel.style.height = `${place.height}px`;
}

export function placeOf(panel: HTMLElement): Place {
  const { left, top, width, height } = panel.getBoundingClientRect();
  return { left, top, width, height };
}

type Drag = (start: Place, x: number, y: number) => Place;

function followPointer(handle: HTMLElement, panel: HTMLElement, drag: Drag, onMove: (place: Place) => void, onDone: () => void): void {
  handle.addEventListener('pointerdown', down => {
    if (down.button !== 0 || (down.target as Element).closest('button, .ebutia-menu')) return;
    const start = placeOf(panel);
    let isMoving = false;
    handle.setPointerCapture(down.pointerId);

    const move = (event: PointerEvent) => {
      const x = event.clientX - down.clientX;
      const y = event.clientY - down.clientY;
      isMoving ||= Math.hypot(x, y) > DRAG_STARTS_AT;
      if (isMoving) onMove(drag(start, x, y));
    };
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      if (isMoving) onDone();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop, { once: true });
    handle.addEventListener('pointercancel', stop, { once: true });
  });
}

export function makeMovable(panel: HTMLElement, handle: HTMLElement, onMove: (place: Place) => void, onDone: () => void): void {
  followPointer(handle, panel, (start, x, y) => ({ ...start, left: start.left + x, top: start.top + y }), onMove, onDone);
}

const EDGES: Record<string, Drag> = {
  left: (start, x) => fromRight(start, start.width - x),
  right: (start, x) => ({ ...start, width: clampWidth(start.width + x) }),
  bottom: (start, _x, y) => ({ ...start, height: clampHeight(start.height + y) }),
  'bottom-left': (start, x, y) => ({ ...fromRight(start, start.width - x), height: clampHeight(start.height + y) }),
  'bottom-right': (start, x, y) => ({ ...start, width: clampWidth(start.width + x), height: clampHeight(start.height + y) }),
};

const clampWidth = (width: number) => Math.min(Math.max(width, MIN_WIDTH), innerWidth - 2 * MARGIN);
const clampHeight = (height: number) => Math.min(Math.max(height, MIN_HEIGHT), innerHeight - 2 * MARGIN);

function fromRight(start: Place, wanted: number): Place {
  const width = clampWidth(wanted);
  return { ...start, width, left: start.left + start.width - width };
}

export function resizeEdges(panel: HTMLElement, onMove: (place: Place) => void, onDone: () => void): HTMLElement[] {
  return Object.entries(EDGES).map(([edge, drag]) => {
    const handle = el('div', `ebutia-edge ${edge}`);
    followPointer(handle, panel, drag, onMove, onDone);
    return handle;
  });
}
