import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyHistoryChange } from '../src/lib/historyChanges.ts';
import type { HistoryEntry } from '../src/types.ts';

const entry = (id: string, videoId: string, fields: Partial<HistoryEntry> = {}): HistoryEntry =>
  ({ id, videoId, videoTitle: 't', channelId: '', channelName: '', summary: 'old', followUps: [], createdAt: 1, ...fields });
const { id: _id, createdAt: _createdAt, followUps: _followUps, ...added } = entry('', 'v1', { summary: 'new', chatbot: 'claude' });
const turn = { question: 'q', answer: 'a', createdAt: 2 };

test('keeps one summary per video with its questions and pin', () => {
  const entries = applyHistoryChange([entry('b', 'v2'), entry('a', 'v1', { followUps: [turn], pinned: true })], { kind: 'add', entry: added }, 'x', 9);
  assert.deepEqual(entries.map(item => item.id), ['a', 'b']);
  assert.equal(entries[0].summary, 'new');
  assert.equal(entries[0].chatbot, 'claude');
  assert.deepEqual([entries[0].followUps, entries[0].pinned], [[turn], true]);
});

test('keeps starred summaries past the limit', () => {
  const old = Array.from({ length: 500 }, (_, index) => entry(`e${index}`, `old${index}`, { pinned: index === 499 }));
  const ids = applyHistoryChange(old, { kind: 'add', entry: added }, 'x', 9).map(item => item.id);
  assert.deepEqual([ids.length, ids[0], ids.at(-1)], [501, 'x', 'e499']);
});

test('puts a deleted summary back in its place', () => {
  const entries = [entry('c', 'v3', { createdAt: 3 }), entry('b', 'v2', { createdAt: 2 }), entry('a', 'v1')];
  const without = applyHistoryChange(entries, { kind: 'remove', id: 'b' }, 'x', 9);
  assert.deepEqual(applyHistoryChange(without, { kind: 'restore', entry: entries[1] }, 'x', 9), entries);
});

test('merges copies saved by older versions', () => {
  const copies = [entry('a', 'v1', { summary: '', chatbot: 'grok' }), entry('b', 'v1', { followUps: [turn] }), entry('c', 'v2'), entry('d', 'v3', { summary: '' })];
  const entries = applyHistoryChange(copies, { kind: 'mergeDuplicates' }, 'x', 9);
  assert.deepEqual(entries.map(item => [item.id, item.summary, item.followUps.length]), [['b', 'old', 1], ['c', 'old', 0]]);
});
