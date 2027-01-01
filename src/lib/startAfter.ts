import { t } from './i18n';

const LONGEST_SECONDS = 3;

function label(seconds: number): string {
  if (!seconds) return t('rightAway');
  return seconds === 1 ? t('oneSecond') : t('seconds', String(seconds));
}

export function startAfterChoices(): { value: string; label: string }[] {
  return Array.from({ length: LONGEST_SECONDS + 1 }, (_, seconds) => ({ value: String(seconds), label: label(seconds) }));
}
