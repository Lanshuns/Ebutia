import { DEFAULT_SETTINGS, loadSettings, loadTheme, onSettingsChange, onThemeChange } from '../lib/settings';
import type { Settings } from '../types';

let current = DEFAULT_SETTINGS;
let isDark = false;

const surfaces = new Set<HTMLElement>();

export function settings(): Settings {
  return current;
}

function paint(surface: HTMLElement): void {
  surface.classList.toggle('ebutia-dark', isDark);
  surface.dataset.textSize = current.textSize;
}

export function followLook(surface: HTMLElement): void {
  surfaces.add(surface);
  paint(surface);
}

export function forgetLook(surface: HTMLElement): void {
  surfaces.delete(surface);
}

async function updateTheme(): Promise<void> {
  const theme = await loadTheme();
  isDark = theme === 'system' ? document.documentElement.hasAttribute('dark') : theme === 'dark';
  surfaces.forEach(paint);
}

export async function startSettings(onChange: (before: Settings, now: Settings) => void): Promise<void> {
  current = await loadSettings();
  await updateTheme();
  onSettingsChange(next => {
    const before = current;
    current = next;
    surfaces.forEach(paint);
    onChange(before, next);
  });
  onThemeChange(() => void updateTheme());
  new MutationObserver(() => void updateTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['dark'] });
}
