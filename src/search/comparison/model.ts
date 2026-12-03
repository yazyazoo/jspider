import {equivalentVideoBitrate,totalBitrate,videoBitrate} from '../../domain/video-comparison';
import type {GlobalOffer,GlobalSearchState} from '../contracts';
import {archiveSignature,isOfferSelectable} from '../selection';
import {needsComparisonRead,withinReferenceScope} from './targets';
export interface ComparisonAnalysis { marks:Record<string,string>; improvedIds:string[]; suggestedIds:string[]; complete:boolean; slots:{label:string;current:GlobalOffer[];best:GlobalOffer|null}[] }
export const comparisonSlot=(offer:GlobalOffer):string=>JSON.stringify([offer.variant.season??null,offer.variant.technical.resolution]);
const known=(offer:GlobalOffer)=>!offer.identityUncertain&&!offer.metadataLocked&&Boolean(offer.variant.technical.resolution&&videoBitrate(offer.variant.technical));
export function analyzeComparison(state:GlobalSearchState):ComparisonAnalysis {
 const reference=state.comparison?.reference??[], offers=state.sites.flatMap(site=>site.offers);
 const result:ComparisonAnalysis={marks:{},improvedIds:[],suggestedIds:[],slots:[],complete:state.done&&state.sites.every(site=>['complete','empty'].includes(site.status)&&!site.truncated)};
 const cap=state.query.limitMbps;
 const withinCap=(offer:GlobalOffer)=>!cap||Boolean(totalBitrate(offer.variant.technical)&&totalBitrate(offer.variant.technical)<=cap*1e6);
 const signatures=new Set(reference.map(archiveSignature).filter(Boolean));
 for(const offer of offers){
  if(reference.some(ref=>ref.id===offer.id)){result.marks[offer.id]='Attuale';continue;}
  if(!withinReferenceScope(reference,offer)){result.marks[offer.id]='Fuori confronto';if(needsComparisonRead(state,offer))result.complete=false;continue;}
  if(!known(offer)){result.marks[offer.id]='Non confrontabile';result.complete=false;continue;}
  if(cap&&!totalBitrate(offer.variant.technical)){result.marks[offer.id]='Totale non disponibile';result.complete=false;continue;}
  if(!withinCap(offer)){result.marks[offer.id]='Oltre soglia';continue;}
  const signature=archiveSignature(offer);
  if(signature&&signatures.has(signature)){result.marks[offer.id]='Stessi archivi';continue;}
  const current=reference.filter(ref=>comparisonSlot(ref)===comparisonSlot(offer));
  if(!current.every(known)){result.marks[offer.id]='Non confrontabile';result.complete=false;continue;}
  const score=Math.max(...current.map(ref=>equivalentVideoBitrate(ref.variant.technical)));
  const candidate=equivalentVideoBitrate(offer.variant.technical);
  result.marks[offer.id]=candidate>score?'Migliore dell’attuale':candidate===score?'Equivalente':'Inferiore';
 }
 for(const key of new Set(reference.map(comparisonSlot))){
  const current=reference.filter(ref=>comparisonSlot(ref)===key), first=current[0]!;
  if(!current.every(known))result.complete=false;
  const best=offers.filter(offer=>comparisonSlot(offer)===key&&result.marks[offer.id]==='Migliore dell’attuale'&&isOfferSelectable(offer))
   .sort((a,b)=>equivalentVideoBitrate(b.variant.technical)-equivalentVideoBitrate(a.variant.technical)||a.id.localeCompare(b.id))[0]??null;
  if(best){result.improvedIds.push(best.id);result.suggestedIds.push(best.id);}
  else result.suggestedIds.push(...current.filter(isOfferSelectable).map(ref=>ref.id));
  const season=first.variant.season;
  result.slots.push({label:(season!==undefined?'S'+String(season).padStart(2,'0')+' · ':'')+(first.variant.technical.resolution?first.variant.technical.resolution+'p':'Risoluzione non nota'),current,best});
 }
 return result;
}
