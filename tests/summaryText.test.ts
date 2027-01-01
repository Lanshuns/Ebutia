import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOverview, parseSummary, splitViewers } from '../src/lib/summaryText.ts';

test('splits a summary into its main point and timed points', () => {
  const parts = parseSummary('The main point.\n\n*   First point (1:48).\n*   Second, with a range (3:59 - 4:20)\n*   No time here');
  assert.equal(parts?.lead, 'The main point.');
  assert.deepEqual(parts?.points[0], { text: 'First point.', time: '1:48', seconds: 108 });
  assert.equal(parts?.points[1].seconds, 239);
  assert.deepEqual(parts?.points[2], { text: 'No time here' });
});

test('leaves other formats alone', () => {
  assert.equal(parseSummary('## Tools\n- a\n- b'), null);
  assert.equal(parseSummary('Just a paragraph.'), null);
});

test('keeps one time per point and prefers the exact range YouTube cites', () => {
  const parts = parseSummary('الفكرة الأساسية (0:00-0:08) (9:08-9:24).\n\n* علّق المتابعون (0:13-0:41) (0:59)\n* مقاطع متفرقة (08:46-10:08، 11:00-11:51)\n* دقيقة واحدة (02:27).');
  assert.equal(parts?.lead, 'الفكرة الأساسية.');
  assert.deepEqual(parts?.points.map(point => [point.text, point.time]), [['علّق المتابعون', '0:13'], ['مقاطع متفرقة', '8:46'], ['دقيقة واحدة.', '2:27']]);
});

test('separates what viewers say from a Gemini summary', () => {
  const main = 'Main.\n\n- a (0:10)\n- b (0:20)';
  const split = (after: string) => splitViewers({ chatbot: 'gemini', summary: `${main}${after}` });
  assert.deepEqual(split('\n\n## Viewers\n\n- Most agree'), { main, viewers: '- Most agree' });
  assert.equal(split('\n\n- Most agree\n- Some ask').viewers, '- Most agree\n- Some ask');
  assert.equal(split('').viewers, '');
  assert.equal(splitViewers({ summary: `${main}\n\nA closing line.` }).viewers, '');
});

test('reads an overview as a main point, paragraphs and viewers', () => {
  const summary = 'The main point (0:05).\n\nFirst part (1:10) explains it.\n\nSecond part.\n\n## Viewers\n\n- Most agree';
  const { main, viewers } = splitViewers({ chatbot: 'gemini', isOverview: true, summary });
  assert.equal(viewers, '- Most agree');
  assert.deepEqual(parseOverview(main), { lead: 'The main point.', rest: 'First part (1:10) explains it.\n\nSecond part.' });
});
