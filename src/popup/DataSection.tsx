import { useEffect, useState } from 'react';
import { diagnosticsEnabled, loadDebugLog, setDiagnostics } from '../lib/debug';
import { downloadChats } from '../lib/exportChats';
import { loadHistory } from '../lib/history';
import { t } from '../lib/i18n';
import { send } from '../lib/messages';
import { requestDataConsent, sendDiagnosticsReport } from '../lib/report';
import { loadOldPrompts, loadSettings } from '../lib/settings';
import { forgetVideoTexts } from '../lib/videoTexts';
import { SwitchRow } from './ui';

async function buildReport(): Promise<string> {
  const { rules, customPrompt, ...settings } = await loadSettings();
  const events = (await loadDebugLog()).map(({ at, type, detail }) => ({ at, type, detail }));
  return JSON.stringify({ browser: navigator.userAgent, settings: { ...settings, rules: rules.length, hasCustomPrompt: !!customPrompt }, events }, null, 2);
}

function ReportForm({ onDone }: { onDone: (sent: boolean) => void }) {
  const [report, setReport] = useState('');
  useEffect(() => { void buildReport().then(setReport); }, []);
  const submit = async () => onDone(await requestDataConsent() && await sendDiagnosticsReport(report));
  return (
    <div className="field">{t('reportNote')}
      <pre dir="ltr">{report}</pre>
      <button type="button" className="button" onClick={() => void submit()}>{t('sendReport')}</button>
    </div>
  );
}

function ClearRow({ label, question, onClear }: { label: string; question: string; onClear: () => Promise<void> }) {
  const [isAsking, setIsAsking] = useState(false);
  const clear = () => void onClear().then(() => setIsAsking(false));
  return <button type="button" className="row link danger" onClick={() => isAsking ? clear() : setIsAsking(true)}>{isAsking ? question : label}</button>;
}

function OldPromptsRow() {
  const [prompts, setPrompts] = useState<string[]>([]);
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => { void loadOldPrompts().then(setPrompts); }, []);
  if (!prompts.length) return null;
  const copy = async () => {
    await navigator.clipboard.writeText(prompts.join('\n\n'));
    setIsCopied(true);
  };
  return <button type="button" className="row link" onClick={() => void copy()}>{t(isCopied ? 'copied' : 'copyOldPrompts')}</button>;
}

export default function DataSection() {
  const [collects, setCollects] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { void diagnosticsEnabled().then(setCollects); }, []);

  const clearSummaries = async () => {
    await send('changeHistory', { kind: 'clear' });
    await forgetVideoTexts();
    setNotice(t('summariesCleared'));
  };
  const clearAll = async () => {
    await chrome.storage.local.clear();
    window.location.reload();
  };
  const changeDiagnostics = (enabled: boolean) => {
    setCollects(enabled);
    void setDiagnostics(enabled);
  };

  return (
    <>
      <SwitchRow label={t('diagnostics')} note={t('diagnosticsNote')} checked={collects} onChange={changeDiagnostics} />
      {collects && !isReporting && <button type="button" className="row link" onClick={() => setIsReporting(true)}>{t('sendReport')}</button>}
      {isReporting && <ReportForm onDone={sent => {
        setIsReporting(false);
        setNotice(t(sent ? 'reportSent' : 'reportFailed'));
      }} />}
      {notice && <p className="note" role="status">{notice}</p>}
      <button type="button" className="row link" onClick={() => void loadHistory().then(downloadChats)}>{t('exportSummaries')}</button>
      <OldPromptsRow />
      <ClearRow label={t('clearSummaries')} question={t('clearSummariesConfirm')} onClear={clearSummaries} />
      <ClearRow label={t('clearAll')} question={t('clearAllConfirm')} onClear={clearAll} />
    </>
  );
}
