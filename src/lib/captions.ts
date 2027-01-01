export interface Caption {
  start: number;
  text: string;
}

const LINE = /<(?:text start|p t)="([\d.]+)"[^>]*>([\s\S]*?)<\/(?:text|p)>/g;
const SOUND_TAG = /\[(?:music|laughter|applause|\s*__\s*)\]/gi;
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const BLOCK_SECONDS = 30;

function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (whole, decimal, hex, name) => {
    if (decimal) return String.fromCodePoint(Number(decimal));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return ENTITIES[name] ?? whole;
  });
}

export function parseCaptions(xml: string): Caption[] {
  const inMilliseconds = xml.includes('<p t=');
  const captions: Caption[] = [];
  for (const [, start, body] of xml.matchAll(LINE)) {
    const text = decodeEntities(decodeEntities(body.replace(/<[^>]+>/g, ''))).replace(/\s+/g, ' ').trim();
    if (text) captions.push({ start: inMilliseconds ? Number(start) / 1000 : Number(start), text });
  }
  return captions;
}

export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const rest = String(whole % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

export function toSeconds(time: string): number {
  return time.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

export function joinCaptions(captions: Caption[], seconds: number): Caption[] {
  const blocks: { start: number; words: string[] }[] = [];
  for (const { start, text } of captions) {
    const spoken = text.replace(SOUND_TAG, ' ').replace(/\s+/g, ' ').trim();
    if (!spoken) continue;
    const block = blocks[blocks.length - 1];
    if (block && start - block.start < seconds) block.words.push(spoken);
    else blocks.push({ start, words: [spoken] });
  }
  return blocks.map(({ start, words }) => ({ start, text: words.join(' ') }));
}

export function captionsToText(captions: Caption[]): string {
  return joinCaptions(captions, BLOCK_SECONDS).map(({ start, text }) => `[${formatTime(start)}] ${text}`).join('\n');
}

export function fitTranscript(transcript: string, limit: number): string {
  if (transcript.length <= limit) return transcript;
  const share = limit / transcript.length;
  return transcript.split('\n').map(block => {
    const words = block.split(' ');
    return words.slice(0, Math.max(2, Math.floor(words.length * share))).join(' ');
  }).join('\n');
}
