const TIME = String.raw`\d{1,2}(?::\d{2}){1,2}`;
const RANGE = String.raw`${TIME}(?:\s*[-–—]\s*${TIME})?`;
const TIME_GROUP = new RegExp(String.raw`\s*[(\[]\s*(${RANGE}(?:\s*[,،;؛]\s*${RANGE})*)\s*[)\]]`, 'g');

function startTime(group: string): string {
  return group.match(new RegExp(TIME))![0].replace(/^0(?=\d)/, '');
}

export function replaceTimes(text: string, replace: (time: string) => string): string {
  return text.replace(TIME_GROUP, (_match, group: string) => replace(startTime(group)));
}

export function withoutTimes(text: string): string {
  return replaceTimes(text, () => '').replace(/\s+([.،,])/g, '$1').trim();
}

export function bestTime(text: string): string | undefined {
  const groups = [...text.matchAll(TIME_GROUP)].map(match => match[1]);
  const group = groups.find(item => /[-–—]/.test(item)) ?? groups[0];
  return group && startTime(group);
}
