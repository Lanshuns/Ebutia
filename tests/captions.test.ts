import assert from 'node:assert/strict';
import { test } from 'node:test';
import { captionsToText, fitTranscript, formatTime, parseCaptions, toSeconds } from '../src/lib/captions.ts';

test('reads both caption formats', () => {
  const srv1 = '<transcript><text start="1.5" dur="2">it&amp;#39;s here</text><text start="40" dur="1">[Music]</text></transcript>';
  const srv3 = '<timedtext><body><p t="1500" d="2000"><s>it</s><s t="80">&#39;s here</s></p></body></timedtext>';
  assert.deepEqual(parseCaptions(srv1)[0], { start: 1.5, text: "it's here" });
  assert.deepEqual(parseCaptions(srv3), [{ start: 1.5, text: "it's here" }]);
});

test('groups captions into timed blocks without sound tags', () => {
  const text = captionsToText([{ start: 0, text: 'one' }, { start: 10, text: 'two' }, { start: 31, text: '[Music]' }, { start: 65, text: 'three' }]);
  assert.equal(text, '[0:00] one two\n[1:05] three');
});

test('converts times both ways', () => {
  assert.equal(formatTime(3725), '1:02:05');
  assert.equal(toSeconds('1:02:05'), 3725);
});

test('shortens a long transcript evenly so the end is still there', () => {
  const blocks = Array.from({ length: 100 }, (_, index) => `[${index}:00] ${'word '.repeat(50).trim()}`);
  const short = fitTranscript(blocks.join('\n'), 6000);
  assert.ok(short.length <= 6500);
  assert.match(short, /\[99:00\] word/);
});
