import type { ProwlarrQuery } from './contracts';
import config from './config.json';
export function buildProwlarrQuery(input: ProwlarrQuery): {
    query: string;
    type: string;
    category: number;
} {
    const title = input.title.trim();
    const mode = input.mode ?? 'text';
    if (input.mediaKind !== 'movie' && input.mediaKind !== 'tv')
        throw new Error('Tipo di contenuto Prowlarr non valido.');
    if (title.length > 200)
        throw new Error('Inserisci un titolo valido.');
    if (input.year && !/^\d{4}$/.test(input.year))
        throw new Error('Anno non valido.');
    if (input.imdbId && !/^tt\d{5,12}$/.test(input.imdbId))
        throw new Error('ID IMDb non valido.');
    if (input.tmdbId !== undefined && (!Number.isSafeInteger(input.tmdbId) || input.tmdbId < 1))
        throw new Error('ID TMDB non valido.');
    if (input.season !== undefined && (!Number.isSafeInteger(input.season) || input.season < 1))
        throw new Error('Stagione non valida.');
    if (mode === 'imdb') {
        if (!input.imdbId) throw new Error('ID IMDb non disponibile per questo contenuto.');
        const season = input.mediaKind === 'tv' && input.season !== undefined ? `{Season:${input.season}}` : '';
        return { query: `{ImdbId:${input.imdbId}}${season}`, type: input.mediaKind === 'movie' ? 'movie' : 'tvsearch', category: config.categories[input.mediaKind] };
    }
    if (mode === 'tmdb') {
        if (input.tmdbId === undefined) throw new Error('ID TMDB non disponibile per questo contenuto.');
        const season = input.mediaKind === 'tv' && input.season !== undefined ? `{Season:${input.season}}` : '';
        return { query: `{TmdbId:${input.tmdbId}}${season}`, type: input.mediaKind === 'movie' ? 'movie' : 'tvsearch', category: config.categories[input.mediaKind] };
    }
    const manual = input.queryText?.trim();
    if (manual !== undefined && (!manual || manual.length > 200 || /[{}]/.test(manual))) throw new Error('Inserisci una ricerca Prowlarr valida.');
    if (!manual && !title) throw new Error('Risolvi l’ID in un titolo prima di cercare su Prowlarr.');
    const parts = manual ? [manual] : [title, ...(input.year ? [input.year] : [])];
    if (input.mediaKind === 'tv' && input.season !== undefined)
        parts.push('S' + String(input.season).padStart(2, '0'));
    if (input.italianOnly) parts.push('ita');
    return { query: parts.join(' '), type: config.searchType, category: config.categories[input.mediaKind] };
}
