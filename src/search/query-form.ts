import { parseSearchSeason } from './season-input';
import type { GlobalQuery } from './contracts';
import type { TmdbSearchInput, TmdbSearchResult } from '../domain/tmdb';
import { parseMediaIdentifier } from '../domain/media-id';
import { candidateImdbId } from '../ui/media-id-field';
export type ResolvedSearchQuery = GlobalQuery & {
    tmdbId?: number;
};
async function resolveSearchQuery(root: Document, lookup: (input: TmdbSearchInput) => Promise<TmdbSearchResult>, sourceImdbId = ''): Promise<ResolvedSearchQuery> {
    const field = (id: string) => root.getElementById(id) as HTMLInputElement;
    const form = root.getElementById('search-form') as HTMLFormElement;
    const signature = () => JSON.stringify(['title', 'year', 'media-kind', 'season', 'profile', 'limit', 'media-id'].map(id => field(id).value));
    const before = signature(), identifier = field('media-id').value.trim();
    const selectedSeason = parseSearchSeason(field('season').value);
    field('title').required = !identifier;
    if (!identifier && !form.reportValidity())
        throw new Error('Verifica i campi della ricerca.');
    const query: ResolvedSearchQuery = { title: field('title').value.trim(), year: field('year').value.trim(), mediaKind: field('media-kind').value === 'tv' ? 'tv' : 'movie',
        profile: field('profile').value as GlobalQuery['profile'], limitMbps: Number(field('limit').value) || 0,
        ...(selectedSeason !== undefined ? { season: selectedSeason } : {}), ...(sourceImdbId ? { imdbId: sourceImdbId } : {}) };
    if (!identifier) {
        if (!query.title)
            throw new Error('Inserisci un titolo o un ID IMDb/TMDB.');
        return query;
    }
    const parsed = parseMediaIdentifier(identifier, query.mediaKind);
    delete query.imdbId;
    const resolved = await lookup({ title: '', year: '', mediaKind: query.mediaKind, mode: 'title', imdbId: '', identifier });
    if (before !== signature())
        throw new Error('Dati modificati durante la ricerca dell’ID: avvia di nuovo la ricerca.');
    if (resolved.candidates.length !== 1)
        throw new Error('L’ID non identifica un solo film o serie.');
    const candidate = resolved.candidates[0]!, imdbId = candidateImdbId(candidate) || (parsed.source === 'imdb' ? parsed.id : '');
    const previous = [field('title').value, field('year').value, field('media-kind').value];
    field('title').value = candidate.title;
    field('year').value = candidate.year;
    field('media-kind').value = candidate.mediaKind;
    if (!form.reportValidity()) {
        field('title').value = previous[0]!; field('year').value = previous[1]!; field('media-kind').value = previous[2]!;
        throw new Error('Verifica i campi della ricerca.');
    }
    return { ...query, title: candidate.title, year: candidate.year, mediaKind: candidate.mediaKind, tmdbId: candidate.id, ...(imdbId ? { imdbId } : {}) };
}
const pendingQueries = new WeakMap<Document, {
    signature: string;
    promise: Promise<ResolvedSearchQuery>;
}>();
export function readSearchQuery(root: Document, lookup: (input: TmdbSearchInput) => Promise<TmdbSearchResult>, sourceImdbId = ''): Promise<ResolvedSearchQuery> {
    if (!(root.getElementById('media-id') as HTMLInputElement).value.trim())
        return resolveSearchQuery(root, lookup, sourceImdbId);
    const signature = JSON.stringify(['title', 'year', 'media-kind', 'season', 'profile', 'limit', 'media-id'].map(id => (root.getElementById(id) as HTMLInputElement).value).concat(sourceImdbId));
    const pending = pendingQueries.get(root);
    if (pending?.signature === signature)
        return pending.promise;
    const promise = resolveSearchQuery(root, lookup, sourceImdbId).finally(() => { if (pendingQueries.get(root)?.promise === promise)
        pendingQueries.delete(root); });
    pendingQueries.set(root, { signature, promise });
    return promise;
}
