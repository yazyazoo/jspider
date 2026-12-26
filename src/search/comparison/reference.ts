import type {PageSnapshot} from '../../domain/models';
import {siteModules} from '../../sites/registry';
import type {GlobalOffer,GlobalQuery} from '../contracts';
import {offersFromSnapshot} from '../offers';
/** Selected releases are copied once, never serialized into the page URL. */
export function createComparisonReference(query:GlobalQuery,snapshot:PageSnapshot,keys:string[]):GlobalOffer[]{
 const article=siteModules.find(site=>site.definition.siteId===snapshot?.siteId)?.article;
 if(!article||!article.matches(snapshot.sourceUrl)||!Array.isArray(snapshot.variants)||!keys.length)throw new Error('Seleziona le versioni della scheda da confrontare.');
 const reference=snapshot.variants.flatMap(variant=>{
  if(!keys.includes(variant.key))return [];
  const url=variant.articleUrl??snapshot.sourceUrl;
  if(!article.matches(url))return [];
  return offersFromSnapshot(query,{...snapshot,variants:[variant]},article.normalizeUrl(url),'',true);
 });
 if(reference.length!==new Set(keys).size)throw new Error('Il titolo o le versioni selezionate non corrispondono alla scheda. Rileggi la pagina.');
 const hasMediaInfo=(ref:GlobalOffer)=>[ref.variant.technical.videoBitrate,ref.variant.technical.overallBitrate,ref.variant.technical.videoBytes,ref.variant.technical.totalBytes,ref.variant.technical.duration,ref.variant.technical.width]
  .some(value=>typeof value==='number'&&Number.isFinite(value)&&value>0);
 if(reference.some(ref=>ref.metadataLocked||!ref.variant.technical.resolution||!hasMediaInfo(ref)))throw new Error('Carica prima le versioni e i MediaInfo della scheda, poi seleziona quelle da confrontare.');
 return structuredClone(reference);
}
