import type { MediaKind } from '../domain/models';
export interface ProwlarrConnection {
    prowlarrBaseUrl: string;
    prowlarrApiKey: string;
}
export interface ProwlarrQuery {
    title: string;
    year: string;
    mediaKind: MediaKind;
    season?: number;
    italianOnly?: boolean;
    imdbId?: string;
    tmdbId?: number;
}
export interface ProwlarrRelease {
    title: string;
    indexer: string;
    size: number | null;
    seeders: number | null;
    publishDate: string;
    infoUrl: string;
}
