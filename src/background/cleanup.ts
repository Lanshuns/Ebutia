const TRANSCRIPT_INDEX = 'ebutiaTranscriptIndex';

export async function cleanOldData(): Promise<void> {
  const index: unknown = (await chrome.storage.local.get(TRANSCRIPT_INDEX))[TRANSCRIPT_INDEX];
  const transcripts = Array.isArray(index) ? index.map(videoId => `ebutiaTranscript:${videoId}`) : [];
  await chrome.storage.local.remove([TRANSCRIPT_INDEX, 'ebutiaTranscriptCache', ...transcripts]);
}
