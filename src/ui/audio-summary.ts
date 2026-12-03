import type { AudioTrack } from '../domain/models';
export function formatAudioTrack(track: AudioTrack): string {
    const language = /^(?:italian|italiano|ita|it)$/i.test(track.language) ? 'ITA' : /^(?:english|inglese|eng|en)$/i.test(track.language) ? 'ENG' : track.language;
    return [language || 'Lingua —', track.codec || 'Formato —', track.channels ? track.channels + ' ch' : '', track.bitrate ? (track.bitrate / 1000).toLocaleString('it-IT', { maximumFractionDigits: 0 }) + ' kb/s' : ''].filter(Boolean).join(' · ');
}
