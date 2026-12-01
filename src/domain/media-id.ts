import type { MediaKind } from './models';
import config from './media-id.config.json';

export type MediaIdentifier = { source: 'imdb'; id: string }
  | { source: 'tmdb'; id: number; mediaKind: MediaKind };

function tmdbIdentifier(id: string, kind: string): MediaIdentifier {
  const number = Number(id);
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(number)) throw new Error('ID TMDB non valido.');
  if (kind !== 'movie' && kind !== 'tv') throw new Error('Per un numero TMDB seleziona Film o Serie TV, oppure incolla il link completo.');
  return { source: 'tmdb', id: number, mediaKind: kind };
}
export function parseMediaIdentifier(value: string, kind: string): MediaIdentifier {
  const text = value.trim();
  if (/^tt\d{5,12}$/i.test(text)) return { source: 'imdb', id: text.toLowerCase() };
  if (/^\d+$/.test(text)) return tmdbIdentifier(text, kind);
  try {
    const url = new URL(text);
    if (!config.protocols.includes(url.protocol) || url.username || url.password || url.port) throw new Error();
    if (config.imdbHosts.includes(url.hostname)) {
      const match = url.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?title\/(tt\d{5,12})(?:\/|$)/i);
      if (match) return { source: 'imdb', id: match[1]!.toLowerCase() };
    }
    if (config.tmdbHosts.includes(url.hostname)) {
      const match = url.pathname.match(/^\/(movie|tv)\/([1-9]\d*)(?:[-/]|$)/i);
      if (match) return tmdbIdentifier(match[2]!, match[1]!.toLowerCase());
    }
  } catch { /* Invalid identifiers never become arbitrary request destinations. */ }
  throw new Error('Inserisci un ID IMDb (tt…), un numero TMDB o un link completo al film o alla serie.');
}
