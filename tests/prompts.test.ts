import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerLanguage, isDefaultPrompt, languageRequest, readFollowUp, summaryRequest, withoutPromotion } from '../src/lib/prompts.ts';
import { DEFAULT_SETTINGS } from '../src/lib/settings.ts';

test('lets a typed question choose the language of its answer', () => {
  assert.match(answerLanguage('English'), /asks for a language, answer in that language/);
  assert.doesNotMatch(answerLanguage('English'), /Write everything/);
  assert.equal(languageRequest('English'), 'Write everything in English.');
});

test('tells an answer from a short error message', () => {
  assert.equal(readFollowUp('▸ The Panic Monster.'), 'The Panic Monster.');
  assert.equal(readFollowUp('I seem to be encountering an error.'), undefined);
  assert.equal(readFollowUp('Long. '.repeat(50))?.startsWith('Long.'), true);
});

test('drops the invitation to sign in that Gemini adds under an answer', () => {
  const summary = 'The point.\n\n- One (0:10)';
  assert.equal(withoutPromotion(`${summary}\n\n*(ملاحظة:* *تسجيل* *الدخول* *إلى* *حساب* *Google* *يساعدك.)*`), summary);
  assert.equal(withoutPromotion(`${summary}\n\n*(Note: a video from Google I/O)* is worth it`), `${summary}\n\n*(Note: a video from Google I/O)* is worth it`);
  assert.equal(withoutPromotion(`${summary}\n- *Google* (0:20)`), `${summary}\n- *Google* (0:20)`);
});

test('the detail and the custom prompt change only the open video', () => {
  const prompt = (changes: object, isVideoOpen = true) => summaryRequest({ ...DEFAULT_SETTINGS, ...changes }, undefined, 'English', isVideoOpen).prompt;
  assert.match(prompt({ detail: 'brief' }), /3 most important points/);
  assert.match(prompt({ detail: 'detailed' }), /8 to 12 key points/);
  assert.equal(prompt({ detail: 'custom', customPrompt: 'Only the tools' }), 'Only the tools');
  assert.equal(prompt({ detail: 'custom' }), prompt({}));
  assert.equal(prompt({ detail: 'brief', customPrompt: 'Only the tools' }, false), prompt({}, false));
  assert.equal(summaryRequest({ ...DEFAULT_SETTINGS, detail: 'custom', customPrompt: 'Only the tools' }, undefined, 'English', false).isOverview, true);
  assert.equal(isDefaultPrompt(prompt({ detail: 'detailed' })), true);
});
