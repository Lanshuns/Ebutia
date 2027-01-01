import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textDirection } from '../src/lib/textDirection.ts';

test('keeps an Arabic answer right to left despite English names and links', () => {
  const games = '- **Alien: Isolation** [https://store.epicgames.com/p/alien-isolation](https://store.epicgames.com/p/alien-isolation)\n- **Fate/EXTRA Record**';
  assert.equal(textDirection(`${games}\n\nيثني كثيرون على جودة اللعبة وأجوائها، ويقول آخرون إنهم يمتلكونها بالفعل.`), 'rtl');
});

test('keeps English left to right, even with a few Arabic words', () => {
  assert.equal(textDirection('The speaker explains what the word كتاب means in detail.'), 'ltr');
  assert.equal(textDirection('123'), 'ltr');
});
