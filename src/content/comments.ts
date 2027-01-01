import { findAll } from '../lib/jsonSearch';
import { innertube } from './innertube';

const MAX_COMMENTS = 20;
const MAX_LENGTH = 300;

interface CommentEntity {
  properties?: { content?: { content?: string }; replyLevel?: number };
  toolbar?: { likeCountNotliked?: string };
}

interface CommentSection {
  sectionIdentifier?: string;
}

function toLine({ properties, toolbar }: CommentEntity): string {
  const text = (properties?.content?.content ?? '').replace(/\s+/g, ' ').trim();
  if (!text || properties?.replyLevel) return '';
  const short = text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
  const likes = toolbar?.likeCountNotliked?.trim();
  return likes && likes !== '0' ? `- (${likes} likes) ${short}` : `- ${short}`;
}

async function loadComments(videoId: string): Promise<string[]> {
  const page = await innertube('next', 'WEB', { videoId });
  const section = findAll<CommentSection>(page, 'itemSectionRenderer').find(item => item.sectionIdentifier === 'comment-item-section');
  const [command] = findAll<{ token?: string }>(section, 'continuationCommand');
  if (!command?.token) return [];
  const comments = await innertube('next', 'WEB', { continuation: command.token });
  return findAll<CommentEntity>(comments, 'commentEntityPayload').map(toLine).filter(Boolean).slice(0, MAX_COMMENTS);
}

export function topComments(videoId: string): Promise<string[]> {
  return loadComments(videoId).catch(() => []);
}
