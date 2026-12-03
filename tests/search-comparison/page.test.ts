// @vitest-environment jsdom
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import markup from '../../src/search/search.html?raw';
import {parseTechnicalReport} from '../../src/domain/technical';
import type {GlobalOffer,GlobalSearchState} from '../../src/search/contracts';
import {unlockKey} from '../../src/search/comparison/targets';
let sent:Record<string,any>[],resolveUnlock:(state:GlobalSearchState)=>void,state:GlobalSearchState;
function offer(id:string,resolution:number,rate:number):GlobalOffer{return {id,siteId:'titanhd',siteName:'TitanHD',articleUrl:'https://titanhd.space/catalogo/1',sourceKey:id,snapshot:{title:'Dune',year:'2021',mediaKind:'movie',imdbId:''},host:'available',variant:{key:id,packageName:id,password:'',links:['https://terabytez.org/abcdefghijkl/'+id+'.rar'],linksLoaded:true,technical:{...parseTechnicalReport(''),resolution,codec:'H.264',videoBitrate:rate*1e6,overallBitrate:(rate+1)*1e6}}};}
beforeEach(()=>{
 vi.resetModules();sent=[];document.documentElement.innerHTML=markup;localStorage.clear();history.replaceState(null,'','?comparison=search1');
 const refs=[offer('current4k',2160,20),offer('current1080',1080,10)],hidden={...offer('hidden',0,0),siteId:'laforestaincantata',siteName:'Foresta',metadataLocked:true,canThank:true,host:'locked' as const,variant:{...offer('hidden',0,0).variant,locked:true}};
 state={id:'search1',query:{title:'Dune',year:'2021',mediaKind:'movie',profile:'4k1080',limitMbps:35},comparison:{reference:refs,attempts:{}},done:true,sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete',offers:refs},{siteId:'laforestaincantata',siteName:'Foresta',status:'complete',offers:[hidden]}]};
 vi.stubGlobal('chrome',{runtime:{getURL:(p:string)=>'chrome-extension://qa/'+p,sendMessage:vi.fn(async(m:Record<string,any>)=>{
  sent.push(m);if(m.action==='search.get')return {ok:true,data:structuredClone(state)};
  if(m.action==='comparison.unlock')return new Promise(resolve=>{resolveUnlock=next=>{state=next;resolve({ok:true,data:structuredClone(next)});};});
  if(m.action==='comparison.stop'){state.comparison!.stopped=true;return {ok:true,data:structuredClone(state)};}
  if(m.action==='search.start')return {ok:true,data:{...state,id:'newsearch',comparison:undefined,query:m.query}};
  if(m.action==='search.import')return {ok:false,error:{message:'Captured import'}};
  return {ok:true,data:{}};
 })},permissions:{contains:async()=>true,request:async()=>true}});
});
afterEach(()=>{window.dispatchEvent(new Event('pagehide'));vi.unstubAllGlobals();history.replaceState(null,'','/');});
async function loaded(){await import('../../src/search/page');await vi.waitFor(()=>expect(sent.find(m=>m.action==='comparison.unlock')).toBeDefined());}
function fresh(){const next=structuredClone(state),best=offer('better1080',1080,6);best.variant.technical.codec='HEVC';best.siteId='laforestaincantata';best.siteName='Foresta';next.sites[1]!.offers=[best];next.comparison!.attempts[unlockKey(state.sites[1]!.offers[0]!) ]={status:'done'};return next;}
it('retains sidebar selections after automatic thanks, shows refreshed upgrades in cards/table and imports only manually confirmed choices',async()=>{
 await loaded();expect(document.querySelectorAll('.offer-checkbox:checked')).toHaveLength(2);expect(document.getElementById('reference-comparison')!.hidden).toBe(false);
 expect(sent.filter(m=>m.action==='comparison.unlock')).toHaveLength(1);resolveUnlock(fresh());
 await vi.waitFor(()=>expect(document.querySelector('[data-offer-id="better1080"]')).not.toBeNull());
 expect(document.querySelectorAll('.offer-checkbox:checked')).toHaveLength(2);expect(document.querySelector<HTMLInputElement>('[data-offer-id="better1080"] input')!.checked).toBe(false);
 expect(document.querySelector('[data-comparison-status]')!.textContent).toContain('1 miglioramento');
 (document.querySelector('[data-comparison-use]') as HTMLButtonElement).click();
 expect(document.querySelector<HTMLInputElement>('[data-offer-id="better1080"] input')!.checked).toBe(true);expect(document.querySelector<HTMLInputElement>('[data-offer-id="current1080"] input')!.checked).toBe(false);
 const mode=document.getElementById('result-renderer') as HTMLSelectElement;mode.value='table';mode.dispatchEvent(new Event('change'));
 expect(document.querySelector('[data-offer-id="better1080"] .comparison-mark')!.textContent).toBe('Migliore dell’attuale');
 (document.getElementById('import-selected') as HTMLButtonElement).click();await vi.waitFor(()=>expect(sent.find(m=>m.action==='search.import')).toBeDefined());
 expect(sent.find(m=>m.action==='search.import')!.offerIds.sort()).toEqual(['better1080','current4k']);
 expect(sent.some(m=>m.action.startsWith('taskflow.'))).toBe(false);
});
it('stops future unlocks and a new normal search never inherits automatic thanks',async()=>{
 await loaded();(document.querySelector('[data-comparison-stop]') as HTMLButtonElement).click();resolveUnlock(fresh());
 await vi.waitFor(()=>expect(document.querySelector('[data-comparison-progress]')!.textContent).toContain('interrotte'));
 await vi.waitFor(()=>expect((document.getElementById('start-search') as HTMLButtonElement).disabled).toBe(false));
 (document.getElementById('search-form') as HTMLFormElement).requestSubmit();await vi.waitFor(()=>expect(sent.find(m=>m.action==='search.start')).toBeDefined());
 expect(location.search).toBe('');expect(document.getElementById('reference-comparison')!.hidden).toBe(true);expect(sent.filter(m=>m.action==='comparison.unlock')).toHaveLength(1);
});
it('shows persisted errors as partial and never automatically retries on reload',async()=>{
 state.comparison!.attempts[unlockKey(state.sites[1]!.offers[0]!) ]={status:'failed',error:'Crediti insufficienti'};
 await import('../../src/search/page');await vi.waitFor(()=>expect(document.querySelector('[data-comparison-status]')!.textContent).toContain('parziale'));
 expect(sent.some(m=>m.action==='comparison.unlock')).toBe(false);
 expect(document.querySelector('[data-comparison-errors]')!.textContent).toContain('1 letture');
});
