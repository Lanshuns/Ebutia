import type { Chatbot } from '../lib/chatbots';
import { until, wait } from './wait';

const KNOWN_INPUT_WAIT_MS = 10_000;
const ANY_INPUT_WAIT_MS = 30_000;
const SEND_TRIES = 6;
const WRITE_TRIES = 6;
const PAGE_MAY_RESET_MS = 500;
const SENT_WAIT_MS = 1500;
const WRITE_WAIT_MS = 1000;

function findFirst<Found extends HTMLElement>(selectors: string[]): Found | null {
  for (const selector of selectors) {
    const found = document.querySelector<Found>(selector);
    if (found) return found;
  }
  return null;
}

function guessInput(): HTMLElement | null {
  const boxes = [...document.querySelectorAll<HTMLElement>('textarea:not([disabled]):not([readonly]), [contenteditable="true"], [role="textbox"]')]
    .map(input => ({ input, box: input.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 150 && box.height > 10)
    .sort((a, b) => b.box.bottom - a.box.bottom);
  return boxes[0]?.input ?? null;
}

function currentInput({ input }: Chatbot): HTMLElement | null {
  return findFirst(input) ?? guessInput();
}

async function waitForInput(chatbot: Chatbot): Promise<HTMLElement | null> {
  await until(() => !!findFirst(chatbot.input), KNOWN_INPUT_WAIT_MS);
  await until(() => !!currentInput(chatbot), ANY_INPUT_WAIT_MS);
  return currentInput(chatbot);
}

const isTextField = (input: HTMLElement): input is HTMLTextAreaElement => input instanceof HTMLTextAreaElement;
const textOf = (input: HTMLElement) => (isTextField(input) ? input.value : input.textContent ?? '').trim();

function setValue(input: HTMLTextAreaElement, text: string): void {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function write(input: HTMLElement, text: string, isWritten: () => boolean): Promise<boolean> {
  input.focus({ preventScroll: true });
  if (isTextField(input)) {
    setValue(input, text);
    return true;
  }
  getSelection()?.selectAllChildren(input);
  const clipboardData = new DataTransfer();
  clipboardData.setData('text/plain', text);
  input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  if (await until(isWritten, WRITE_WAIT_MS)) return true;
  document.execCommand('insertText', false, text);
  return until(isWritten, WRITE_WAIT_MS);
}

function pressEnter(input: HTMLElement): void {
  input.focus({ preventScroll: true });
  const enter = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true };
  for (const type of ['keydown', 'keypress', 'keyup']) input.dispatchEvent(new KeyboardEvent(type, enter));
}

export async function sendPrompt(chatbot: Chatbot, prompt: string): Promise<boolean> {
  const input = await waitForInput(chatbot);
  const isEmpty = () => {
    const current = currentInput(chatbot);
    return !current || !textOf(current);
  };
  if (!input) return false;
  for (let tries = WRITE_TRIES; tries > 0 && isEmpty(); tries--) {
    const current = currentInput(chatbot) ?? input;
    if (await write(current, prompt, () => !isEmpty())) await wait(PAGE_MAY_RESET_MS);
  }
  if (isEmpty()) return false;

  for (let tries = SEND_TRIES; tries > 0; tries--) {
    const sendButton = findFirst<HTMLButtonElement>(chatbot.sendButton);
    if (sendButton && !sendButton.disabled && sendButton.getAttribute('aria-disabled') !== 'true') sendButton.click();
    if (await until(isEmpty, SENT_WAIT_MS)) return true;
  }
  const current = currentInput(chatbot);
  if (current) pressEnter(current);
  return until(isEmpty, SENT_WAIT_MS);
}
