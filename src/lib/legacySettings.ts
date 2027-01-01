import type { ChannelRule, Settings } from '../types';

interface LegacyTemplate {
  id: string;
  template?: string;
  language?: string;
  enabled?: boolean;
  channel?: { id?: string; handle?: string; name?: string };
}

export interface LegacySettings {
  enabled?: boolean;
  summarySource?: string;
  language?: string;
  promptMode?: string;
  selectedTemplateId?: string;
  userTemplates?: LegacyTemplate[];
  buttonPosition?: string;
  watchPanel?: string;
  autoChapters?: boolean;
  includeComments?: boolean;
  textSize?: string;
}

function toRule({ id, template, language, enabled, channel }: LegacyTemplate): ChannelRule {
  return {
    id,
    channel: { ...channel, name: channel?.name ?? '' },
    prompt: template ?? '',
    language: language ?? '',
    enabled: enabled !== false,
  };
}

export function fromLegacySettings(old: LegacySettings, defaults: Settings): Settings {
  const templates = old.userTemplates ?? [];
  const chosenPrompt = templates.find(item => !item.channel && item.id === old.selectedTemplateId);

  const customPrompt = old.promptMode === 'custom' ? chosenPrompt?.template ?? '' : '';

  return {
    ...defaults,
    enabled: old.enabled !== false,
    summarizeWith: old.summarySource === 'chatbot' ? 'gemini' : 'youtube',
    language: old.language ?? defaults.language,
    rules: templates.filter(item => item.channel).map(toRule),
    detail: customPrompt ? 'custom' : defaults.detail,
    customPrompt,
    thumbnailButton: old.buttonPosition !== 'off',
    sidePanel: old.watchPanel === 'comments' || old.watchPanel === 'description' || old.watchPanel === 'chapters' ? old.watchPanel : defaults.sidePanel,
    autoChapters: old.autoChapters ?? defaults.autoChapters,
    includeComments: old.includeComments ?? defaults.includeComments,
    textSize: old.textSize === 'small' || old.textSize === 'large' ? old.textSize : defaults.textSize,
  };
}
