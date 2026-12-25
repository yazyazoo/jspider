import type { PageSnapshot, ReleaseVariant, RecommendationProfile } from '../domain/models';
import type { FollowDeliveryPath, FollowSourceSelection } from '../domain/tcs-follow-sources';
import type { CollectorId } from '../collectors/registry';
export interface GlobalQuery { title: string; year: string; searchText?: string; mediaKind: 'movie' | 'tv'; season?: number; imdbId?: string; profile: RecommendationProfile; limitMbps: number }
export type HostAvailability = 'available' | 'locked' | 'absent';
export interface GlobalOffer { metadataLocked?: boolean; canThank?: boolean; thanksHint?: string; identityUncertain?: boolean; deliveryPath?: FollowDeliveryPath; manualCollector?: Exclude<CollectorId, 'controlc'>; id: string; siteId: string; siteName: string; articleUrl: string; sourceKey: string; snapshot: Pick<PageSnapshot, 'title' | 'titleAliases' | 'year' | 'mediaKind' | 'imdbId' | 'articlePublishedOn'>; variant: ReleaseVariant; host: HostAvailability }
export interface SiteSearchResult { siteId: string; siteName: string; status: 'complete' | 'empty' | 'error' | 'authentication-required'; offers: GlobalOffer[]; message?: string; truncated?: boolean }
export interface SiteProgress { siteId: string; siteName: string; status: 'queued' | 'searching' | 'analyzing' | SiteSearchResult['status']; offers: GlobalOffer[]; message?: string; truncated?: boolean }
export interface ComparisonAttempt { status: 'running' | 'done' | 'failed'; error?: string }
export interface SearchComparison { stopped?: boolean; reference: GlobalOffer[]; attempts: Record<string, ComparisonAttempt> }
export interface GlobalSearchState { comparison?: SearchComparison; id: string; query: GlobalQuery; sites: SiteProgress[]; done: boolean }
export interface GlobalSelection { id: string; query: GlobalQuery; offers: GlobalOffer[] }
export interface ReadDocument { document: Document; url: string }
export type DocumentReader = (url: string) => Promise<ReadDocument>;
export type GlobalFollowSelection = FollowSourceSelection;
