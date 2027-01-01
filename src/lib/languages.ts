import { SAME_AS_VIDEO } from './prompts';
import { t } from './i18n';

const SUMMARY_LANGUAGES = [
  'Arabic',
  'Bengali',
  'Burmese',
  'Chinese (Simplified)',
  'Chinese (Traditional)',
  'Czech',
  'Danish',
  'Dutch',
  'English',
  'Finnish',
  'French',
  'German',
  'Gujarati',
  'Hausa',
  'Hebrew',
  'Hindi',
  'Hungarian',
  'Igbo',
  'Indonesian',
  'Italian',
  'Japanese',
  'Javanese',
  'Kannada',
  'Korean',
  'Latin',
  'Malay',
  'Malayalam',
  'Marathi',
  'Norwegian',
  'Odia',
  'Polish',
  'Portuguese (Brazil)',
  'Portuguese (Portugal)',
  'Punjabi',
  'Romanian',
  'Russian',
  'Sinhala',
  'Slovak',
  'Spanish',
  'Swedish',
  'Tagalog',
  'Tamil',
  'Telugu',
  'Thai',
  'Turkish',
  'Urdu',
  'Vietnamese',
  'Yoruba',
  'Zulu',
];

export function languageChoices(defaultLabel: string): { value: string; label: string }[] {
  return [
    { value: '', label: defaultLabel },
    { value: SAME_AS_VIDEO, label: t('languageOfVideo') },
    ...SUMMARY_LANGUAGES.map(language => ({ value: language, label: language })),
  ];
}

export function youtubeLanguage(): string {
  const code = document.documentElement.lang || navigator.language;
  return new Intl.DisplayNames(['en'], { type: 'language' }).of(code.split('-')[0]) ?? 'English';
}
