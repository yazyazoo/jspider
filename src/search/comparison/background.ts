import {readSeasonExclusions} from '../../domain/season-filter';
import type {PageSnapshot} from '../../domain/models';
import {startGlobalSearch,getGlobalSearch,validateGlobalQuery,claimComparisonUnlock,finishComparisonUnlock,stopComparison} from '../background';
import {unlockSearchArticle} from '../article-unlock';
import {createComparisonReference} from './reference';
export async function handleComparison(message:Record<string,unknown>,sender:chrome.runtime.MessageSender):Promise<unknown>{
 const page=new URL(sender.url??'https://invalid.invalid');
 const own=new URL(chrome.runtime.getURL('sidebar.html'));
 if(page.origin!==own.origin||page.host!==own.host||page.protocol!==own.protocol||!['/sidebar.html','/search.html'].includes(page.pathname))throw new Error('Il confronto si avvia solo da JSpider.');
 if(message.action==='comparison.open'){
  if(page.pathname!=='/sidebar.html')throw new Error('Avvia il confronto dalla sidebar.');
  const query=validateGlobalQuery(message.query),keys=Array.isArray(message.keys)?message.keys.filter((key):key is string=>typeof key==='string'):[];
  const seasonExclusions=readSeasonExclusions(message.seasonExclusions);
  const reference=createComparisonReference(query,message.snapshot as PageSnapshot,keys);
  const source=reference[0]!.snapshot;
  const anchored={...query,year:query.year||source.year,...(!query.imdbId&&source.imdbId?{imdbId:source.imdbId}:{})};
  const state=await startGlobalSearch(anchored,reference);
  const params=new URLSearchParams({comparison:state.id});
  if(seasonExclusions.length)params.set('seasonExclusions',JSON.stringify(seasonExclusions));
  try{await chrome.tabs.create({url:chrome.runtime.getURL('search.html?'+params)});}
  catch(error){await stopComparison(state.id);throw error;}
  return {id:state.id};
 }
 const id=String(message.id??'');
 if(message.action==='comparison.stop'){await stopComparison(id);return getGlobalSearch(id);}
 if(message.action!=='comparison.unlock')throw new Error('Azione confronto non valida.');
 const offerId=String(message.offerId??''),claimed=await claimComparisonUnlock(id,offerId);
 if(!claimed)return getGlobalSearch(id);
 try{
  await unlockSearchArticle(id,offerId,{exact:true});
  await finishComparisonUnlock(id,offerId);
 }catch(error){await finishComparisonUnlock(id,offerId,error instanceof Error?error.message:String(error));}
 return getGlobalSearch(id);
}
