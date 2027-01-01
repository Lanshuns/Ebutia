import { t } from '../lib/i18n';
import { languageChoices } from '../lib/languages';
import { newRule, ruleForChannel, saveRule } from '../lib/rules';
import { saveSettings } from '../lib/settings';
import type { Channel, ChannelRule } from '../types';
import { settings } from './currentSettings';
import { button, dropdown, el } from './dom';

export function ruleForm(channel: Channel, close: (outcome?: 'ruleSaved' | 'ruleDeleted') => void): HTMLElement {
  const existing = ruleForChannel(settings().rules, channel);
  const draft: ChannelRule = { ...existing ?? newRule(channel) };

  const save = async (rule: ChannelRule, outcome: 'ruleSaved' | 'ruleDeleted') => {
    await saveSettings({ rules: saveRule(settings().rules, rule) });
    close(outcome);
  };
  const prompt = el('textarea', 'ebutia-textarea');
  prompt.dir = 'auto';
  prompt.placeholder = t('rulePromptExample');
  prompt.value = draft.prompt;
  prompt.addEventListener('input', () => { draft.prompt = prompt.value; });
  const language = dropdown(t('language'), draft.language, languageChoices(t('languageUnchanged')), value => { draft.language = value; });

  return el('div', 'ebutia-form',
    el('h2', 'ebutia-lead', t('ruleFor', channel.name)),
    el('p', 'ebutia-meta', t('ruleNote')),
    el('label', '', t('rulePrompt'), prompt),
    el('label', '', t('language'), language),
    button('ebutia-button', t('save'), () => void save({ ...draft, enabled: true }, 'ruleSaved')),
    button('ebutia-button quiet', t('cancel'), () => close()),
    !!existing && button('ebutia-link danger', t('deleteRule'), () => void save({ ...draft, prompt: '', language: '' }, 'ruleDeleted')),
  );
}
