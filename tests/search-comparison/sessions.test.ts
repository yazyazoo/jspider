import {describe,it,expect} from 'vitest';
import {SearchSessions,type StoredSearchSession} from '../../src/search/background';
import type {GlobalOffer,GlobalQuery,SiteSearchResult} from '../../src/search/contracts';
import {parseTechnicalReport} from '../../src/domain/technical';
import {unlockKey} from '../../src/search/comparison/targets';
const query:GlobalQuery={title:'Dune',year:'2021',mediaKind:'movie',profile:'4k1080',limitMbps:0};
const reference:GlobalOffer={id:'ref',siteId:'one',siteName:'One',articleUrl:'https://titanhd.space/catalogo/1',sourceKey:'r',snapshot:{title:'Dune',year:'2021',mediaKind:'movie',imdbId:''},host:'available',variant:{key:'r',packageName:'Dune',password:'',links:['https://terabytez.org/abcdefghijkl/Dune.rar'],linksLoaded:true,technical:{...parseTechnicalReport(''),resolution:1080,videoBitrate:10e6}}};
const locked:GlobalOffer={...reference,id:'hidden',sourceKey:'hidden',canThank:true,metadataLocked:true,host:'locked',variant:{...reference.variant,key:'hidden',locked:true,technical:parseTechnicalReport('')}};
const settle=async()=>{for(let i=0;i<100;i++)await Promise.resolve();};
function setup(){
 const records=new Map<string,StoredSearchSession>();let finish!:(value:SiteSearchResult)=>void;
 const job=new Promise<SiteSearchResult>(resolve=>{finish=resolve;});
 const ports={sites:[{siteId:'one',siteName:'One'}],parallelSites:1,siteTimeoutMs:5000,sessionLifetimeMs:10000,now:()=>1,createId:()=> 'session',read:async(id:string)=>structuredClone(records.get(id)),write:async(record:StoredSearchSession)=>{records.set(record.state.id,structuredClone(record));},runSite:async()=>job};
 return {records,ports,sessions:new SearchSessions(ports),finish};
}
describe('comparison search persistence',()=>{
 it('keeps reference selectable after empty/error site results and cancellation',async()=>{
  const {sessions,finish}=setup();const initial=await sessions.start(query,[reference]);
  expect(initial.comparison?.reference).toEqual([reference]);expect(initial.sites[0]?.offers).toEqual([reference]);
  finish({siteId:'one',siteName:'One',status:'error',offers:[],message:'Rete'});await settle();
  expect((await sessions.get(initial.id))?.sites[0]?.offers).toEqual([reference]);
  await sessions.cancel(initial.id);expect((await sessions.get(initial.id))?.sites[0]?.offers).toEqual([reference]);
 });
 it('atomically claims one automatic action, never repeats failed attempts and leaves normal searches read-only',async()=>{
  const {sessions,finish}=setup();const initial=await sessions.start(query,[reference]);finish({siteId:'one',siteName:'One',status:'complete',offers:[locked]});await settle();
  const claims=await Promise.all([sessions.claimComparisonUnlock(initial.id,locked.id),sessions.claimComparisonUnlock(initial.id,locked.id)]);
  expect(claims.filter(Boolean)).toHaveLength(1);
  await sessions.finishComparisonUnlock(initial.id,locked.id,'Rete incerta');
  expect(await sessions.claimComparisonUnlock(initial.id,locked.id)).toBeNull();
  expect((await sessions.get(initial.id))?.comparison?.attempts[unlockKey(locked)]).toEqual({status:'failed',error:'Rete incerta'});
  const normal=setup();const plain=await normal.sessions.start(query);normal.finish({siteId:'one',siteName:'One',status:'complete',offers:[locked]});await settle();
  expect(await normal.sessions.claimComparisonUnlock(plain.id,locked.id)).toBeNull();
 });
 it('marks orphaned running claims uncertain on restart without reissuing thanks, and stop persists',async()=>{
  const {sessions,finish,ports}=setup();const initial=await sessions.start(query,[reference]);finish({siteId:'one',siteName:'One',status:'complete',offers:[locked]});await settle();
  await sessions.claimComparisonUnlock(initial.id,locked.id);
  const restarted=new SearchSessions(ports),fresh=await restarted.get(initial.id);
  expect(fresh?.comparison?.attempts[unlockKey(locked)]?.status).toBe('failed');
  await restarted.stopComparison(initial.id);expect((await restarted.get(initial.id))?.comparison?.stopped).toBe(true);
  expect(await restarted.claimComparisonUnlock(initial.id,locked.id)).toBeNull();
 });
});
