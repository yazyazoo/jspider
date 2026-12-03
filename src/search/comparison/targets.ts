import type {PageSnapshot, ReleaseVariant} from '../../domain/models';
import {videoBitrate,totalBitrate} from '../../domain/video-comparison';
import type {GlobalOffer,GlobalQuery,GlobalSearchState} from '../contracts';
import {matchesGlobalIdentity} from '../identity';
export const unlockKey=(offer:GlobalOffer):string=>JSON.stringify([offer.siteId,offer.articleUrl,offer.sourceKey]);
/** Unknown seasons may hide behind an exact-title container; missing title/year is never an automatic match. */
export function exactArticleIdentity(query:GlobalQuery,snapshot:Pick<PageSnapshot,'title'|'titleAliases'|'year'|'mediaKind'|'imdbId'>,variant:ReleaseVariant):boolean {
 return snapshot.mediaKind===query.mediaKind && matchesGlobalIdentity(query,snapshot,variant).matches
  && Boolean((query.imdbId && query.imdbId===snapshot.imdbId)||(query.year && query.year===snapshot.year));
}
export function withinReferenceScope(reference:readonly GlobalOffer[],offer:GlobalOffer):boolean {
 return reference.some(ref=>(ref.variant.season??null)===(offer.variant.season??null)
  && (ref.variant.technical.resolution===offer.variant.technical.resolution));
}
export function needsComparisonRead(state:GlobalSearchState,offer:GlobalOffer):boolean {
 const reference=state.comparison?.reference;if(!reference?.length)return false;
 const unknownSeason=state.query.mediaKind==='tv' && offer.variant.season===undefined;
 const sameSeason=unknownSeason||reference.some(ref=>(ref.variant.season??null)===(offer.variant.season??null));
 const sameResolution=offer.metadataLocked||!offer.variant.technical.resolution||reference.some(ref=>ref.variant.technical.resolution===offer.variant.technical.resolution);
 return sameSeason && sameResolution && Boolean(offer.metadataLocked||!offer.variant.technical.resolution||!videoBitrate(offer.variant.technical)||(state.query.limitMbps>0&&!totalBitrate(offer.variant.technical)));
}
export function canAutoUnlock(state:GlobalSearchState,offer:GlobalOffer):boolean {
 if(state.comparison?.stopped||!needsComparisonRead(state,offer)||!offer.canThank||!offer.variant.locked||!exactArticleIdentity(state.query,offer.snapshot,offer.variant))return false;
 if(state.comparison!.attempts[unlockKey(offer)])return false;
 const site=state.sites.find(site=>site.siteId===offer.siteId);
 return !site || ['complete','empty'].includes(site.status);
}
