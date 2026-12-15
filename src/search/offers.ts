import {identityFromLabel} from '../domain/release-identity';
import { ARCHIVE_HOSTS, selectArchiveLinks } from '../domain/archive-links';
import type { PageSnapshot, ReleaseVariant } from '../domain/models';
import type { GlobalOffer, GlobalQuery, HostAvailability } from './contracts';
import { matchesGlobalIdentity } from './identity';

export function hostAvailability(variant: ReleaseVariant): HostAvailability {
  if (selectArchiveLinks(variant.links, ARCHIVE_HOSTS).length) return 'available';
  return variant.locked || !variant.linksLoaded || Boolean(variant.collectors?.length) ? 'locked' : 'absent';
}
export function offersFromSnapshot(query: GlobalQuery, snapshot: PageSnapshot, articleUrl: string, body = '', includeAbsent = false): GlobalOffer[] {
  const titleAliases=[...new Set([...(snapshot.titleAliases??[]),...identityFromLabel(snapshot.title,snapshot.mediaKind||query.mediaKind,body,snapshot.imdbId).aliases])];
  const verifiedSnapshot={...snapshot,titleAliases};
  return snapshot.variants.flatMap(variant => {
    const identity = matchesGlobalIdentity(query, verifiedSnapshot, variant);
    const host = hostAvailability(variant);
    if (!identity.matches || (host === 'absent' && !includeAbsent)) return [];
    const canThank = snapshot.supportsThanks && Boolean(variant.locked);
    const technical = variant.technical;
    const hasMetrics = [technical.duration, technical.videoBitrate, technical.overallBitrate,
      technical.totalBytes, technical.videoBytes, technical.width].some(value => value !== null && value > 0);
    const metadataLocked = canThank && (snapshot.thanksMode === 'unlock-container' || !hasMetrics);
    return [{
      id: [snapshot.siteId, articleUrl, variant.key].map(encodeURIComponent).join('|'),
      siteId: snapshot.siteId, siteName: snapshot.siteName, articleUrl, sourceKey: variant.key,
      snapshot: { titleAliases, title: snapshot.title, year: snapshot.year, mediaKind: snapshot.mediaKind, imdbId: snapshot.imdbId,
        ...(snapshot.articlePublishedOn ? { articlePublishedOn: snapshot.articlePublishedOn } : {}) },
      variant: { ...variant, articleUrl }, host,
      ...(identity.provisional ? { identityUncertain: true } : {}),
      ...(canThank ? { canThank: true, thanksHint: snapshot.thanksHint } : {}),
      ...(metadataLocked ? { metadataLocked: true } : {}),
    }];
  });
}
