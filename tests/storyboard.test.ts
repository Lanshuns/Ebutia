import assert from 'node:assert/strict';
import { test } from 'node:test';
import { storyboardFrame } from '../src/lib/storyboard.ts';

const SPEC = 'https://i.ytimg.com/sb/abc/storyboard3_L$L/$N.jpg?sqp=x|48#27#100#10#10#0#default#rs$a|160#90#170#5#5#5000#M$M#rs$b';

test('finds the picture of a moment in the sharpest storyboard', () => {
  assert.deepEqual(storyboardFrame(SPEC, 160), { url: 'https://i.ytimg.com/sb/abc/storyboard3_L1/M1.jpg?sqp=x&sigh=rs$b', width: 160, height: 90, left: 320, top: 90 });
  assert.equal(storyboardFrame(SPEC, 99999)?.url.includes('/M6.jpg'), true);
  assert.equal(storyboardFrame('', 5), undefined);
});
