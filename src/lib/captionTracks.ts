const ORIGINAL_AUDIO = /\.4$/;

interface CaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
}

export interface CaptionList {
  captionTracks?: CaptionTrack[];
  audioTracks?: { audioTrackId?: string; defaultCaptionTrackIndex?: number }[];
  defaultAudioTrackIndex?: number;
}

export interface CaptionLanguage {
  name: string;
  url: string;
}

const isAutomatic = (track: CaptionTrack) => track.kind === 'asr';
const baseLanguage = (code = '') => code.split(/[-.]/)[0];

export function originalTrack({ captionTracks = [], audioTracks = [], defaultAudioTrackIndex = 0 }: CaptionList): CaptionTrack | undefined {
  const audio = audioTracks.find(track => ORIGINAL_AUDIO.test(track.audioTrackId ?? '')) ?? audioTracks[defaultAudioTrackIndex];
  const automatic = captionTracks.filter(isAutomatic);
  const heard = automatic.length === 1 ? automatic[0].languageCode : audio?.audioTrackId;
  const spoken = captionTracks.filter(track => baseLanguage(track.languageCode) === baseLanguage(heard));
  const chosen = captionTracks[audio?.defaultCaptionTrackIndex ?? -1];
  const written = spoken.includes(chosen) ? chosen : spoken.find(track => !isAutomatic(track));
  return written ?? spoken[0] ?? chosen ?? automatic[0] ?? captionTracks[0];
}

export function captionLanguages(list: CaptionList, locale: string, automatic: string): CaptionLanguage[] {
  const { captionTracks = [] } = list;
  const names = new Intl.DisplayNames(locale, { type: 'language' });
  const original = originalTrack(list);
  const languages = captionTracks.flatMap(track => {
    const { baseUrl, languageCode } = track;
    if (!baseUrl || !languageCode) return [];
    const hasWrittenTwin = isAutomatic(track) && captionTracks.some(other => other.languageCode === languageCode && !isAutomatic(other));
    const name = names.of(languageCode) ?? languageCode;
    return [{ isOriginal: track === original, name: hasWrittenTwin ? `${name} (${automatic})` : name, url: baseUrl }];
  });
  return languages
    .sort((a, b) => Number(b.isOriginal) - Number(a.isOriginal) || a.name.localeCompare(b.name, locale))
    .map(({ name, url }) => ({ name, url }));
}
