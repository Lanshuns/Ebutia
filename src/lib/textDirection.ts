const LETTERS = /[\p{L}]/gu;
const RTL_LETTERS = /[\u0590-\u08ff\ufb1d-\ufefc]/g;
const URLS = /https?:\/\/\S+/g;
const ENOUGH_RTL = 0.3;

export function textDirection(text: string): 'rtl' | 'ltr' {
  const words = text.replace(URLS, '');
  const letters = words.match(LETTERS)?.length ?? 0;
  const rtl = words.match(RTL_LETTERS)?.length ?? 0;
  return rtl > letters * ENOUGH_RTL ? 'rtl' : 'ltr';
}
