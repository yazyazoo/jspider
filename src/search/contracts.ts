import type { PageSnapshot, ReleaseVariant, RecommendationProfile } from '../domain/models';
export interface GlobalQuery { title: string; year: string; mediaKind: 'movie' | 'tv'; season?: number; imdbId?: string; profile: RecommendationProfile; limitMbps: number }
export type HostAvailability = 'available' | 'locked' | 'absent';
export interface GlobalOffer { metadataLocked?: boolean; canThank?: boolean; thanksHint?: string; identityUncertain?: boolean; id: string; siteId: string; siteName: string; articleUrl: string; sourceKey: string; snapshot: Pick<PageSnapshot, 'title' | 'year' | 'mediaKind' | 'imdbId'>; variant: ReleaseVariant; host: HostAvailability }
export interface SiteSearchResult { siteId: string; siteName: string; status: 'complete' | 'empty' | 'error' | 'authentication-required'; offers: GlobalOffer[]; message?: string; truncated?: boolean }
export interface SiteProgress { siteId: string; siteName: string; status: 'queued' | 'searching' | 'analyzing' | SiteSearchResult['status']; offers: GlobalOffer[]; message?: string; truncated?: boolean }
export interface GlobalSearchState { id: string; query: GlobalQuery; sites: SiteProgress[]; done: boolean }
export interface GlobalSelection { id: string; query: GlobalQuery; offers: GlobalOffer[] }
export interface ReadDocument { document: Document; url: string }
export type DocumentReader = (url: string) => Promise<ReadDocument>;
