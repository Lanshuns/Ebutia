import config from '../../config.json';
import type { ChatbotKey } from '../types';

export interface Chatbot {
  key: ChatbotKey;
  name: string;
  baseUrl: string;
  hosts: string[];
  transcriptLimit?: number;
  chatPath?: string;
  input: string[];
  sendButton: string[];
  account?: string;
  privateChat?: { button: string; on: string; newChat: string };
  answer?: string;
  answerDone?: string;
  answerSkips?: string[];
}

export const CHATBOTS = Object.entries(config.chatbots).map(([key, chatbot]) => ({ ...chatbot, key })) as Chatbot[];

export function getChatbot(key: string | undefined): Chatbot | undefined {
  return CHATBOTS.find(chatbot => chatbot.key === key);
}

export function chatbotForHost(host: string): Chatbot | undefined {
  return CHATBOTS.find(chatbot => chatbot.hosts.some(known => host === known || host.endsWith(`.${known}`)));
}

export function chatbotOrigin({ baseUrl }: Chatbot): string {
  return `${new URL(baseUrl).origin}/*`;
}

export function chatbotName(key: string): string {
  return getChatbot(key)?.name ?? key;
}

export function chatbotIcon(key: string): string {
  return chrome.runtime.getURL(`public/icons/chatbots/${key}.png`);
}
