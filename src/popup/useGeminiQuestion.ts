import { useEffect, useRef, useState } from 'react';
import { Job } from '../lib/chatbotJob';
import { resumeGemini } from '../lib/geminiPause';
import { chatText } from '../lib/history';
import { listen, send, type JobPlace } from '../lib/messages';
import { answerLanguage, chatbotPrompt, followUpRequest } from '../lib/prompts';
import { savedVideoText } from '../lib/videoTexts';
import type { HistoryEntry } from '../types';

type State = { kind: 'idle' } | { kind: 'asking'; question: string; draft?: string } | { kind: 'blocked' | 'unanswered'; question: string };

export function useGeminiQuestion(entry: HistoryEntry) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const job = useRef<Job>(undefined);

  useEffect(() => listen({ jobChanged: async ({ id, state: news, draft }) => job.current?.changed(id, news, draft) }), []);
  useEffect(() => {
    const leave = () => void send('leaveChat', null).catch(() => undefined);
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, []);

  const ask = async (question: string, place: JobPlace = 'hidden') => {
    setState({ kind: 'asking', question });
    try {
      const text = await savedVideoText(entry.videoId) ?? await send('videoText', entry.videoId);
      const prompt = chatbotPrompt(followUpRequest(chatText(entry.summary, entry.followUps), question), answerLanguage(entry.language ?? ''), text);
      job.current = new Job({ chatbot: 'gemini', prompt, purpose: { kind: 'followUp', entryId: entry.id, videoId: entry.videoId, question } }, (news, draft) => {
        if (news === 'blocked' || news === 'unanswered') setState({ kind: news, question });
        else if (news === 'answered') setState({ kind: 'idle' });
        else if (draft) setState({ kind: 'asking', question, draft });
      });
      await job.current.start(place);
    } catch {
      setState({ kind: 'unanswered', question });
    }
  };
  const askAgain = async (question: string) => {
    await resumeGemini();
    await ask(question);
  };

  return { state, ask, askAgain };
}
