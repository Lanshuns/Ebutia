import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchInText, searchHistory } from '../src/lib/search.ts';
import type { HistoryEntry } from '../src/types.ts';

const entry = (videoTitle: string, summary: string): HistoryEntry =>
  ({ id: videoTitle, videoId: 'v', videoTitle, channelId: '', channelName: 'TED', summary, followUps: [], createdAt: 1 });
const sleep = entry('Sleep', 'Matt Walker says that rest helps and **caffeine** hurts memory.');

test('finds words inside the summary and shows where', () => {
  assert.deepEqual(searchHistory([sleep, entry('Work', 'Plan the day.')], 'caffeine'), [sleep]);
  assert.equal(matchInText(sleep, 'caffeine'), '… that rest helps and caffeine hurts memory.');
});

test('shows no extra line when the title already explains the result', () => {
  assert.equal(matchInText(sleep, 'sleep ted'), undefined);
  assert.equal(matchInText(sleep, ''), undefined);
});

test('finds Arabic words written with other letter forms', () => {
  assert.equal(matchInText(entry('فيديو', 'يشرح أهميّة النوم'), 'اهمية'), 'يشرح أهميّة النوم');
});
