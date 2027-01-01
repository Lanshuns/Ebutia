import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromLegacySettings } from '../src/lib/legacySettings.ts';
import { activeRule, parseChannel, saveRule } from '../src/lib/rules.ts';
import type { Settings } from '../src/types.ts';

const defaults: Settings = {
  enabled: true, summarizeWith: 'youtube', ifUnavailable: 'ask', language: '', rules: [], detail: 'standard', customPrompt: '',
  thumbnailButton: true, playerButton: true, railButton: true, showContinue: true, showOptions: true, saveToGemini: false, sidePanel: 'videos', autoChapters: false, autoSummarize: false, startAfter: 2, includeComments: true, textSize: 'medium',
};

test('keeps the choices of version 2 users', () => {
  const settings = fromLegacySettings({
    summarySource: 'chatbot', language: 'Arabic', promptMode: 'custom', selectedTemplateId: 'p1', buttonPosition: 'off',
    userTemplates: [{ id: 'p1', template: 'Short please' }, { id: 'r1', template: 'List tools', channel: { handle: 'ted', name: '@TED' } }],
  }, defaults);
  assert.equal(settings.summarizeWith, 'gemini');
  assert.equal(settings.customPrompt, 'Short please');
  assert.equal(settings.detail, 'custom');
  assert.equal(settings.thumbnailButton, false);
  assert.deepEqual(settings.rules, [{ id: 'r1', channel: { handle: 'ted', name: '@TED' }, prompt: 'List tools', language: '', enabled: true }]);
});

test('finds the rule for a channel and drops empty ones', () => {
  const rule = { id: '1', channel: parseChannel('https://www.youtube.com/@TED')!, prompt: 'x', language: '', enabled: true };
  assert.equal(activeRule([rule], { id: 'UC1', handle: 'ted', name: 'TED' }), rule);
  assert.equal(activeRule([{ ...rule, enabled: false }], { handle: 'ted', name: 'TED' }), undefined);
  assert.deepEqual(saveRule([rule], { ...rule, prompt: ' ' }), []);
});
