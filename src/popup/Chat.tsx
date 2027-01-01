import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { CHATBOTS, chatbotIcon, chatbotName } from '../lib/chatbots';
import { formatSummary } from '../lib/formatSummary';
import { chatText, entryTitle, loadHistory, onHistoryChange } from '../lib/history';
import { t } from '../lib/i18n';
import { send } from '../lib/messages';
import { splitViewers } from '../lib/summaryText';
import { textDirection } from '../lib/textDirection';
import { formatFullDateTime } from '../lib/time';
import { watchUrl } from '../lib/video';
import { loadWatched } from '../lib/watched';
import type { HistoryEntry } from '../types';
import { Icon, IconButton, PageHeader } from './ui';
import { useGeminiQuestion } from './useGeminiQuestion';

const COPIED_MS = 2000;
const NOTICE_MS = 3000;

const openUrl = (url: string) => void chrome.tabs.create({ url });

function Markdown({ text, videoId }: { text: string; videoId: string }) {
  const jump = (event: MouseEvent) => {
    const { time } = (event.target as HTMLElement).dataset;
    if (!time) return;
    event.preventDefault();
    openUrl(watchUrl(videoId, Number(time)));
  };
  return <div className="markdown" dir={textDirection(text)} onClick={jump} dangerouslySetInnerHTML={{ __html: formatSummary(text) }} />;
}

function GeminiBlocked({ question, onShow, onRetry }: { question: string; onShow: (question: string) => void; onRetry: (question: string) => void }) {
  return (
    <div className="blocked">
      <p>{t('busyNote')}</p>
      <button type="button" className="button" onClick={() => onShow(question)}>{t('showGemini')}</button>
      <button type="button" className="button quiet" onClick={() => onRetry(question)}>{t('tryAgain')}</button>
    </div>
  );
}

function GeminiUnanswered({ question, onRetry }: { question: string; onRetry: (question: string) => void }) {
  return (
    <div className="blocked">
      <p>{t('problem_noAnswer')}</p>
      <button type="button" className="button" onClick={() => onRetry(question)}>{t('tryAgain')}</button>
    </div>
  );
}

interface ChatProps {
  entry: HistoryEntry;
  showContinue: boolean;
  onShowContinue: (isShown: boolean) => void;
  onDelete: (entry: HistoryEntry) => void;
  onBack: () => void;
}

