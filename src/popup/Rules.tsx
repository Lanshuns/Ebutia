import { useState } from 'react';
import { t } from '../lib/i18n';
import { languageChoices } from '../lib/languages';
import { channelLabel, newRule, parseChannel, ruleForChannel, saveRule } from '../lib/rules';
import type { ChannelRule } from '../types';
import { Group, PageHeader, SelectRow } from './ui';

interface RulesProps {
  rules: ChannelRule[];
  onChange: (rules: ChannelRule[]) => void;
  onBack: () => void;
}

function RuleEditor({ rule, rules, onSave, onBack }: { rule: ChannelRule; rules: ChannelRule[]; onSave: (rule: ChannelRule) => void; onBack: () => void }) {
  const [draft, setDraft] = useState(rule);
  const [channel, setChannel] = useState(channelLabel(rule.channel));
  const isNew = !rules.some(item => item.id === rule.id);
  const parsed = isNew ? parseChannel(channel) : rule.channel;
  const isDuplicate = isNew && !!parsed && !!ruleForChannel(rules, parsed);
  const canSave = !!parsed && !isDuplicate && !!(draft.prompt.trim() || draft.language);

  return (
    <div className="page">
      <PageHeader title={isNew ? t('newRule') : channelLabel(rule.channel)} onBack={onBack} />
      <main>
        {isNew && (
          <label className="field">{t('channel')}
            <input dir="auto" autoFocus placeholder={t('channelExample')} value={channel} onChange={event => setChannel(event.target.value)} />
            {isDuplicate && <small className="error">{t('ruleExists')}</small>}
          </label>
        )}
        <label className="field">{t('rulePrompt')}
          <textarea dir="auto" rows={5} placeholder={t('rulePromptExample')} value={draft.prompt} onChange={event => setDraft({ ...draft, prompt: event.target.value })} />
        </label>
        <Group><SelectRow label={t('language')} value={draft.language} choices={languageChoices(t('languageUnchanged'))} onChange={language => setDraft({ ...draft, language })} /></Group>
        <button type="button" className="button" disabled={!canSave} onClick={() => parsed && onSave({ ...draft, channel: parsed })}>{t('save')}</button>
        {!isNew && <button type="button" className="link danger" onClick={() => onSave({ ...draft, prompt: '', language: '' })}>{t('deleteRule')}</button>}
      </main>
    </div>
  );
}

export default function Rules({ rules, onChange, onBack }: RulesProps) {
  const [editing, setEditing] = useState<ChannelRule>();
  if (editing) {
    const save = (rule: ChannelRule) => {
      onChange(saveRule(rules, rule));
      setEditing(undefined);
    };
    return <RuleEditor rule={editing} rules={rules} onSave={save} onBack={() => setEditing(undefined)} />;
  }
  return (
    <div className="page">
      <PageHeader title={t('channelRules')} onBack={onBack} />
      <main>
        <p className="note">{t('ruleNote')}</p>
        {!!rules.length && (
          <Group>
            {rules.map(rule => (
              <div className="row" key={rule.id}>
                <button type="button" className="row-button" onClick={() => setEditing(rule)}>
                  <span dir="auto">{channelLabel(rule.channel)}</span>
                  <small dir="auto">{rule.prompt || rule.language}</small>
                </button>
                <input type="checkbox" role="switch" aria-label={channelLabel(rule.channel)} checked={rule.enabled} onChange={() => onChange(saveRule(rules, { ...rule, enabled: !rule.enabled }))} />
              </div>
            ))}
          </Group>
        )}
        <button type="button" className="button" onClick={() => setEditing(newRule({ name: '' }))}>{t('newRule')}</button>
      </main>
    </div>
  );
}
