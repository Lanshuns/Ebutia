const COLLAPSED_CLASS = 'ebutia-collapsed-prompt';
const OPEN_CLASS = 'ebutia-collapsed-prompt-open';
const WATCH_MS = 10 * 60_000;

function injectStyle() {
  if (document.getElementById('ebutia-collapse-style')) return;
  const style = document.createElement('style');
  style.id = 'ebutia-collapse-style';
  style.textContent = `
.${COLLAPSED_CLASS}:not(.${OPEN_CLASS}) {
  max-height: 2.6em !important;
  overflow: hidden !important;
  opacity: 0.6;
  cursor: pointer;
  -webkit-mask-image: linear-gradient(#000 45%, transparent);
  mask-image: linear-gradient(#000 45%, transparent);
}
.${COLLAPSED_CLASS} { cursor: pointer; }
.${COLLAPSED_CLASS}[data-ebutia-title]:not(.${OPEN_CLASS}) {
  max-height: none !important;
  opacity: 1;
  -webkit-mask-image: none;
  mask-image: none;
  font-size: 0 !important;
  line-height: 0 !important;
  white-space: nowrap !important;
  min-height: 0 !important;
  display: block !important;
  font-family: var(--ebutia-title-font, inherit) !important;
}
.${COLLAPSED_CLASS}[data-ebutia-title]:not(.${OPEN_CLASS}) > * { display: none !important; }
.${COLLAPSED_CLASS}[data-ebutia-title]:not(.${OPEN_CLASS})::before {
  content: attr(data-ebutia-title);
  display: block;
  font-size: var(--ebutia-title-size, 1rem);
  font-weight: 600;
  line-height: 1.4;
  white-space: normal;
  unicode-bidi: plaintext;
}
.${COLLAPSED_CLASS}[data-ebutia-channel]:not(.${OPEN_CLASS})::after {
  content: attr(data-ebutia-channel);
  display: block;
  margin-top: 2px;
  font-size: calc(var(--ebutia-title-size, 1rem) * 0.85);
  opacity: 0.7;
  line-height: 1.4;
  white-space: normal;
  unicode-bidi: plaintext;
}`;
  document.head.appendChild(style);
}

export const EDITABLE = 'textarea, input, [contenteditable], [role="textbox"]';
const KEY_LENGTH = 30;
const SCAN_DELAY_MS = 300;
const LEAD_SLACK = 300;
const TRAIL_SLACK = 80;
const MIN_SHOWN = 500;

export function isShown(element: Element): boolean {
  return element.getClientRects().length > 0 && element.checkVisibility({ visibilityProperty: true });
}

export function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function compact(text: string): string {
  return text.replace(/[^\p{L}\p{N}]+/gu, '');
}

function firstLine(prompt: string): string {
  const line = prompt.split('\n').map(normalize).find(Boolean) || '';
  return line.slice(0, KEY_LENGTH);
}

function promptLength(element: Element, prompt: string, key: string): number {
  const text = compact(element.textContent || '');
  const start = text.lastIndexOf(key, LEAD_SLACK);
  if (start < 0) return -1;
  const shown = text.slice(start, Math.max(start + key.length, text.length - TRAIL_SLACK));
  return prompt.startsWith(shown) ? text.length : -1;
}

interface PromptMatch {
  element: HTMLElement;
  text: HTMLElement;
}

function findPromptElement(key: string, prompt: string): PromptMatch | null {
  const compactKey = compact(key);
  const minShown = Math.min(MIN_SHOWN, Math.floor(prompt.length * 0.6));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const data = node.nodeValue || '';
    if (data.length < key.length || !normalize(data).includes(key)) continue;
    const text = node.parentElement;
    let element = text;
    if (!element || element.closest(EDITABLE)) continue;
    let length = compact(element.textContent || '').length;
    while (element.parentElement && element.parentElement !== document.body) {
      const parentLength = promptLength(element.parentElement, prompt, compactKey);
      const wrapper = parentLength === length && element.parentElement.childElementCount === 1;
      if (!wrapper && parentLength < length + TRAIL_SLACK) break;
      element = element.parentElement;
      length = parentLength;
    }
    if (length >= minShown && !element.querySelector(EDITABLE) && isShown(element)) {
      return { element, text: text! };
    }
  }
  return null;
}

export function findSentPrompt(prompt: string): HTMLElement | null {
  return findPromptElement(firstLine(prompt), compact(prompt))?.element ?? null;
}

function promptField(prompt: string, name: string): string {
  const match = prompt.match(new RegExp(`^${name}:\\s*(.+)$`, 'm'));
  return match ? match[1].trim() : '';
}

export function collapseSentPrompt(prompt: string, title: string) {
  const key = firstLine(prompt);
  const label = promptField(prompt, 'Title');
  const channel = promptField(prompt, 'Channel');
  const promptText = compact(prompt);

  injectStyle();
  let collapsed: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let rescanned = false;

  const scan = () => {
    timer = undefined;
    if (collapsed?.isConnected) return;
    const match = findPromptElement(key, promptText);
    if (!match) return;
    const { element } = match;
    collapsed = element;
    rescanned = false;
    element.classList.add(COLLAPSED_CLASS);
    element.title = title;
    if (label) {
      const textStyle = getComputedStyle(match.text);
      element.style.setProperty('--ebutia-title-size', textStyle.fontSize);
      element.style.setProperty('--ebutia-title-font', textStyle.fontFamily);
      element.setAttribute('data-ebutia-title', label);
      if (channel) element.setAttribute('data-ebutia-channel', channel);
    }
    element.addEventListener('click', () => element.classList.toggle(OPEN_CLASS));
  };

  const observer = new MutationObserver(() => {
    if (collapsed?.isConnected || timer) return;
    if (collapsed && !rescanned) {
      rescanned = true;
      scan();
      if (collapsed.isConnected) return;
    }
    timer = setTimeout(scan, SCAN_DELAY_MS);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(() => {
    if (collapsed) return;
    observer.disconnect();
    clearTimeout(timer);
  }, WATCH_MS);
  scan();
}
