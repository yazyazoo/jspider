import type { PageSnapshot, ReleaseVariant } from '../domain/models';
import { matchesGlobalIdentity } from './identity';
import { ARCHIVE_HOSTS, selectArchiveLinks } from '../domain/archive-links';
import type { ThanksResult } from '../sites/contracts';
import type { GlobalOffer, GlobalSelection } from './contracts';

export function offerKey(siteId: string, articleUrl: string, key: string): string {
  return [siteId, articleUrl, key].map(encodeURIComponent).join('|');
}

export function collectionSnapshot(selection: GlobalSelection): PageSnapshot {
  return {
    siteId: 'global-search', siteName: 'Ricerca globale', sourceUrl: selection.offers[0]?.articleUrl ?? '',
    title: selection.query.title, year: selection.query.year, mediaKind: selection.query.mediaKind,
    imdbId: selection.query.imdbId ?? '', supportsThanks: true, thanksMode: 'selection',
    thanksHint: 'Conferma le versioni: vengono ringraziati soltanto gli articoli selezionati. Scegli Filestore e/o Terabytez prima del workflow.',
    variants: selection.offers.map(offer => ({
      ...offer.variant, key: offer.id, articleUrl: offer.articleUrl,
      links: selectArchiveLinks(offer.variant.links, ARCHIVE_HOSTS),
      ...(offer.host === 'absent' ? { linkError: offer.variant.linkError || 'Nessun archivio supportato disponibile: deseleziona questa versione e scegli un’alternativa.' } : {}),
    })),
  };
}

/** Repeated mirrors are one download. Partial overlaps require an explicit operator choice. */
export function uniqueArchiveOffers(offers: readonly GlobalOffer[]): GlobalOffer[] {
  const seen = new Set<string>();
  const urls = new Set<string>();
  return offers.filter(offer => {
    const links = selectArchiveLinks(offer.variant.links, ARCHIVE_HOSTS).sort();
    if (!links.length) return true;
    const signature = JSON.stringify(links);
    if (seen.has(signature)) return false;
    if (links.some(link => urls.has(link))) throw new Error('Le versioni selezionate condividono parte dei link: scegli una sola sorgente.');
    seen.add(signature);
    links.forEach(link => urls.add(link));
    return true;
  });
}

export function collectionSources(selection: GlobalSelection, variants: readonly ReleaseVariant[]) {
  return variants.map(variant => {
    const offer = selection.offers.find(offer => offer.id === variant.key);
    if (!offer) throw new Error('Provenienza della versione non disponibile: ripeti la ricerca.');
    return { key: variant.key, siteId: offer.siteId, articleUrl: offer.articleUrl, sourceVariantKey: offer.sourceKey };
  });
}

export function invalidateOffers(selection: GlobalSelection, invalid: readonly GlobalOffer[], message: string): GlobalSelection {
  const ids = new Set(invalid.map(offer => offer.id));
  return { ...selection, offers: selection.offers.map(offer => ids.has(offer.id) ? {
    ...offer, host: 'absent', variant: { ...offer.variant, links: [], linksLoaded: false, locked: true, collectors: [], linkError: message },
  } : offer) };
}

export function mergeArticleResult(selection: GlobalSelection, oldOffers: readonly GlobalOffer[], result: ThanksResult) {
  const replacements: Record<string, string[]> = {};
  const updated: GlobalOffer[] = [];
  const failed = result.thanks.failed.map(item => ({
    key: oldOffers.find(offer => offer.sourceKey === item.key)?.id ?? item.key, error: item.error,
  }));
  for (const old of oldOffers) {
    const keys = result.thanks.replacements?.[old.sourceKey] ?? [old.sourceKey];
    const fresh = result.context.variants.filter(variant => keys.includes(variant.key));
    if (!fresh.length) {
      failed.push({ key: old.id, error: 'Versione non più disponibile: ripeti la ricerca.' });
      updated.push(invalidateOffers({ ...selection, offers: [old] }, [old], 'Versione non più disponibile: ripeti la ricerca.').offers[0]!);
      continue;
    }
    if (fresh.some(variant => !matchesGlobalIdentity(selection.query, result.context, variant).matches)) {
      failed.push({ key: old.id, error: 'Identità dell’articolo cambiata: ripeti la ricerca.' });
      updated.push(invalidateOffers({ ...selection, offers: [old] }, [old], 'Identità dell’articolo cambiata: ripeti la ricerca.').offers[0]!);
      continue;
    }
    const next = fresh.map(variant => ({
      ...old, id: offerKey(old.siteId, old.articleUrl, variant.key), sourceKey: variant.key,
      snapshot: { title: result.context.title, year: result.context.year, mediaKind: result.context.mediaKind, imdbId: result.context.imdbId,
        ...((result.context.articlePublishedOn ?? old.snapshot.articlePublishedOn)
          ? { articlePublishedOn: result.context.articlePublishedOn ?? old.snapshot.articlePublishedOn } : {}) },
      variant, host: selectArchiveLinks(variant.links, ARCHIVE_HOSTS).length ? 'available' as const
        : variant.locked || variant.collectors?.length ? 'locked' as const : 'absent' as const,
    }));
    if (next.every(offer => offer.host === 'absent')) failed.push({ key: old.id, error: 'Nessun archivio supportato disponibile nella versione sbloccata.' });
    replacements[old.id] = next.map(offer => offer.id);
    updated.push(...next);
  }
  const oldIds = new Set(oldOffers.map(offer => offer.id));
  return {
    selection: { ...selection, offers: [...selection.offers.filter(offer => !oldIds.has(offer.id)), ...updated] },
    replacements, failed,
  };
}
