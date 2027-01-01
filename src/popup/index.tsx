import { createRoot } from 'react-dom/client';
import '../styles/fonts.css';
import '../styles/tokens.css';
import '../styles/popup.css';
import { initLocale } from '../lib/i18n';
import { takeOpenNext } from '../lib/openNext';
import { loadSettings, loadTheme } from '../lib/settings';
import App from './App';

async function start(): Promise<void> {
  const [settings, theme, shownSetting] = await Promise.all([loadSettings(), loadTheme(), takeOpenNext('sidePanel', 'replaceMenus'), initLocale()]);
  createRoot(document.getElementById('root')!).render(<App initialSettings={settings} initialTheme={theme} shownSetting={shownSetting} />);
}

void start();
