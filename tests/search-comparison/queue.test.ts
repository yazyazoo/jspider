import {describe,it,expect,vi} from 'vitest';
import {ComparisonQueue} from '../../src/search/comparison/queue';
import {parseTechnicalReport} from '../../src/domain/technical';
import type {GlobalOffer,GlobalSearchState} from '../../src/search/contracts';
import {unlockKey} from '../../src/search/comparison/targets';
function fixture():GlobalSearchState{
 const ref:GlobalOffer={id:'ref',siteId:'titanhd',siteName:'Titan',sourceKey:'r',articleUrl:'https://titanhd.space/catalogo/1',snapshot:{title:'Dune',year:'2021',mediaKind:'movie',imdbId:''},host:'available',variant:{key:'r',packageName:'Dune',password:'',links:[],linksLoaded:true,technical:{...parseTechnicalReport(''),resolution:1080,videoBitrate:10e6}}};
 const hidden=(id:string)=>({...ref,id,sourceKey:id,metadataLocked:true,canThank:true,host:'locked' as const,variant:{...ref.variant,key:id,locked:true,technical:parseTechnicalReport('')}});
 return {id:'x',query:{title:'Dune',year:'2021',mediaKind:'movie',profile:'4k1080',limitMbps:0},comparison:{reference:[ref],attempts:{}},done:true,sites:[{siteId:'titanhd',siteName:'Titan',status:'complete',offers:[ref,hidden('a'),hidden('b')]}]};
}
const settle=async()=>{for(let i=0;i<60;i++)await Promise.resolve();};
describe('comparison automatic MediaInfo queue',()=>{
 it('serializes every unlock, updates proposals after each response and leaves normal search read-only',async()=>{
  const state=fixture();let complete!:(state:GlobalSearchState)=>void;const onState=vi.fn(),busy=vi.fn();
  const run=vi.fn(async(_id:string,offerId:string)=>{if(offerId==='a')return new Promise<GlobalSearchState>(resolve=>{complete=resolve;});const next=structuredClone(state);for(const offer of next.sites[0]!.offers)if(offer.id!=='ref')next.comparison!.attempts[unlockKey(offer)]={status:'done'};return next;});
  const queue=new ComparisonQueue({run,onState,onBusy:busy,onError:vi.fn()});
  queue.update(state);queue.update(state);expect(run).toHaveBeenCalledTimes(1);expect(run).toHaveBeenCalledWith('x','a');
  const next=structuredClone(state);next.comparison!.attempts[unlockKey(next.sites[0]!.offers[1]!)]={status:'done'};complete(next);await settle();
  expect(run.mock.calls.map(call=>call[1])).toEqual(['a','b']);expect(onState).toHaveBeenCalledTimes(2);expect(busy).toHaveBeenLastCalledWith(null);
  delete state.comparison;queue.update(state);expect(run).toHaveBeenCalledTimes(2);
 });
 it('never retries transport failures, and disposal prevents starting the next target',async()=>{
  const state=fixture(),run=vi.fn().mockRejectedValue(new Error('Canale chiuso')),onError=vi.fn();
  const queue=new ComparisonQueue({run,onState:vi.fn(),onBusy:vi.fn(),onError});queue.update(state);await settle();queue.update(state);await settle();
  expect(run.mock.calls.map(call=>call[1])).toEqual(['a','b']);expect(onError).toHaveBeenCalledTimes(2);
  let done!:(state:GlobalSearchState)=>void;const pending=vi.fn(()=>new Promise<GlobalSearchState>(resolve=>{done=resolve;}));
  const other=new ComparisonQueue({run:pending,onState:vi.fn(),onBusy:vi.fn(),onError:vi.fn()});other.update(state);other.dispose();done(state);await settle();expect(pending).toHaveBeenCalledTimes(1);
 });
 it('does not spin while an uncertain action belongs to another page',async()=>{
  const state=fixture(),run=vi.fn(async()=>{const next=structuredClone(state);next.comparison!.attempts[unlockKey(next.sites[0]!.offers[1]!)]={status:'running'};return next;});
  const queue=new ComparisonQueue({run,onState:vi.fn(),onBusy:vi.fn(),onError:vi.fn()});queue.update(state);await settle();expect(run).toHaveBeenCalledTimes(1);
 });
});
