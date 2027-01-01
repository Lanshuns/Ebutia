import { getCurrentLocale } from './i18n';

const STEPS: { limit: number; divisor: number; unit: Intl.RelativeTimeFormatUnit }[] = [
  { limit: 60_000, divisor: 1_000, unit: 'second' },
  { limit: 3_600_000, divisor: 60_000, unit: 'minute' },
  { limit: 86_400_000, divisor: 3_600_000, unit: 'hour' },
  { limit: 604_800_000, divisor: 86_400_000, unit: 'day' },
  { limit: 2_629_800_000, divisor: 604_800_000, unit: 'week' },
  { limit: 31_557_600_000, divisor: 2_629_800_000, unit: 'month' },
  { limit: Infinity, divisor: 31_557_600_000, unit: 'year' },
];

export function formatRelativeTime(timestamp: number): string {
  const elapsed = Math.max(0, Date.now() - timestamp);
  const { divisor, unit } = STEPS.find(step => elapsed < step.limit)!;
  return new Intl.RelativeTimeFormat(getCurrentLocale(), { numeric: 'auto' }).format(-Math.floor(elapsed / divisor), unit);
}

export function formatFullDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString(getCurrentLocale(), { dateStyle: 'medium', timeStyle: 'short' });
}
