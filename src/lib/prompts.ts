import type { ChannelRule, Detail, Settings } from '../types';
import { CHAPTERS_QUESTION } from './chapterText.ts';

export const SAME_AS_VIDEO = 'Same as transcript';

const SUMMARY = 'Summarize this video. Write one sentence with its main point, then 4 to 7 key points as a bulleted list, in the order they appear in the video. End each point with the time it starts, like (3:42).';
const BRIEF = 'Summarize this video briefly. Write one sentence with its main point, then its 3 most important points as a bulleted list, one short sentence each, in the order they appear in the video. End each point with the time it starts, like (3:42).';
const DETAILED = 'Summarize this video in detail. Write one sentence with its main point, then 8 to 12 key points as a bulleted list, in the order they appear in the video. Give each point two or three sentences with the facts, numbers and examples the video gives. End each point with the time it starts, like (3:42).';
const OVERVIEW = 'Summarize this video for someone who has not opened it. Write one sentence with its main point, then 2 short paragraphs of two or three sentences each: what it covers, then what it concludes. Keep it quick to read and leave the small details out. No bullets or headings. Where it helps, put the time a part starts inside the sentence, like (3:42).';
const VIEWERS = 'After that, add a heading for what viewers say, then 2 or 3 short bullets from the top comments: what most agree on, then what they question or add. Leave times out of these bullets.';
const NO_SPEECH = 'This video has no spoken transcript. Work out what it most likely covers from its title, description and comments, say clearly that the summary is inferred from them, and leave out the times.';
const ANSWER_MARK = '▸';
const ANSWER_FORMAT = `Reply with the answer only, in full sentences, and begin it with the symbol ${ANSWER_MARK}`;
const SURELY_AN_ANSWER = 200;
const PROMPTS: Record<Detail, string> = { brief: BRIEF, standard: SUMMARY, detailed: DETAILED, custom: SUMMARY };

export function isDefaultPrompt(prompt: string): boolean {
  return prompt === OVERVIEW || Object.values(PROMPTS).includes(prompt);
}

export function isBriefPrompt(prompt: string): boolean {
  return prompt === BRIEF;
}

export function withViewersNote(prompt: string): string {
  return `${prompt}\n${VIEWERS}`;
}

export function languageRequest(language: string): string {
  if (!language) return '';
  return language === SAME_AS_VIDEO ? 'Write everything in the language spoken in the video.' : `Write everything in ${language}.`;
}

export function chaptersRequest(language: string): string {
  return `${CHAPTERS_QUESTION} Write the titles in ${language === SAME_AS_VIDEO ? 'the language spoken in the video' : language}.`;
}

export function answerLanguage(language: string): string {
  const fallback = language && language !== SAME_AS_VIDEO ? ` If neither is clear, use ${language}.` : '';
  return `If the last question asks for a language, answer in that language. Otherwise answer in the language that question is written in.${fallback}`;
}

export interface SummaryRequest {
  prompt: string;
  language: string;
  rule?: ChannelRule;
  isOverview: boolean;
}

export function summaryRequest(settings: Settings, rule: ChannelRule | undefined, youtubeLanguage: string, isVideoOpen: boolean): SummaryRequest {
  const language = rule?.language || settings.language || youtubeLanguage;
  const ownPrompt = settings.detail === 'custom' ? settings.customPrompt.trim() : '';
  const prompt = rule?.prompt.trim() || (isVideoOpen ? ownPrompt || PROMPTS[settings.detail] : OVERVIEW);
  return { prompt, language, rule, isOverview: prompt === OVERVIEW };
}

export function withLanguage(question: string, languageNote: string): string {
  return [question, languageNote].filter(Boolean).join('\n\n');
}

export interface VideoText {
  title: string;
  channel: string;
  description: string;
  transcript: string;
  comments: string[];
}

export function followUpRequest(chat: string, question: string): string {
  return `Answer the last question about this video. ${ANSWER_FORMAT}.\n\nThe conversation so far:\n${chat}\n\nThe last question: ${question}`;
}

export function withoutPromotion(reply: string): string {
  return reply.replace(/\n+\*[^\n]*$/, note => /^\(.*\bGoogle\b.*\)$/.test(note.replace(/\*/g, '').trim()) ? '' : note);
}

export function readFollowUp(reply: string): string | undefined {
  const isAnswer = reply.includes(ANSWER_MARK) || reply.length >= SURELY_AN_ANSWER;
  return isAnswer ? reply.replace(ANSWER_MARK, '').trim() || undefined : undefined;
}

function videoSections({ title, channel, description, transcript, comments }: VideoText): string[] {
  return [
    `Title: ${title}\nChannel: ${channel}`,
    description.trim() && `Description:\n${description.trim()}`,
    comments.length ? `Top comments:\n${comments.join('\n')}` : '',
    transcript && `Transcript:\n${transcript}`,
  ].filter((section): section is string => !!section);
}

export function chatbotPrompt(instructions: string, languageNote: string, video: VideoText): string {
  const extras = [
    video.transcript ? '' : NO_SPEECH,
    languageNote,
  ].filter(Boolean);
  return [[instructions, ...extras].join('\n'), ...videoSections(video)].join('\n\n');
}

export function viewersQuestion(question: string, comments: string[]): string {
  return comments.length ? `Top comments on this video:\n${comments.join('\n')}\n\n${question}` : question;
}
