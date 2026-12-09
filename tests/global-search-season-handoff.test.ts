// @vitest-environment jsdom
import {confirmGlobalTitle} from './helpers/global-title';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import markup from '../src/search/search.html?raw';
import type {GlobalOffer,GlobalQuery,GlobalSearchState} from '../src/search/contracts';
import {parseTechnicalReport} from '../src/domain/technical';
let sent:Record<string,any>[],live:GlobalOffer[];let comparison=false;
const query:GlobalQuery={title:'Series',year:'2025',mediaKind:'tv',profile:'4k1080',limitMbps:0};
function offers(season:number):GlobalOffer[]{return [2160,1080].map(resolution=>{const id='S0'+season+'-'+resolution;return {id,sourceKey:id,siteId:'titanhd',siteName:'TitanHD',articleUrl:'https://titanhd.space/catalogo/1',snapshot:{title:'Series',year:'2025',mediaKind:'tv',imdbId:''},host:'available',variant:{key:id,packageName:id,password:'',links:['https://terabytez.org/abcdefghijkl/'+id+'.rar'],linksLoaded:true,season,technical:{...parseTechnicalReport(''),resolution,codec:'HEVC',videoBitrate:6e6,overallBitrate:7e6}}};});}
function state():GlobalSearchState{return {id:'search1',query,done:true,sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete',offers:live}],...(comparison?{comparison:{reference:live.filter(offer=>offer.variant.season===2),attempts:{}}}:{})};}
beforeEach(()=>{
 vi.resetModules();sent=[];comparison=false;live=[...offers(1),...offers(2)];live[3]!.canThank=true;
 document.documentElement.innerHTML=markup;localStorage.clear();history.replaceState(null,'','/');
 vi.stubGlobal('chrome',{runtime:{getURL:(p:string)=>'chrome-extension://qa/'+p,sendMessage:vi.fn(async(m:Record<string,any>)=>{
  sent.push(m);if(m.action==='search.start'||m.action==='search.get')return {ok:true,data:structuredClone(state())};
  if(m.action==='search.unlock'){live[3]!.canThank=false;live.push(...offers(3));return {ok:true,data:structuredClone(state())};}
  if(m.action==='search.import')return {ok:false,error:{message:'Captured import'}};
  return {ok:true,data:{}};
 })},permissions:{contains:async()=>true,request:async()=>true}});
});
afterEach(()=>{window.dispatchEvent(new Event('pagehide'));vi.unstubAllGlobals();history.replaceState(null,'','/');});
async function boot(mode:'normal'|'comparison'){
 comparison=mode==='comparison';const params=new URLSearchParams(comparison?{comparison:'search1'}:{title:'Series',year:'2025',mediaKind:'tv'});
 params.set('seasonExclusions',JSON.stringify([1]));history.replaceState(null,'','?'+params);await import('../src/search/page');
 if(!comparison){await confirmGlobalTitle();(document.getElementById('start-search') as HTMLButtonElement).click();}
 await vi.waitFor(()=>expect(document.querySelectorAll('#season-filter input')).toHaveLength(2));
}
it.each(['normal','comparison'] as const)('restores sidebar season flags in %s search and keeps them after article unlock/import',async mode=>{
 await boot(mode);expect(document.querySelector<HTMLInputElement>('#season-filter [data-season="1"]')!.checked).toBe(false);expect(document.querySelector<HTMLInputElement>('#season-filter [data-season="2"]')!.checked).toBe(true);
 expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(2);expect(document.getElementById('sites')!.textContent).not.toContain('S01-');
 document.querySelector<HTMLButtonElement>('[data-offer-id="S02-1080"] .unlock-article')!.click();
 await vi.waitFor(()=>expect(document.querySelectorAll('#season-filter input')).toHaveLength(3));
 expect(document.querySelector<HTMLInputElement>('#season-filter [data-season="1"]')!.checked).toBe(false);expect(document.querySelector<HTMLInputElement>('#season-filter [data-season="3"]')!.checked).toBe(true);
 (document.getElementById('import-selected') as HTMLButtonElement).click();await vi.waitFor(()=>expect(sent.find(m=>m.action==='search.import')).toBeDefined());expect(sent.find(m=>m.action==='search.import')!.offerIds.some((id:string)=>id.startsWith('S01-'))).toBe(false);
});
it('resets inherited sidebar exclusions only when a new search is explicitly launched',async()=>{
 await boot('normal');expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(2);
 (document.getElementById('start-search') as HTMLButtonElement).click();await vi.waitFor(()=>expect(sent.filter(m=>m.action==='search.start')).toHaveLength(2));
 await vi.waitFor(()=>expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(4));
 expect(document.querySelectorAll('#season-filter input:checked')).toHaveLength(2);expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(4);
});

it('refuses malformed transferred filters before starting searches or automatic thanks',async()=>{
 history.replaceState(null,'','?comparison=search1&seasonExclusions=%5B%22invalid%22%5D');await import('../src/search/page');
 expect(document.getElementById('page-error')!.textContent).toContain('Filtro stagioni');
 expect(sent.some(m=>['search.get','search.start','comparison.unlock'].includes(m.action))).toBe(false);
});
