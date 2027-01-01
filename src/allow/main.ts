import '../styles/fonts.css';
import '../styles/tokens.css';
import '../styles/allow.css';
import { chatbotIcon, chatbotOrigin, getChatbot } from '../lib/chatbots';
import { direction, getCurrentLocale, initLocale, t } from '../lib/i18n';
import { send } from '../lib/messages';
import { isDarkTheme, loadTheme } from '../lib/settings';

const find = <Node extends HTMLElement>(id: string) => document.getElementById(id) as Node;

async function start(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const chatbot = getChatbot(params.get('chatbot') ?? undefined);
  const job = params.get('job');
  if (!chatbot || !job) return window.close();

  const [theme] = await Promise.all([loadTheme(), initLocale()]);
  document.documentElement.lang = getCurrentLocale();
  document.documentElement.dir = direction();
  document.body.classList.toggle('dark', isDarkTheme(theme));
  find<HTMLImageElement>('icon').src = chatbotIcon(chatbot.key);
  find('title').textContent = t('allowTitle', chatbot.name);
  find('text').textContent = t('allowText', chatbot.name);
  find('later').textContent = t('notNow');
  find('later').addEventListener('click', () => send('dropJob', job).finally(() => window.close()));

  const allow = find('allow');
  allow.textContent = t('allow');
  allow.addEventListener('click', async () => {
    if (!await chrome.permissions.request({ origins: [chatbotOrigin(chatbot)] })) return;
    await send('openJob', job).finally(() => window.close());
  });
}

void start();
