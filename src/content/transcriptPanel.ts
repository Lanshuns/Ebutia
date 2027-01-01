import config from '../../config.json';
import { toSeconds, type Caption } from '../lib/captions';
import { waitForElement } from './dom';

const { openButton, panel, segments, segmentTimestamp, segmentText, closeButton } = config.youtube.transcript;
const PANEL_WAIT_MS = 10_000;

export async function readTranscriptPanel(): Promise<Caption[]> {
  const button = openButton.map(selector => document.querySelector<HTMLElement>(selector)).find(Boolean);
  if (!button) return [];
  button.click();
  const opened = await waitForElement(panel, PANEL_WAIT_MS) && await waitForElement(segments, PANEL_WAIT_MS);
  const captions = opened ? [...document.querySelectorAll(segments)].map(segment => ({
    start: toSeconds(segment.querySelector(segmentTimestamp)?.textContent?.trim() || '0:00'),
    text: segment.querySelector(segmentText)?.textContent?.trim() ?? '',
  })) : [];
  document.querySelector<HTMLElement>(closeButton)?.click();
  return captions;
}
