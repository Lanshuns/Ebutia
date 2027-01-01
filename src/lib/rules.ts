import type { Channel, ChannelRule } from '../types';

export function parseChannel(input: string): Channel | null {
  const text = input.trim();
  if (!text) return null;
  const id = text.match(/(?:channel\/)?(UC[\w-]{20,})/)?.[1];
  if (id) return { id, name: '' };
  const handle = text.match(/@([\p{L}\p{N}_.-]+)/u)?.[1];
  if (handle) return { handle: handle.toLowerCase(), name: `@${handle}` };
  return { name: text };
}

export function channelLabel(channel: Channel): string {
  return channel.name || (channel.handle ? `@${channel.handle}` : channel.id ?? '');
}

function sameName(a: string, b: string): boolean {
  return !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function ruleForChannel(rules: ChannelRule[], channel: Channel): ChannelRule | undefined {
  const byId = channel.id && rules.find(rule => rule.channel.id === channel.id);
  const byHandle = channel.handle && rules.find(rule => rule.channel.handle === channel.handle);
  return byId || byHandle || rules.find(rule => sameName(rule.channel.name, channel.name));
}

export function activeRule(rules: ChannelRule[], channel: Channel): ChannelRule | undefined {
  return ruleForChannel(rules.filter(rule => rule.enabled && (rule.prompt.trim() || rule.language)), channel);
}

export function needsHandle(rules: ChannelRule[]): boolean {
  return rules.some(rule => rule.enabled && rule.channel.handle && !rule.channel.id);
}

export function saveRule(rules: ChannelRule[], saved: ChannelRule): ChannelRule[] {
  const isEmpty = !saved.prompt.trim() && !saved.language;
  if (isEmpty) return rules.filter(rule => rule.id !== saved.id);
  return rules.some(rule => rule.id === saved.id)
    ? rules.map(rule => rule.id === saved.id ? saved : rule)
    : [...rules, saved];
}

export function newRule(channel: Channel): ChannelRule {
  return { id: crypto.randomUUID(), channel, prompt: '', language: '', enabled: true };
}
