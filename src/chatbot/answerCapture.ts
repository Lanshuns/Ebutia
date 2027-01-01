import type { Chatbot } from '../lib/chatbots';
import { EDITABLE, findSentPrompt, isShown, normalize } from './promptCollapse';

const POLL_MS = 500;
const SETTLE_MS = 1000;
const SETTLE_WHILE_ANIMATING_MS = 6000;
const DONE_MS = 60_000;
const WATCH_MS = 10 * 60_000;
const MIN_ANSWER = 20;
const STOP_BUTTON = '.send-button.stop, button[data-testid="stop-button"], button[aria-label*="stop" i]';
const SIGN_IN_WALL = /\b(sign|log) ?(in|up)\b/i;
const CHROME = 'nav, aside, header, footer, menu, [role="navigation"], [role="menu"], [role="dialog"]';
const SKIP = 'button, svg, script, style, textarea, input, [aria-hidden="true"], [hidden], .cdk-visually-hidden, .sr-only';

function answerAfter(promptElement: HTMLElement): HTMLElement | null {
  for (let node: HTMLElement | null = promptElement; node && node !== document.body; node = node.parentElement) {
    for (let sibling = node.nextElementSibling; sibling; sibling = sibling.nextElementSibling) {
      if (sibling.matches(EDITABLE) || sibling.querySelector(EDITABLE)) return null;
      if (sibling.matches(CHROME) || sibling.querySelector(CHROME) || !isShown(sibling)) continue;
      if (normalize(sibling.textContent || '').length >= MIN_ANSWER) return sibling as HTMLElement;
    }
  }
  return null;
}

function latest(selector: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(selector)].at(-1);
}

function marked(inner: string, mark: string): string {
  return inner.trim() && inner.replace(/^(\s*)([^]*?)(\s*)$/, `$1${mark}$2${mark}$3`);
}

function link({ href }: HTMLAnchorElement, inner: string): string {
  const label = inner.replace(/[*`[\]]/g, '').replace(/\s+/g, ' ').trim();
  const isTime = /^[\d:\s–-]+$/.test(label);
  if (!label || isTime || !/^https?:/.test(href)) return inner;
  const { hostname, pathname, searchParams } = new URL(href);
  const isRedirect = /(^|\.)google\.[a-z.]+$/.test(hostname) && /^\/(url|search)$/.test(pathname);
  const wrapped = searchParams.get('q') ?? searchParams.get('url');
  const target = isRedirect && wrapped && /^https?:/.test(wrapped) ? wrapped : href;
  return `[${label}](${target.replace(/\(/g, '%28').replace(/\)/g, '%29')})`;
}

function inline(node: Node, skip: string): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.nodeValue || '').replace(/\s+/g, ' ');
  if (!(node instanceof HTMLElement) || node.matches(skip)) return '';
  const inner = Array.from(node.childNodes).map(child => inline(child, skip)).join('');
  switch (node.tagName) {
    case 'BR': return '\n';
    case 'STRONG':
    case 'B': return marked(inner, '**');
    case 'EM':
    case 'I': return marked(inner, '*');
    case 'S':
    case 'DEL': return marked(inner, '~~');
    case 'CODE': return marked(inner, '`');
    case 'A': return link(node as HTMLAnchorElement, inner);
    default: return blockText(node, inner, skip);
  }
}

function nesting(item: Element): number {
  let depth = 0;
  for (let parent = item.parentElement?.closest('li'); parent; parent = parent.parentElement?.closest('li')) depth++;
  return depth;
}

function blockText(element: HTMLElement, inner: string, skip: string): string {
  const tag = element.tagName;
  if (!inner.trim() && tag !== 'HR') return '';
  if (/^H[1-6]$/.test(tag)) return `\n\n## ${inner.trim()}\n\n`;
  if (tag === 'LI') {
    const list = element.parentElement;
    const marker = list?.tagName === 'OL' ? `${Array.from(list.children).indexOf(element) + 1}.` : '-';
    return `\n${'  '.repeat(nesting(element))}${marker} ${inner.trim()}\n`;
  }
  if (tag === 'TR') return `\n| ${Array.from(element.children).map(cell => inline(cell, skip).replace(/\s+/g, ' ').trim()).join(' | ')} |\n`;
  if (tag === 'PRE') return `\n\n\`\`\`\n${(element.textContent || '').trim()}\n\`\`\`\n\n`;
  if (tag === 'HR') return '\n\n---\n\n';
  if (tag === 'BLOCKQUOTE') return `\n${inner.trim().split(/\n+/).map(line => `> ${line.trim()}`).join('\n')}\n`;
  if (/^(P|DIV|SECTION|ARTICLE|UL|OL|TABLE)$/.test(tag)) return `\n${inner}\n`;
  return inner;
}

function toMarkdown(element: HTMLElement, skip: string): string {
  return Array.from(element.childNodes).map(node => inline(node, skip)).join('')
    .split('\n')
    .map(line => /^\s*(?:[-*]|\d+\.) /.test(line) ? line.trimEnd() : line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isSignInWall(text: string): boolean {
  return text.length <= 600 && SIGN_IN_WALL.test(text);
}

interface Listener {
  onDraft: (draft?: string) => void;
  onAnswer: (answer: string) => void;
  onRefusal: () => void;
}

export function captureAnswer({ answer: selector, answerDone, answerSkips = [] }: Chatbot, prompt: string, readReply: (text: string) => string | undefined, listener: Listener): () => () => void {
  const skip = [SKIP, ...answerSkips].join(', ');
  const countAnswers = () => selector ? document.querySelectorAll(selector).length : 0;
  const earlierAnswers = countAnswers();
  let promptElement: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = '';
  let saved = '';

  const findAnswer = (): HTMLElement | null | undefined => {
    if (selector && countAnswers() > earlierAnswers) return latest(selector);
    if (earlierAnswers) return null;
    if (!promptElement?.isConnected) promptElement = findSentPrompt(prompt);
    return promptElement && answerAfter(promptElement);
  };

  const settleTime = (answer: HTMLElement, isComplete: boolean): number => {
    if (answerDone && answer.closest(answerDone)) return POLL_MS;
    return !isComplete || document.querySelector(STOP_BUTTON) ? SETTLE_WHILE_ANIMATING_MS : SETTLE_MS;
  };

  return () => {
    const started = Date.now();
    let changedAt = started;
    const tick = () => {
      const now = Date.now();
      if (now - started > WATCH_MS || (saved && now - changedAt > DONE_MS)) return;
      const answer = findAnswer();
      const text = answer ? toMarkdown(answer, skip) : '';
      const reply = readReply(text);
      if (text !== last) {
        if (text) listener.onDraft(reply);
        last = text;
        changedAt = now;
      } else if (answer && text && text !== saved && now - changedAt >= settleTime(answer, !!reply)) {
        saved = text;
        if (reply && !isSignInWall(text)) listener.onAnswer(reply);
        else listener.onRefusal();
      }
      timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => clearTimeout(timer);
  };
}
