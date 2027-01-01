import assert from 'node:assert/strict';
import { test } from 'node:test';
import { captionLanguages, originalTrack } from '../src/lib/captionTracks.ts';

const track = (languageCode: string, kind?: string) => ({ languageCode, kind, baseUrl: `${languageCode}-${kind ?? 'written'}` });

test('takes the language that is really spoken in a dubbed video', () => {
  const captionTracks = [track('ar', 'asr'), track('bn', 'asr'), track('en', 'asr')];
  const audioTracks = [{ audioTrackId: 'ar.10' }, { audioTrackId: 'en-US.4' }];
  assert.equal(originalTrack({ captionTracks, audioTracks, defaultAudioTrackIndex: 0 })?.languageCode, 'en');
  assert.equal(originalTrack({ captionTracks: [...captionTracks, track('en')], audioTracks })?.baseUrl, 'en-written');
});

test('follows YouTube when it names a track, and copes without audio data', () => {
  const captionTracks = [track('ar'), track('en')];
  assert.equal(originalTrack({ captionTracks, audioTracks: [{ defaultCaptionTrackIndex: 1 }] })?.languageCode, 'en');
  assert.equal(originalTrack({ captionTracks: [track('ar'), track('fr', 'asr')] })?.languageCode, 'fr');
  assert.equal(originalTrack({}), undefined);
});

test('lists the original first, then by name, with short names', () => {
  const captionTracks = [track('ar'), track('en'), track('en', 'asr'), track('de', 'asr')];
  const names = captionLanguages({ captionTracks, audioTracks: [{ defaultCaptionTrackIndex: 1 }] }, 'en', 'auto').map(language => language.name);
  assert.deepEqual(names, ['English', 'Arabic', 'English (auto)', 'German']);
});

test('follows the spoken language when only a translation was written', () => {
  const captionTracks = [{ baseUrl: 'ar', languageCode: 'ar', kind: 'asr' }, { baseUrl: 'en', languageCode: 'en' }];
  assert.equal(originalTrack({ captionTracks, audioTracks: [{ defaultCaptionTrackIndex: 1 }] })?.baseUrl, 'ar');
});