export default function Chat({ entry: initial, showContinue, onShowContinue, onDelete, onBack }: ChatProps) {
  const [entry, setEntry] = useState(initial);
  const [question, setQuestion] = useState('');
  const [status, setStatus] = useState<'idle' | 'asking' | 'failed'>('idle');
  const [isCopied, setIsCopied] = useState(false);
  const [watched, setWatched] = useState<'no' | 'sending' | 'yes'>('no');
  const [notice, setNotice] = useState('');
  const gemini = useGeminiQuestion(entry);
  const isAsking = status === 'asking' || gemini.state.kind === 'asking';
  const title = entryTitle(entry);
  const { main, viewers } = splitViewers(entry);

  useEffect(() => onHistoryChange(() => void loadHistory().then(entries => {
    const updated = entries.find(item => item.id === initial.id);
    if (updated) setEntry(updated);
  })), [initial.id]);

  useEffect(() => {
    void loadWatched().then(videoIds => { if (videoIds.includes(initial.videoId)) setWatched('yes'); });
  }, [initial.videoId]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const markWatched = async () => {
    const before = watched;
    setWatched('sending');
    const outcome = await send('watchedFromPopup', entry.videoId).catch(() => 'somethingFailed' as const);
    setWatched(outcome === 'markedWatched' ? 'yes' : before);
    setNotice(t(outcome));
  };
  const ask = async (event: FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    if (entry.chatbot) {
      setQuestion('');
      return gemini.ask(text);
    }
    setStatus('asking');
    try {
      await send('askFromPopup', { entryId: entry.id, videoId: entry.videoId, question: text, context: chatText(entry.summary, entry.followUps), language: entry.language ?? '' });
      setQuestion('');
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  };
  const copy = async () => {
    await navigator.clipboard.writeText(chatText(entry.summary, entry.followUps));
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), COPIED_MS);
  };

  return (
    <div className="page">
      <PageHeader title={t('summary')} onBack={onBack}>
        <IconButton name="star" filled={entry.pinned} label={t(entry.pinned ? 'unpin' : 'pin')} onClick={() => void send('changeHistory', { kind: 'edit', id: entry.id, fields: { pinned: !entry.pinned } })} />
        <IconButton name={isCopied ? 'check' : 'copy'} label={t(isCopied ? 'copied' : 'copySummary')} onClick={() => void copy()} />
        <IconButton name={watched === 'yes' ? 'done' : 'watched'} label={t(watched === 'yes' ? 'markedWatched' : 'markWatched')} disabled={watched === 'sending'} onClick={() => void markWatched()} />
        <IconButton name="trash" label={t('deleteSummary')} onClick={() => onDelete(entry)} />
      </PageHeader>
      <main className="chat">
        <button type="button" className="video-title" title={t('openVideo')} onClick={() => openUrl(watchUrl(entry.videoId))}>
          <h2 dir="auto">{title}</h2>
          <small dir="auto">{entry.channelName}</small>
        </button>
        <p className="details">{[t('summarizedBy', entry.chatbot ? chatbotName(entry.chatbot) : 'YouTube AI'), formatFullDateTime(entry.createdAt)].join(', ')}</p>
        {entry.question && <p className="question" dir="auto">{entry.question}</p>}
        <Markdown text={main} videoId={entry.videoId} />
        {viewers && <section className="viewers"><h3>{t('viewersSay')}</h3><Markdown text={viewers} videoId={entry.videoId} /></section>}
        {entry.followUps.map(turn => (
          <div key={turn.createdAt}>
            <p className="question" dir="auto">{turn.question}</p>
            <Markdown text={turn.answer} videoId={entry.videoId} />
          </div>
        ))}
        {gemini.state.kind !== 'idle' && <p className="question" dir="auto">{gemini.state.question}</p>}
        {gemini.state.kind === 'asking' && gemini.state.draft && <Markdown text={gemini.state.draft} videoId={entry.videoId} />}
        {gemini.state.kind === 'unanswered' && <GeminiUnanswered question={gemini.state.question} onRetry={question => void gemini.askAgain(question)} />}
        {gemini.state.kind === 'blocked' && <GeminiBlocked question={gemini.state.question} onShow={question => void gemini.ask(question, 'window')} onRetry={question => void gemini.askAgain(question)} />}
        {(status === 'asking' || (gemini.state.kind === 'asking' && !gemini.state.draft)) && <p className="empty">{t('working')}</p>}
        {status === 'failed' && <p className="error">{t('askFailed')}</p>}
        <details className="continue" open={showContinue} onToggle={event => onShowContinue(event.currentTarget.open)}>
          <summary>{t('continueChatWith')}</summary>
          <div>
            {CHATBOTS.map(({ key, name }) => (
              <button key={key} type="button" title={t('continueWithName', name)} aria-label={t('continueWithName', name)} onClick={() => void send('continueFromPopup', { chatbot: key, entry }).catch(() => setStatus('failed'))}>
                <img src={chatbotIcon(key)} width={20} height={20} alt="" />
              </button>
            ))}
          </div>
        </details>
        {entry.chatbot && entry.chatUrl && <button type="button" className="button quiet" onClick={() => openUrl(entry.chatUrl!)}>{t('openIn', chatbotName(entry.chatbot))}</button>}
      </main>
      {(isCopied || notice) && <p className="toast" role="status">{isCopied ? t('copied') : notice}</p>}
      <form className="ask" onSubmit={event => void ask(event)}>
        <input dir="auto" placeholder={t('askPlaceholder')} aria-label={t('askPlaceholder')} value={question} disabled={isAsking} onChange={event => setQuestion(event.target.value)} />
        <button type="submit" aria-label={t('ask')} disabled={isAsking}><Icon name="send" /></button>
      </form>
    </div>
  );
}
