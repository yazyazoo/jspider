import type { ProwlarrQuery } from './contracts';
import config from './config.json';
export function buildProwlarrQuery(input: ProwlarrQuery): {
    query: string;
    type: string;
    category: number;
} {
    const title = input.title.trim();
    if (input.mediaKind !== 'movie' && input.mediaKind !== 'tv')
        throw new Error('Tipo di contenuto Prowlarr non valido.');
    if (title.length > 200 || /[{}]/.test(title))
        throw new Error('Inserisci un titolo valido.');
    if (input.year && !/^\d{4}$/.test(input.year))
        throw new Error('Anno non valido.');
    if (input.imdbId && !/^tt\d{5,12}$/.test(input.imdbId))
        throw new Error('ID IMDb non valido.');
    if (input.tmdbId !== undefined && (!Number.isSafeInteger(input.tmdbId) || input.tmdbId < 1))
        throw new Error('ID TMDB non valido.');
    if (input.season !== undefined && (!Number.isSafeInteger(input.season) || input.season < 1))
        throw new Error('Stagione non valida.');
    if (!title)
        throw new Error('Risolvi l’ID in un titolo prima di cercare su Prowlarr.');
    // Use the resolved title: ID/year tokens are not accepted by many configured indexers.
    const parts = [title];
    if (input.year)
        parts.push(input.year);
    if (input.mediaKind === 'tv' && input.season !== undefined)
        parts.push('S' + String(input.season).padStart(2, '0'));
    if (input.italianOnly) parts.push('ita');
    return { query: parts.join(' '), type: config.searchType, category: config.categories[input.mediaKind] };
}
