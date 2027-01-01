import type { Settings, Theme } from '../types';
import { fromLegacySettings, type LegacySettings } from './legacySettings.ts';

const SETTINGS_KEY = 'ebutiaOptions';
const LEGACY_KEY = 'ebutiaSettings';
const LONGEST_WAIT = 3;
const THEME_KEY = 'ebutiaTheme';

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  summarizeWith: 'youtube',
  ifUnavailable: 'ask',
  language: '',
  rules: [],
  detail: 'standard',
  customPrompt: '',
  thumbnailButton: true,
  playerButton: true,
  railButton: true,
  sidePanel: 'ebutia',
  hideVideos: true,
  skipMusic: true,
  replaceMenus: true,
  autoChapters: false,
  autoSummarize: false,
  startAfter: 2,
  includeComments: true,
  textSize: 'medium',
  showContinue: true,
  showOptions: true,
  showSwitched: true,
  saveToGemini: false,
};

function withDefaults(stored: Partial<Settings> = {}): Settings {
  const detail = stored.detail ?? (stored.customPrompt ? 'custom' : DEFAULT_SETTINGS.detail);
  const settings = { ...DEFAULT_SETTINGS, ...stored, detail };
  return { ...settings, startAfter: Math.min(settings.startAfter, LONGEST_WAIT) };
}

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get([SETTINGS_KEY, LEGACY_KEY]);
  if (stored[SETTINGS_KEY]) return withDefaults(stored[SETTINGS_KEY] as Partial<Settings>);
  if (!stored[LEGACY_KEY]) return DEFAULT_SETTINGS;
  return fromLegacySettings(stored[LEGACY_KEY] as LegacySettings, DEFAULT_SETTINGS);
}

export async function loadOldPrompts(): Promise<string[]> {
  const old = (await chrome.storage.local.get(LEGACY_KEY))[LEGACY_KEY] as LegacySettings | undefined;
  return (old?.userTemplates ?? []).flatMap(({ channel, template }) => channel || !template?.trim() ? [] : [template.trim()]);
}

let queue: Promise<void> = Promise.resolve();

export function saveSettings(changes: Partial<Settings>): Promise<void> {
  queue = queue.catch(() => undefined).then(async () => {
    await chrome.storage.local.set({ [SETTINGS_KEY]: { ...await loadSettings(), ...changes } });
  });
  return queue;
}

export function onSettingsChange(run: (settings: Settings) => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[SETTINGS_KEY]) return;
    run(withDefaults(changes[SETTINGS_KEY].newValue as Partial<Settings> | undefined));
  });
}

export async function loadTheme(): Promise<Theme> {
  const stored = (await chrome.storage.local.get(THEME_KEY))[THEME_KEY];
  return stored === 'light' || stored === 'dark' ? stored : 'system';
}

export function saveTheme(theme: Theme): Promise<void> {
  return chrome.storage.local.set({ [THEME_KEY]: theme });
}

export function onThemeChange(run: () => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[THEME_KEY]) run();
  });
}

export function isDarkTheme(theme: Theme): boolean {
  return theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
}
