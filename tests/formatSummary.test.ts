import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatSummary } from '../src/lib/formatSummary.ts';

const plain = (html: string) => html.replace(/ (class|dir|target|rel)="[^"]*"/g, '');

test('turns every kind of link into a real one', () => {
  const steam = 'https://store.steampowered.com/app/1/';
  assert.equal(plain(formatSummary(`[LEGO](${steam})`)), `<p><a href="${steam}">LEGO</a></p>`);
  assert.equal(plain(formatSummary(`**LEGO**: ${steam}.`)), `<p><strong>LEGO</strong>: <a href="${steam}">store.steampowered.com/app/1</a>.</p>`);
  assert.equal(plain(formatSummary(`لعبة، ${steam}، مجانية`)), `<p>لعبة، <a href="${steam}">store.steampowered.com/app/1</a>، مجانية</p>`);
  assert.match(formatSummary('bit.ly/abc'), /href="https:\/\/bit\.ly\/abc"/);
  assert.match(formatSummary('<https://a.com/x?a=1&b=2>'), /href="https:\/\/a\.com\/x\?a=1&amp;b=2"/);
  assert.equal(plain(formatSummary(`[**Bold**](${steam})`)), `<p><a href="${steam}"><strong>Bold</strong></a></p>`);
});

test('never lets text become code or a dangerous link', () => {
  assert.equal(formatSummary('<img src=x onerror=alert(1)>'), '<p>&lt;img src=x onerror=alert(1)&gt;</p>');
  assert.equal(formatSummary('[x](javascript:alert(1))'), '<p>[x](javascript:alert(1))</p>');
  assert.doesNotMatch(formatSummary('[x](https://a.com/"onclick="b)'), /"onclick/);
});

test('keeps names and sums with symbols as written', () => {
  assert.equal(formatSummary('snake_case_name and 2 * 3 * 4'), '<p>snake_case_name and 2 * 3 * 4</p>');
  assert.equal(formatSummary(String.raw`5\* rating`), '<p>5* rating</p>');
});

test('formats emphasis, code and strikethrough', () => {
  assert.equal(formatSummary('***a*** **b** __c__ *d* _e_ ~~f~~ `g*h*`'), '<p><strong><em>a</em></strong> <strong>b</strong> <strong>c</strong> <em>d</em> <em>e</em> <s>f</s> <code>g*h*</code></p>');
});

test('formats headings, lists, quotes, lines, code blocks and tables', () => {
  assert.equal(formatSummary('#### Title'), '<h3>Title</h3>');
  assert.equal(formatSummary('- a\n  - b\n1. c'), '<li>a</li><li data-level="1">b</li><li value="1" class="ordered">c</li>');
  assert.equal(formatSummary('> said\n---'), '<blockquote>said</blockquote><hr>');
  assert.equal(formatSummary('```js\nif (a < b)\n```\nafter'), '<pre dir="ltr">if (a &lt; b)</pre><p>after</p>');
  assert.match(formatSummary('| a | b |\n|---|---|\n| 1 | 2 |'), /<th>a<\/th><th>b<\/th>.*<td>1<\/td><td>2<\/td>/);
});

test('keeps times as buttons, even beside a link', () => {
  assert.match(formatSummary('Point (3:59) https://a.com/b'), /data-time="239".*href="https:\/\/a\.com\/b"/);
});

test('ignores characters that could imitate its own placeholders', () => {
  assert.equal(formatSummary('\u00000\u0000 [a\u00000\u0000](https://b.co)').includes('\u0000'), false);
});
