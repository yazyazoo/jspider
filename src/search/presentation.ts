import { normalizeArchiveUrl } from '../domain/archive-links';
import filecrypt from '../collectors/filecrypt/config.json';
import keeplinks from '../collectors/keeplinks/config.json';
import { resolveCollector } from '../collectors/registry';
import { normalizeLfiCryptUrl } from '../sites/laforestaincantata/lficrypt';
import type { ReleaseVariant } from '../domain/models';
import type { GlobalOffer, SiteProgress } from './contracts';
import type { GlobalRanking } from './selection';
import config from './presentation.config.json';

export type ResultView = 'site' | 'quality';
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
export function resultGroups(sites: readonly SiteProgress[], ranking: GlobalRanking, view: ResultView): ResultGroup[] {
  if (view === 'site') return sites.map(site => ({ id: site.siteId, name: site.siteName, offers: site.offers, status: site.status,
    ...(site.message ? { message: site.message } : {}), ...(site.truncated ? { truncated: true } : {}) }));
  const offers = sites.flatMap(site => site.offers);
  const groups: ResultGroup[] = ([['global', 'Migliori globali'], ['site', 'Migliori dei singoli siti'], ['alternative', 'Altre versioni']] as const)
    .map(([id,name]) => ({ id, name, offers: offers.filter(offer => !offer.metadataLocked && offerTier(offer, ranking) === id) }))
    .filter(group => group.offers.length > 0);
  const locked = offers.filter(offer => offer.metadataLocked);
  if (locked.length) groups.push({ id: 'locked', name: 'Articoli da leggere', offers: locked });
  return groups;
}
export function linkDeliveryLabels(variant: Pick<ReleaseVariant, 'links' | 'collectors' | 'unsupportedCollectors' | 'locked' | 'linksLoaded'>): string[] {
  const labels = new Set<string>();
  if (variant.links.some(link => normalizeArchiveUrl(link))) labels.add('Link diretti');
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
