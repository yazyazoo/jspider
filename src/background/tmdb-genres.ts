import type { MediaKind } from '../domain/models';
import type { TmdbRequest, TmdbSearchResult } from '../domain/tmdb';

export class TmdbGenreCatalog {
  private readonly catalogs = new Map<MediaKind, Promise<ReadonlyMap<number, string>>>();

  load(kind: MediaKind, request: TmdbRequest): Promise<ReadonlyMap<number, string>> {
    const cached = this.catalogs.get(kind);
    if (cached) return cached;
    const pending = Promise.resolve().then(() => request('/genre/' + kind + '/list', { language: 'it-IT' }))
      .then(raw => {
        const genres = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>).genres : null;
        if (!Array.isArray(genres)) throw new Error('Catalogo generi TMDB non valido.');
        const names = new Map<number, string>();
        for (const value of genres) {
          if (value === null || typeof value !== 'object') continue;
          const { id, name } = value as Record<string, unknown>;
          if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0 && typeof name === 'string' && name.trim()) {
            names.set(id, name.trim());
          }
        }
        return names;
      })
      .catch(() => {
        this.catalogs.delete(kind);
        return new Map<number, string>();
      });
    this.catalogs.set(kind, pending);
    return pending;
  }
}

export function withTmdbGenres(result: TmdbSearchResult, catalog: ReadonlyMap<number, string>): TmdbSearchResult {
  return {
    ...result,
    candidates: result.candidates.map(candidate => ({
      ...candidate,
      genres: [...new Set((candidate.genreIds ?? []).flatMap(id => catalog.get(id) ?? []))],
    })),
  };
}
