import type { SeerrRequestItem } from './contracts';

export function buildSeerrSearchUrl(baseUrl: string, item: SeerrRequestItem): string {
  const destination = new URL(baseUrl);
  if (destination.protocol !== 'chrome-extension:' || !destination.pathname.endsWith('/search.html')) {
    throw new Error('Destinazione della Ricerca globale non valida.');
  }
  const title = item.title.trim();
  if (!title || title.length > 200) throw new Error('Il titolo Seer non è valido.');
  if (!Number.isSafeInteger(item.tmdbId) || item.tmdbId <= 0) throw new Error('ID TMDB Seer non valido.');
  if (item.mediaKind !== 'movie' && item.mediaKind !== 'tv') throw new Error('Il tipo Seer non è valido.');
  if (item.year && !/^\d{4}$/.test(item.year)) throw new Error('L’anno Seer non è valido.');
  destination.search = '';
  destination.hash = '';
  destination.searchParams.set('title', title);
  destination.searchParams.set('year', item.year);
  destination.searchParams.set('mediaKind', item.mediaKind);
  destination.searchParams.set('tmdbId', String(item.tmdbId));
  return destination.href;
}

