import type { MediaKind } from '../domain/models';
export interface ProwlarrConnection {
    prowlarrBaseUrl: string;
    prowlarrApiKey: string;
}
export interface ProwlarrQuery {
    title: string;
    year: string;
    queryText?: string;
    mode?: 'text' | 'imdb' | 'tmdb';
    mediaKind: MediaKind;
    season?: number;
    italianOnly?: boolean;
    imdbId?: string;
    tmdbId?: number;
}
export interface ProwlarrGrabReference {
    guid: string;
    indexerId: number;
}
export interface ProwlarrRelease {
    grab?: ProwlarrGrabReference;
    downloadPath?: string;
    title: string;
    indexer: string;
    size: number | null;
    seeders: number | null;
    publishDate: string;
    infoUrl: string;
}
