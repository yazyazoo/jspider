import type { MediaKind } from '../domain/models';
import { identityFromLabel } from '../domain/release-identity';
import config from './video-scope.config.json';

export const isNonVideoPath = (path: string): boolean =>
  config.nonVideoPaths.some(prefix => path.toLowerCase().startsWith(prefix));

export const hasVideoReport = (text: string): boolean =>
  /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(text);

export const isEpisodicTitle = (label: string): boolean =>
  identityFromLabel(label, 'tv').seasons.length > 0
  || /\b(?:docuserie|miniserie|serie\s*tv|programmi?\s*tv)\b/i.test(label);

export const hasVideoReleaseHint = (label: string): boolean =>
  /\.(?:mkv|mp4|avi|m2ts|ts|vob|webm)\b|\b(?:web[ .-]?dl|web[ .-]?rip|blu[ .-]?ray|b[dr]rip|dvd(?:rip|scr|[ -]?[59])?|hdtv|pdtv|vhsrip|remux|untouched|[xh][ .-]?26[45]|hevc|xvid|divx|(?:360|480|540|576|720|1080|1440|2160)[pi]|4k|full\s*hd)\b/i.test(label);

export function videoMediaKind(label: string, preferred: MediaKind | null, knownVideo: boolean, report: boolean): MediaKind {
  if (!knownVideo && !report) throw new Error('Categoria o contenuto non video: libri, software e contenuti solo audio non sono supportati.');
  return isEpisodicTitle(label) ? 'tv' : preferred ?? 'movie';
}
