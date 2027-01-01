export type Locale = 'en' | 'ar';

export const LOCALES: { code: Locale; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
];

const LOCALE_KEY = 'ebutiaLocale';

let locale: Locale = 'en';
let messages: Record<string, { message: string } | undefined> = {};

function supported(code: unknown): Locale | undefined {
  return LOCALES.find(item => item.code === code)?.code;
}

async function applyLocale(next: Locale): Promise<void> {
  const response = await fetch(chrome.runtime.getURL(`_locales/${next}/messages.json`));
  messages = await response.json();
  locale = next;
}

export async function initLocale(): Promise<void> {
  const stored: unknown = (await chrome.storage.local.get(LOCALE_KEY))[LOCALE_KEY];
  const browser = chrome.i18n.getUILanguage().split('-')[0];
  await applyLocale(supported(stored) ?? supported(browser) ?? 'en');
}

export async function setLocale(next: Locale): Promise<void> {
  await applyLocale(next);
  await chrome.storage.local.set({ [LOCALE_KEY]: next });
}

export function onLocaleChange(run: () => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[LOCALE_KEY]) run();
  });
}

export function getCurrentLocale(): Locale {
  return locale;
}

export function direction(): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function t(key: string, ...values: string[]): string {
  const message = messages[key]?.message ?? key;
  return message.replace(/\$(\d)/g, (_, position) => values[Number(position) - 1] ?? '');
}
