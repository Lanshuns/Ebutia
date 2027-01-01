import { toSeconds } from './captions.ts';
import { replaceTimes } from './timeRefs.ts';

const MD_LINK = /!?\[([^\]\n]+)\]\(<?(https?:\/\/[^\s)>]+)>?(?:\s+"[^"\n]*")?\)/g;
const BARE_URL = /(^|[\s(:،]|&lt;)((?:https?:\/\/|www\.)[^\s<،؛]+|(?:[a-z\d-]+\.)+[a-z]{2,}\/[^\s<،؛]+)/gi;
const TRAILING_PUNCT = /(?:&gt;|[.,;:!?'"*_؟])+$/;
const CODE = /`([^`\n]+)`/g;
const ESCAPED = /\\([\\`*_{}[\]()#+.!~|>-])/g;
const LONGEST_LABEL = 38;
const SLOT = '\u0000';
const SLOT_REF = /\u0000(\d+)\u0000/g;

function anchor(url: string, label: string): string {
  const href = /^https?:/i.test(url) ? url : `https://${url}`;
  return `<a class="ebutia-url" dir="auto" href="${href.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function shortLabel(url: string): string {
  const label = url.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/\/$/, '');
  return label.length > LONGEST_LABEL ? `${label.slice(0, LONGEST_LABEL).replace(/&[a-z]*$/, '')}…` : label;
}

function splitTrailing(raw: string): [string, string] {
  let url = raw.replace(TRAILING_PUNCT, '');
  const opens = (url.match(/\(/g) || []).length;
  const closes = (url.match(/\)/g) || []).length;
  if (closes > opens && url.endsWith(')')) url = url.slice(0, -1);
  return [url, raw.slice(url.length)];
}

function emphasis(text: string): string {
  return text
    .replace(/\*\*\*(\S(?:.*?\S)?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(\S(?:.*?\S)?)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![\p{L}\p{N}_])__(\S(?:.*?\S)?)__(?![\p{L}\p{N}_])/gu, '<strong>$1</strong>')
    .replace(/\*(\S(?:.*?\S)?)\*/g, '<em>$1</em>')
    .replace(/(?<![\p{L}\p{N}_])_(\S(?:.*?\S)?)_(?![\p{L}\p{N}_])/gu, '<em>$1</em>')
    .replace(/~~(\S(?:.*?\S)?)~~/g, '<s>$1</s>');
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function renderInline(text: string): string {
  const slots: string[] = [];
  const stash = (html: string) => `${SLOT}${slots.push(html) - 1}${SLOT}`;

  const linked = escapeHtml(text)
    .replace(CODE, (_m, code: string) => stash(`<code>${code}</code>`))
    .replace(MD_LINK, (_m, label: string, url: string) => stash(anchor(url, /^https?:/.test(label) ? shortLabel(label) : emphasis(label))))
    .replace(BARE_URL, (_m, lead: string, raw: string) => {
      const [url, rest] = splitTrailing(raw);
      return `${lead}${stash(anchor(url, shortLabel(url)))}${rest}`;
    })
    .replace(ESCAPED, (_m, character: string) => stash(character));
  const html = replaceTimes(emphasis(linked), time => ` <a class="ebutia-time" dir="ltr" data-time="${toSeconds(time)}" href="#">${time}</a>`);
  const fillSlots = (part: string): string => part.replace(SLOT_REF, (_m, index: string) => fillSlots(slots[Number(index)]));
  return fillSlots(html);
}

const TABLE_RULE = /^\|?[\s:|-]+\|?$/;

function tableCells(line: string): string[] | null {
  if (!line.includes(' | ') && !/^\|.*\|$/.test(line)) return null;
  const cells = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim());
  return cells.length > 1 ? cells : null;
}

function renderTable(rows: string[][]): string {
  const [head, ...body] = rows.map(row => row.map(renderInline));
  const line = (row: string[], tag: string) => `<tr>${row.map(cell => `<${tag}>${cell}</${tag}>`).join('')}</tr>`;
  return `<div class="ebutia-table"><table><thead>${line(head, 'th')}</thead><tbody>${body.map(row => line(row, 'td')).join('')}</tbody></table></div>`;
}

const FENCE = /^\s*```/;
const DEEPEST_LEVEL = 3;

function listItem(indent: number, content: string, attributes = ''): string {
  const level = Math.min(Math.floor(indent / 2), DEEPEST_LEVEL);
  return `<li${attributes}${level ? ` data-level="${level}"` : ''}>${renderInline(content)}</li>`;
}

function renderLine(line: string): string {
  const trimmed = line.trim();
  const indent = line.length - line.trimStart().length;
  const heading = /^#{1,6}\s+(.*?)\s*#*$/.exec(trimmed);
  if (heading) return `<h3>${renderInline(heading[1])}</h3>`;
  if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return '<hr>';
  if (/^>\s?/.test(trimmed)) return `<blockquote>${renderInline(trimmed.replace(/^(?:>\s?)+/, ''))}</blockquote>`;
  const bullet = /^[-*•+]\s+(.*)$/.exec(trimmed);
  if (bullet) return listItem(indent, bullet[1].replace(/^\[ \] /, '☐ ').replace(/^\[x\] /i, '☑ '));
  const ordered = /^(\d{1,3})[.)]\s+(.*)$/.exec(trimmed);
  if (ordered) return listItem(indent, ordered[2], ` value="${ordered[1]}" class="ordered"`);
  return `<p>${renderInline(trimmed)}</p>`;
}

export function formatSummary(text: string): string {
  const lines = text.replaceAll(SLOT, '').split('\n').filter(line => line.trim());
  const html: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i])) {
      const end = lines.findIndex((line, index) => index > i && FENCE.test(line));
      const code = lines.slice(i + 1, end < 0 ? undefined : end);
      html.push(`<pre dir="ltr">${escapeHtml(code.join('\n'))}</pre>`);
      i += code.length + 1;
      continue;
    }
    const width = tableCells(lines[i].trim())?.length;
    const rows: string[][] = [];
    for (let j = i; j < lines.length; j++) {
      const line = lines[j].trim();
      if (TABLE_RULE.test(line) && line.includes('-')) continue;
      const cells = tableCells(line);
      if (!cells || cells.length !== width) break;
      rows.push(cells);
      i = j;
    }
    html.push(rows.length > 1 ? renderTable(rows) : renderLine(lines[i]));
  }
  return html.join('');
}
