import type {GlobalOffer,GlobalSearchState} from '../contracts';
/** Keep the chosen MediaInfo immutable; a successful reread may refresh its links. */
export function mergeReference(state:GlobalSearchState,siteId:string,offers:GlobalOffer[]):GlobalOffer[]{
 const reference=state.comparison?.reference.filter(ref=>ref.siteId===siteId)??[];
 const incoming=new Map(offers.map(offer=>[offer.id,offer]));
 const merged=new Map([...reference,...offers].map(offer=>[offer.id,offer]));
 for(const ref of reference){
  const fresh=incoming.get(ref.id);
  if(!fresh||fresh.metadataLocked||(!ref.variant.locked&&fresh.variant.locked)){merged.set(ref.id,ref);continue;}
  merged.set(ref.id,{...fresh,...ref,host:fresh.host,canThank:Boolean(fresh.canThank),metadataLocked:false,
   variant:{...fresh.variant,packageName:ref.variant.packageName,technical:ref.variant.technical,...(ref.variant.season!==undefined?{season:ref.variant.season}:{})}});
 }
 return [...merged.values()];
}
