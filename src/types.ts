export type ChatbotKey = 'gemini' | 'chatgpt' | 'grok' | 'perplexity' | 'mistral' | 'claude';
export type Source = 'youtube' | 'gemini';
type IfUnavailable = 'ask' | 'gemini';
export type SidePanel = 'videos' | 'comments' | 'description' | 'chapters' | 'ebutia';
export type Detail = 'brief' | 'standard' | 'detailed' | 'custom';
export type TextSize = 'small' | 'medium' | 'large';
export type Theme = 'system' | 'light' | 'dark';

export interface Channel {
  id?: string;
  handle?: string;
  name: string;
}

export interface ChannelRule {
  id: string;
  channel: Channel;
  prompt: string;
  language: string;
  enabled: boolean;
}

export interface Settings {
  enabled: boolean;
  summarizeWith: Source;
  ifUnavailable: IfUnavailable;
  language: string;
  rules: ChannelRule[];
  detail: Detail;
  customPrompt: string;
  thumbnailButton: boolean;
  playerButton: boolean;
  railButton: boolean;
  sidePanel: SidePanel;
  hideVideos: boolean;
  skipMusic: boolean;
  replaceMenus: boolean;
  autoChapters: boolean;
  autoSummarize: boolean;
  startAfter: number;
  includeComments: boolean;
  textSize: TextSize;
  showContinue: boolean;
  showOptions: boolean;
  showSwitched: boolean;
  saveToGemini: boolean;
}

export interface FollowUp {
  question: string;
  answer: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  videoId: string;
  videoTitle: string;
  channelId: string;
  channelName: string;
  question?: string;
  summary: string;
  followUps: FollowUp[];
  createdAt: number;
  language?: string;
  pinned?: boolean;
  customTitle?: string;
  isCustom?: boolean;
  isOverview?: boolean;
  chatbot?: string;
  chatUrl?: string;
}

export interface Chapter {
  start: number;
  title: string;
  image?: string;
}
