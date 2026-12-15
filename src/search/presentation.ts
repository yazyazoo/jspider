import { normalizeArchiveUrl } from '../domain/archive-links';
import filecrypt from '../collectors/filecrypt/config.json';
import keeplinks from '../collectors/keeplinks/config.json';
import { resolveCollector } from '../collectors/registry';
import { normalizeLfiCryptUrl } from '../sites/laforestaincantata/lficrypt';
import type { ReleaseVariant } from '../domain/models';
import type { GlobalOffer, SiteProgress } from './contracts';
import type { GlobalRanking } from './selection';
import config from './presentation.config.json';

export type ResultView = 'site' | 'quality' | 'resolution';
export interface Presentation { view: ResultView; columns: number }
export type OfferTier = 'global' | 'site' | 'alternative';
export interface ResultGroup { id: string; name: string; offers: GlobalOffer[]; status?: SiteProgress['status']; message?: string; truncated?: boolean }

export function normalizePresentation(value: unknown): Presentation {
  const stored = value && typeof value === 'object' ? value as Partial<Presentation> : {};
  return { view: config.views.includes(String(stored.view)) ? stored.view as ResultView : config.defaultView as ResultView,
    columns: config.columns.includes(Number(stored.columns)) ? Number(stored.columns) : config.defaultColumns };
}
export function offerTier(offer: GlobalOffer, ranking: GlobalRanking): OfferTier {
  if (ranking.global.keys.includes(offer.id)) return 'global';
  return ranking.bySite[offer.siteId]?.keys.includes(offer.id) ? 'site' : 'alternative';
}
export function recommendationPosition(offer:GlobalOffer,ranking:GlobalRanking):number{
  const global=ranking.global.keys.indexOf(offer.id);
  if(global>=0)return global;
  const site=ranking.bySite[offer.siteId]?.keys.indexOf(offer.id)??-1;
  return site>=0?1_000_000+site:2_000_000;
}
function bestFirst(offers:readonly GlobalOffer[],ranking:GlobalRanking):GlobalOffer[]{
  return [...offers].sort((a,b)=>recommendationPosition(a,ranking)-recommendationPosition(b,ranking));
}
export function resultGroups(sites: readonly SiteProgress[], ranking: GlobalRanking, view: ResultView): ResultGroup[] {
  if (view === 'site') return sites.map(site => ({ id: site.siteId, name: site.siteName, offers: bestFirst(site.offers,ranking), status: site.status,
    ...(site.message ? { message: site.message } : {}), ...(site.truncated ? { truncated: true } : {}) }))
    .sort((a,b)=>(a.offers[0]?recommendationPosition(a.offers[0],ranking):Number.MAX_SAFE_INTEGER)
      -(b.offers[0]?recommendationPosition(b.offers[0],ranking):Number.MAX_SAFE_INTEGER));
  const offers = sites.flatMap(site => site.offers);
  const groups: ResultGroup[] = view === 'resolution' ? resolutionGroups(offers, ranking) : ([['global', 'Migliori globali'], ['site', 'Migliori dei singoli siti'], ['alternative', 'Altre versioni']] as const)
    .map(([id,name]) => ({ id, name, offers: bestFirst(offers.filter(offer => !offer.metadataLocked && offerTier(offer, ranking) === id),ranking) }))
    .filter(group => group.offers.length > 0);
  const locked = offers.filter(offer => offer.metadataLocked);
  if (locked.length) groups.push({ id: 'locked', name: 'Articoli da leggere', offers: locked });
  return groups;
}
function resolutionGroups(offers: GlobalOffer[], ranking: GlobalRanking): ResultGroup[] {
  const visible = offers.filter(offer => !offer.metadataLocked);
  const group = (id: string, name: string, items: GlobalOffer[]): ResultGroup => ({
    id, name, offers: bestFirst(items,ranking),
    ...(!items.length ? { message: 'Nessuna versione disponibile.' } : {}),
  });
  const other = visible.filter(offer => ![2160,1080].includes(offer.variant.technical.resolution ?? 0))
    .sort((a,b) => (b.variant.technical.resolution ?? 0) - (a.variant.technical.resolution ?? 0));
  return [
    group('resolution-2160', '4K · 2160p', visible.filter(offer => offer.variant.technical.resolution === 2160)),
    group('resolution-1080', '1080p', visible.filter(offer => offer.variant.technical.resolution === 1080)),
    ...(other.length ? [{ id: 'resolution-other', name: 'Altre risoluzioni', offers: other }] : []),
  ];
}
export function linkDeliveryLabels(variant: Pick<ReleaseVariant, 'links' | 'collectors' | 'unsupportedCollectors' | 'locked' | 'linksLoaded'>): string[] {
  const labels = new Set<string>();
  if (variant.links.some(link => normalizeArchiveUrl(link))) labels.add('Link diretti');
  if(variant.links.some(link=>normalizeArchiveUrl(link)!==null)) return [...labels];
  for (const url of [...(variant.collectors ?? []), ...(variant.unsupportedCollectors ?? [])]) {
    const interactive = resolveCollector(url);
    if (interactive) labels.add(interactive.label);
    else if (normalizeLfiCryptUrl(url)) labels.add('LFiCrypt');
    else {
      let service = '';
      try {
        const origin = new URL(url).origin;
        service = filecrypt.origins.includes(origin) ? 'Filecrypt' : keeplinks.origins.includes(origin) ? 'Keeplinks' : '';
      } catch { /* Unknown collector URL. */ }
      labels.add(service ? service + ' · formato non supportato' : 'Altro contenitore');
    }
  }
  if (!labels.size) labels.add(variant.locked || !variant.linksLoaded ? 'Tipo link da verificare · nascosti' : 'Link non disponibili');
  return [...labels];
}
