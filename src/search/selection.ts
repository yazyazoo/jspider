import { ARCHIVE_HOSTS, selectArchiveLinks } from '../domain/archive-links';
import type { Recommendation } from '../domain/models';
import { recommendVersions } from '../domain/recommendations';
import type { GlobalOffer, GlobalQuery } from './contracts';

export interface GlobalRanking {
  global: Recommendation;
  bySite: Record<string, Recommendation>;
  /** Equivalent archives remain visible and manually selectable. */
  duplicateOf: Record<string, string>;
}

export interface GlobalSelectionState {
  selectedIds: string[];
  manuallyAdjusted: boolean;
}

export function isOfferSelectable(offer: GlobalOffer): boolean {
  return offer.host !== 'absent' && !offer.metadataLocked;
}

export function archiveSignature(offer: GlobalOffer): string | null {
  if(offer.host!=='available')return null;
  const links = selectArchiveLinks(offer.variant.links, ARCHIVE_HOSTS).sort();
  return links.length ? JSON.stringify(links) : null;
}

/** Rank the same technical variants as the sidebar, with globally unique keys. */
export function rankGlobalOffers(offers: readonly GlobalOffer[], query: GlobalQuery): GlobalRanking {
  const eligible = offers.filter(offer => isOfferSelectable(offer) && !offer.identityUncertain);
  const bySite: GlobalRanking['bySite'] = {};
  const years = [...new Set(eligible.map(offer => offer.snapshot.year).filter(Boolean))].sort();
  const imdbIds = new Set(eligible.map(offer => offer.snapshot.imdbId).filter(Boolean));
  if (!query.year && !query.imdbId && (years.length > 1 || imdbIds.size > 1)) {
    const empty = () => recommendVersions([], 'manual');
    for (const siteId of new Set(offers.map(offer => offer.siteId))) bySite[siteId] = empty();
    return { global: { ...empty(), notes: ['Sono presenti titoli omonimi' + (years.length > 1 ? ' (' + years.join(', ') + ')' : '') + ': indica l’anno o l’ID IMDb per le proposte automatiche.'] }, bySite, duplicateOf: {} };
  }
  const variants = (items: readonly GlobalOffer[]) => items.map(offer => ({ ...offer.variant, key: offer.id }));
  for (const siteId of new Set(offers.map(offer => offer.siteId))) {
    bySite[siteId] = recommendVersions(variants(eligible.filter(offer => offer.siteId === siteId)), query.profile, query.limitMbps);
  }
  const archives = new Map<string, string>();
  const duplicateOf: Record<string, string> = {};
  for (const offer of [...eligible].sort((left, right) => left.id.localeCompare(right.id))) {
    const signature = archiveSignature(offer);
    if (signature === null) continue;
    const previous = archives.get(signature);
    if (previous !== undefined) duplicateOf[offer.id] = previous;
    else archives.set(signature, offer.id);
  }
  const unique = eligible.filter(offer => duplicateOf[offer.id] === undefined);
  return { global: recommendVersions(variants(unique), query.profile, query.limitMbps), bySite, duplicateOf };
}

export function reconcileGlobalSelection(
  previous: GlobalSelectionState | null,
  offers: readonly GlobalOffer[],
  ranking: GlobalRanking,
): GlobalSelectionState {
  const selectable = new Set(offers.filter(isOfferSelectable).map(offer => offer.id));
  return {
    selectedIds: [...new Set(previous?.manuallyAdjusted ? previous.selectedIds : ranking.global.keys)]
      .filter(id => selectable.has(id)),
    manuallyAdjusted: previous?.manuallyAdjusted ?? false,
  };
}

export function setOfferSelected(
  previous: GlobalSelectionState,
  offers: readonly GlobalOffer[],
  id: string,
  selected: boolean,
): GlobalSelectionState {
  const available = new Set(offers.filter(isOfferSelectable).map(offer => offer.id));
  const next = new Set(previous.selectedIds.filter(key => available.has(key)));
  if (selected && available.has(id)) next.add(id);
  else next.delete(id);
  return { selectedIds: [...next], manuallyAdjusted: true };
}
