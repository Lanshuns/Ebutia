import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chaptersFromAnswer, coversVideo, parseChapters } from '../src/lib/chapterText.ts';

test('reads chapters from YouTube and from a one-line answer', () => {
  const bullets = '*   0:00 Energy Drinks\n*   9:52 Supplements\n*   1:10:56 Consoles, Shipping';
  const expected = [{ start: 0, title: 'Energy Drinks' }, { start: 592, title: 'Supplements' }, { start: 4256, title: 'Consoles, Shipping' }];
  assert.deepEqual(parseChapters(bullets), expected);
  assert.deepEqual(chaptersFromAnswer('0:00 Energy Drinks 9:52 Supplements 1:10:56 Consoles, Shipping'), expected);
});

test('ignores a description with only a couple of times', () => {
  assert.deepEqual(parseChapters('Watch from 1:20 on\nMore at 3:00'), []);
});

test('rejects chapters that stop early in a long video', () => {
  assert.equal(coversVideo([{ start: 0, title: 'a' }, { start: 300, title: 'b' }], 7200), false);
});
