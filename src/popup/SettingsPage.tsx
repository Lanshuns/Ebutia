import { getCurrentLocale, LOCALES, setLocale, t, type Locale } from '../lib/i18n';
import { languageChoices } from '../lib/languages';
import type { ShownSetting } from '../lib/openNext';
import { startAfterChoices } from '../lib/startAfter';
import { HOMEPAGE_URL } from '../lib/stores';
import type { Detail, Settings, SidePanel, Source, TextSize, Theme } from '../types';
import DataSection from './DataSection';
import { Group, PageHeader, SelectRow, SwitchRow } from './ui';

const LINKS = [['privacy', `${HOMEPAGE_URL}/privacy`], ['terms', `${HOMEPAGE_URL}/terms`], ['contact', 'mailto:hello@ebutia.com']] as const;

interface SettingsPageProps {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onLocaleChange: (locale: Locale) => void;
  onOpenRules: () => void;
  onOpenNews: () => void;
  onBack: () => void;
  shownSetting?: ShownSetting;
}

export default function SettingsPage({ settings, onChange, theme, onThemeChange, onLocaleChange, onOpenRules, onOpenNews, onBack, shownSetting }: SettingsPageProps) {
  const sources: { value: Source; label: string }[] = [{ value: 'youtube', label: 'YouTube AI' }, { value: 'gemini', label: 'Gemini' }];
  const details: { value: Detail; label: string }[] = [{ value: 'brief', label: t('brief') }, { value: 'standard', label: t('standard') }, { value: 'detailed', label: t('detailed') }, { value: 'custom', label: t('customPrompt') }];
  const panels: { value: SidePanel; label: string; hint?: string }[] = [
    { value: 'ebutia', label: 'Ebutia' },
    { value: 'videos', label: t('panelVideos'), hint: t('panelVideosHint') },
    { value: 'comments', label: t('panelComments') },
    { value: 'description', label: t('panelDescription') },
    { value: 'chapters', label: t('chapters') },
  ];
  const sizes: { value: TextSize; label: string }[] = [{ value: 'small', label: t('small') }, { value: 'medium', label: t('medium') }, { value: 'large', label: t('large') }];
  const themes: { value: Theme; label: string }[] = [{ value: 'system', label: t('themeSystem') }, { value: 'light', label: t('themeLight') }, { value: 'dark', label: t('themeDark') }];

  return (
    <div className="page">
      <PageHeader title={t('settings')} onBack={onBack} />
      <main>
        <Group title={t('summaries')}>
          <div className="joined">
            <SelectRow label={t('summarizeWith')} value={settings.summarizeWith} choices={sources} onChange={summarizeWith => onChange({ summarizeWith })} />
            {settings.summarizeWith === 'youtube' && <SwitchRow label={t('geminiBackup')} checked={settings.ifUnavailable === 'gemini'} onChange={isOn => onChange({ ifUnavailable: isOn ? 'gemini' : 'ask' })} />}
          </div>
          <SelectRow label={t('language')} value={settings.language} choices={languageChoices(t('languageOfYouTube'))} onChange={language => onChange({ language })} />
          <SelectRow label={t('detail')} value={settings.detail} choices={details} onChange={detail => onChange({ detail })} />
          {settings.detail === 'custom' && <label className="field"><textarea dir="auto" rows={3} aria-label={t('customPrompt')} placeholder={t('customPromptExample')} defaultValue={settings.customPrompt} onChange={event => onChange({ customPrompt: event.target.value.trim() })} /></label>}
          <div className="joined">
            <SwitchRow label={t('autoSummarize')} checked={settings.autoSummarize} onChange={autoSummarize => onChange({ autoSummarize })} />
            {settings.autoSummarize && <SelectRow label={t('startAfter')} value={String(settings.startAfter)} choices={startAfterChoices()} onChange={seconds => onChange({ startAfter: Number(seconds) })} />}
          </div>
          <SwitchRow label={t('autoChapters')} checked={settings.autoChapters} onChange={autoChapters => onChange({ autoChapters })} />
          <button type="button" className="row" onClick={onOpenRules}><span>{t('channelRules')}</span><span className="value">{settings.rules.length || t('add')}</span></button>
        </Group>
        <Group title={t('onYouTube')}>
          <SelectRow isHighlighted={shownSetting === 'sidePanel'} label={t('sidePanel')} value={settings.sidePanel} choices={panels} onChange={sidePanel => onChange({ sidePanel })} />
          <SwitchRow label={t('thumbnailButton')} checked={settings.thumbnailButton} onChange={thumbnailButton => onChange({ thumbnailButton })} />
          <SwitchRow label={t('playerButton')} checked={settings.playerButton} onChange={playerButton => onChange({ playerButton })} />
          <SwitchRow label={t('railButton')} note={t('railButtonNote')} checked={settings.railButton} onChange={railButton => onChange({ railButton })} />
          <SwitchRow label={t('hideVideos')} checked={settings.hideVideos} onChange={hideVideos => onChange({ hideVideos })} />
          <SwitchRow label={t('skipMusic')} note={t('skipMusicNote')} checked={settings.skipMusic} onChange={skipMusic => onChange({ skipMusic })} />
          <SwitchRow isHighlighted={shownSetting === 'replaceMenus'} label={t('replaceMenus')} checked={settings.replaceMenus} onChange={replaceMenus => onChange({ replaceMenus })} />
        </Group>
        <Group title={t('appearance')}>
          <SelectRow label={t('interfaceLanguage')} value={getCurrentLocale()} choices={LOCALES.map(({ code, label }) => ({ value: code, label }))} onChange={code => void setLocale(code).then(() => onLocaleChange(code))} />
          <SelectRow label={t('theme')} value={theme} choices={themes} onChange={onThemeChange} />
          <SelectRow label={t('textSize')} value={settings.textSize} choices={sizes} onChange={textSize => onChange({ textSize })} />
        </Group>
        <details className="group advanced">
          <summary className="row">{t('advanced')}</summary>
          <SwitchRow label={t('includeComments')} note={t('includeCommentsNote')} checked={settings.includeComments} onChange={includeComments => onChange({ includeComments })} />
          <SwitchRow label={t('saveToGemini')} note={t('saveToGeminiNote')} checked={settings.saveToGemini} onChange={saveToGemini => onChange({ saveToGemini })} />
          <DataSection />
        </details>
        <p className="about">
          Ebutia {chrome.runtime.getManifest().version}
          <button type="button" className="link" onClick={onOpenNews}>{t('whatsNew')}</button>
          {LINKS.map(([key, url]) => <a key={key} href={url} target="_blank" rel="noreferrer">{t(key)}</a>)}
        </p>
      </main>
    </div>
  );
}
