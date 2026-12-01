import { parseMediaIdentifier } from './media-id';
import type { MediaKind } from './models';

export interface TmdbCandidate {
  id: number;
  mediaKind: MediaKind;
  title: string;
  year: string;
  overview: string;
  poster: string;
  voteAverage: number | null;
  voteCount: number;
  url: string;
  imdbUrl: string;
  genreIds?: number[];
  genres?: readonly string[];
}

export interface TmdbSearchInput {
  title: string;
  year: string;
  mediaKind: MediaKind;
  imdbId: string;
  mode: 'auto' | 'title';
  identifier?: string;
}

export type TmdbRequest = (
  path: string,
  params: Record<string, unknown>,
) => Promise<unknown>;

export interface TmdbSearchResult {
  method: 'imdb' | 'tmdb' | 'title';
  candidates: TmdbCandidate[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function candidate(value: unknown, mediaKind: MediaKind, imdbUrl = ''): TmdbCandidate | null {
  if (!isRecord(value) || !Number.isSafeInteger(value.id) || Number(value.id) <= 0) return null;
  const title = String(value.title ?? value.name ?? '');
  const date = String(value.release_date ?? value.first_air_date ?? '');
  const posterPath = typeof value.poster_path === 'string' && /^\/[A-Za-z0-9._-]+$/.test(value.poster_path)
    ? value.poster_path : '';
  const voteAverage = typeof value.vote_average === 'number'
    && Number.isFinite(value.vote_average) && value.vote_average >= 0 && value.vote_average <= 10
    ? value.vote_average : null;
  const voteCount = Number.isSafeInteger(value.vote_count) && Number(value.vote_count) >= 0
    ? Number(value.vote_count) : 0;
  return {
    id: Number(value.id), mediaKind, title, year: date.slice(0, 4),
    overview: String(value.overview ?? ''),
    poster: posterPath ? `https://image.tmdb.org/t/p/w185${posterPath}` : '',
    voteAverage, voteCount,
    url: `https://www.themoviedb.org/${mediaKind}/${String(value.id)}`,
    imdbUrl,
    ...(Array.isArray(value.genre_ids) ? {
      genreIds: [...new Set(value.genre_ids.filter((id): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0))],
    } : {}),
  };
}

function imdbSearchUrl(item: Pick<TmdbCandidate, 'title' | 'year'>, fallbackYear: string): string {
  const url = new URL('https://www.imdb.com/find/');
  url.searchParams.set('q', [item.title, item.year || fallbackYear].filter(Boolean).join(' '));
  url.searchParams.set('s', 'tt');
  return url.toString();
}

function arrayField(value: unknown, key: string): unknown[] {
  return isRecord(value) && Array.isArray(value[key]) ? value[key] : [];
}

async function fillMissingEnglishOverviews(
  candidates: TmdbCandidate[],
  request: TmdbRequest,
): Promise<TmdbCandidate[]> {
  return Promise.all(candidates.map(async (item) => {
    if (item.overview.trim()) return item;
    try {
      const details = await request(`/${item.mediaKind}/${item.id}`, { language: 'en-US' });
      const overview = isRecord(details) && typeof details.overview === 'string'
        ? details.overview.trim() : '';
      return overview ? { ...item, overview } : item;
    } catch {
      return item;
    }
  }));
}


export async function resolveMediaIdentifier(value: string, kind: string, request: TmdbRequest): Promise<TmdbSearchResult> {
  const identifier = parseMediaIdentifier(value, kind);
  let candidates: TmdbCandidate[];
  if (identifier.source === 'imdb') {
    const found = await request('/find/' + identifier.id, { external_source: 'imdb_id', language: 'it-IT' });
    candidates = (['movie', 'tv'] as const).flatMap(mediaKind => arrayField(found, mediaKind + '_results')
      .map(item => candidate(item, mediaKind, 'https://www.imdb.com/title/' + identifier.id + '/'))
      .filter((item): item is TmdbCandidate => item !== null));
  } else {
    const details = await request('/' + identifier.mediaKind + '/' + identifier.id, { language: 'it-IT', append_to_response: 'external_ids' });
    if (!isRecord(details) || details.id !== identifier.id) throw new Error('Dettagli TMDB non validi per l’ID richiesto.');
    const external = isRecord(details.external_ids) ? details.external_ids : {};
    const imdbId = typeof details.imdb_id === 'string' ? details.imdb_id : external.imdb_id;
    const imdbUrl = typeof imdbId === 'string' && /^tt\d{5,12}$/.test(imdbId) ? 'https://www.imdb.com/title/' + imdbId + '/' : '';
    const genres = Array.isArray(details.genres) ? details.genres : [];
    const normalized = candidate({ ...details, genre_ids: genres.flatMap(genre => isRecord(genre) ? [genre.id] : []) }, identifier.mediaKind, imdbUrl);
    candidates = normalized ? [{ ...normalized, imdbUrl: imdbUrl || imdbSearchUrl(normalized, '') }] : [];
  }
  if (!candidates.length || !candidates[0]!.title.trim()) throw new Error('Nessun film o serie trovato per questo ID.');
  if (candidates.length !== 1) throw new Error('ID con più corrispondenze: verifica l’identificativo.');
  return { method: identifier.source, candidates: await fillMissingEnglishOverviews(candidates, request) };
}

export async function searchTmdb(
  input: TmdbSearchInput,
  request: TmdbRequest,
): Promise<TmdbSearchResult> {
  if (input.identifier !== undefined && typeof input.identifier !== 'string') throw new Error('Identificativo non valido.');
  if (input.identifier?.trim()) return resolveMediaIdentifier(input.identifier, input.mediaKind, request);
  const title = input.title.trim();
  const year = input.year.trim();
  if (!title || title.length > 200) throw new Error('Inserisci un titolo di massimo 200 caratteri.');
  if (year && !/^\d{4}$/.test(year)) throw new Error('Inserisci un anno di quattro cifre oppure lascialo vuoto.');

  if (input.mode === 'auto' && /^tt\d+$/.test(input.imdbId)) {
    const found = await request(`/find/${input.imdbId}`, {
      external_source: 'imdb_id', language: 'it-IT',
    });
    const key = input.mediaKind === 'movie' ? 'movie_results' : 'tv_results';
    const candidates = arrayField(found, key)
      .map((item) => candidate(
        item,
        input.mediaKind,
        `https://www.imdb.com/title/${input.imdbId}/`,
      ))
      .filter((item): item is TmdbCandidate => item !== null);
    if (candidates.length === 1) {
      return { method: 'imdb', candidates: await fillMissingEnglishOverviews(candidates, request) };
    }
  }

  const params: Record<string, unknown> = {
    query: title, language: 'it-IT', page: 1, include_adult: false,
  };
  if (year) params[input.mediaKind === 'tv' ? 'first_air_date_year' : 'year'] = year;
  let found = await request(`/search/${input.mediaKind}`, params);
  if (input.mediaKind === 'tv' && year && arrayField(found, 'results').length === 0) {
    const relaxedParams = { ...params };
    delete relaxedParams.first_air_date_year;
    found = await request('/search/tv', relaxedParams);
  }
  const candidates = arrayField(found, 'results')
    .map((item) => candidate(item, input.mediaKind))
    .filter((item): item is TmdbCandidate => item !== null)
    .slice(0, 10)
    .map((item) => ({ ...item, imdbUrl: imdbSearchUrl(item, year) }));
  return { method: 'title', candidates: await fillMissingEnglishOverviews(candidates, request) };
}

