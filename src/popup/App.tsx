import { useEffect, useState } from 'react';
import { direction, getCurrentLocale, t } from '../lib/i18n';
import { send } from '../lib/messages';
import type { ShownSetting } from '../lib/openNext';
import { isDarkTheme, saveSettings, saveTheme } from '../lib/settings';
import { forgetVideoText } from '../lib/videoTexts';
import type { ChannelRule, HistoryEntry, Settings, Theme } from '../types';
import Chat from './Chat';
import Home from './Home';
import News from './News';
import Rules from './Rules';
import SettingsPage from './SettingsPage';

type Page = { name: 'home' | 'settings' | 'rules' | 'news' } | { name: 'chat'; entry: HistoryEntry };

const UNDO_MS = 6000;

interface Undo {
  text: string;
  run: () => void;
}

interface AppProps {
  initialSettings: Settings;
  initialTheme: Theme;
  shownSetting?: ShownSetting;
}

export default function App({ initialSettings, initialTheme, shownSetting }: AppProps) {
  const [settings, setSettings] = useState(initialSettings);
  const [theme, setTheme] = useState(initialTheme);
  const [locale, setLocale] = useState(getCurrentLocale());
  const [page, setPage] = useState<Page>({ name: shownSetting ? 'settings' : 'home' });
  const [undo, setUndo] = useState<Undo>();

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction();
    document.body.className = [isDarkTheme(theme) && 'dark', `text-${settings.textSize}`].filter(Boolean).join(' ');
  }, [locale, theme, settings.textSize]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(undefined), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const change = (changes: Partial<Settings>) => {
    setSettings(current => ({ ...current, ...changes }));
    void saveSettings(changes);
  };
  const changeTheme = (next: Theme) => {
    setTheme(next);
    void saveTheme(next);
  };
  const changeRules = (rules: ChannelRule[]) => {
    const before = settings.rules;
    change({ rules });
    if (rules.length < before.length) setUndo({ text: t('ruleDeleted'), run: () => change({ rules: before }) });
  };
  const deleteEntry = async (entry: HistoryEntry) => {
    await send('changeHistory', { kind: 'remove', id: entry.id });
    await forgetVideoText(entry.videoId);
    setPage({ name: 'home' });
    setUndo({ text: t('summaryDeleted'), run: () => void send('changeHistory', { kind: 'restore', entry }) });
  };

  const goHome = () => setPage({ name: 'home' });
  const goToSettings = () => setPage({ name: 'settings' });

  const currentPage = () => {
    switch (page.name) {
      case 'home':
        return <Home settings={settings} onChange={change} onOpenSettings={goToSettings} onOpenNews={() => setPage({ name: 'news' })} onOpenChat={entry => setPage({ name: 'chat', entry })} />;
      case 'chat':
        return <Chat entry={page.entry} showContinue={settings.showContinue} onShowContinue={showContinue => change({ showContinue })} onDelete={entry => void deleteEntry(entry)} onBack={goHome} />;
      case 'rules':
        return <Rules rules={settings.rules} onChange={changeRules} onBack={goToSettings} />;
      case 'news':
        return <News onBack={goHome} />;
      case 'settings':
        return (
          <SettingsPage shownSetting={shownSetting} settings={settings} onChange={change} theme={theme} onThemeChange={changeTheme} onLocaleChange={setLocale}
            onOpenRules={() => setPage({ name: 'rules' })} onOpenNews={() => setPage({ name: 'news' })} onBack={goHome} />
        );
    }
  };

  return (
    <>
      {currentPage()}
      {undo && (
        <p className="toast" role="status">
          {undo.text}
          <button type="button" onClick={() => { undo.run(); setUndo(undefined); }}>{t('undo')}</button>
        </p>
      )}
    </>
  );
}
