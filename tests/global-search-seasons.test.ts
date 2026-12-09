// @vitest-environment jsdom
import {confirmGlobalTitle} from './helpers/global-title';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import markup from '../src/search/search.html?raw';
import {parseTechnicalReport} from '../src/domain/technical';
import type {GlobalOffer,GlobalQuery} from '../src/search/contracts';
let sent:Record<string,any>[]=[];
let liveOffers:GlobalOffer[]=[];
const offer=(id:string,season:number,resolution:number):GlobalOffer=>({id,siteId:'titanhd',siteName:'TitanHD',articleUrl:'https://titanhd.space/catalogo/1',sourceKey:id,snapshot:{title:'Series',year:'2025',mediaKind:'tv',imdbId:''},host:'available',variant:{key:id,packageName:id,password:'',links:['https://terabytez.org/abcdefghijkl/'+id+'.rar'],linksLoaded:true,season,technical:{...parseTechnicalReport('',resolution+'p HEVC'),resolution,codec:'HEVC',videoBitrate:6e6,overallBitrate:7e6}}});
beforeEach(async()=>{
 vi.resetModules();sent=[];document.documentElement.innerHTML=markup;localStorage.clear();
 liveOffers=[offer('S01-4k',1,2160),offer('S01-1080',1,1080),offer('S02-4k',2,2160),offer('S02-1080',2,1080)];liveOffers[3]!.canThank=true;
 const state=(query:GlobalQuery)=>({id:'search1',query,done:true,sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete',offers:liveOffers}]});
 vi.stubGlobal('chrome',{runtime:{getURL:(p:string)=>'chrome-extension://qa/'+p,sendMessage:vi.fn(async(m:Record<string,any>)=>{sent.push(m);if(m.action==='search.start')return {ok:true,data:state(m.query)};if(m.action==='search.unlock'){liveOffers[3]!.canThank=false;liveOffers.push(offer('S03-4k',3,2160),offer('S03-1080',3,1080));const query=sent.find(x=>x.action==='search.start')!.query;return {ok:true,data:state(query)};}if(m.action==='search.import')return {ok:false,error:{message:'Captured import'}};return {ok:true,data:{}};})},permissions:{contains:async()=>true,request:async()=>true}});
 await import('../src/search/page');(document.getElementById('title') as HTMLInputElement).value='Series';(document.getElementById('year') as HTMLInputElement).value='2025';(document.getElementById('media-kind') as HTMLSelectElement).value='tv';
 await confirmGlobalTitle();(document.getElementById('start-search') as HTMLButtonElement).click();await vi.waitFor(()=>expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(4));
});
afterEach(()=>{window.dispatchEvent(new Event('pagehide'));vi.unstubAllGlobals();});
it('filters ranking, both renderers and final import with one shared season scope',async()=>{
 expect(document.querySelectorAll('#season-filter input:checked')).toHaveLength(2);
 const box=document.querySelector<HTMLInputElement>('#season-filter [data-season="1"]')!;box.click();
 expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(2);expect(document.getElementById('sites')!.textContent).not.toContain('S01-');
 expect(document.querySelectorAll('.offer-checkbox:checked')).toHaveLength(2);
 const mode=document.getElementById('result-renderer') as HTMLSelectElement;mode.value='table';mode.dispatchEvent(new Event('change'));
 expect(document.querySelectorAll('.comparison-table tbody tr')).toHaveLength(2);expect(document.getElementById('sites')!.textContent).not.toContain('S01-');
 (document.getElementById('import-selected') as HTMLButtonElement).click();await vi.waitFor(()=>expect(sent.find(m=>m.action==='search.import')).toBeDefined());
 expect(sent.find(m=>m.action==='search.import')!.offerIds.sort()).toEqual(['S02-1080','S02-4k']);
});
it('disables import when all seasons are excluded and restores automatic choices with Tutte',()=>{
 for(const season of ['1','2'])document.querySelector<HTMLInputElement>('#season-filter [data-season="'+season+'"]')!.click();
 expect((document.getElementById('import-selected') as HTMLButtonElement).disabled).toBe(true);expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(0);
 document.querySelector<HTMLButtonElement>('#season-filter button')!.click();expect(document.querySelectorAll('.offer-checkbox:checked')).toHaveLength(4);
});

it('retains exclusions on thanks and enables progressively discovered seasons',async()=>{
 document.querySelector<HTMLInputElement>('#season-filter [data-season="1"]')!.click();
 document.querySelector<HTMLButtonElement>('[data-offer-id="S02-1080"] .unlock-article')!.click();
 await vi.waitFor(()=>expect(document.querySelectorAll('#season-filter input')).toHaveLength(3));
 expect(document.querySelector<HTMLInputElement>('#season-filter [data-season="1"]')!.checked).toBe(false);
 expect(document.querySelector<HTMLInputElement>('#season-filter [data-season="3"]')!.checked).toBe(true);
 expect(document.getElementById('sites')!.textContent).not.toContain('S01-');expect(document.querySelectorAll('.offer-checkbox:checked')).toHaveLength(4);
});
it('preserves eligible manual choices on filtering/unlock and resets all seasons for a new search',async()=>{
 document.querySelector<HTMLInputElement>('[data-offer-id="S02-4k"] input')!.click();
 document.querySelector<HTMLInputElement>('#season-filter [data-season="1"]')!.click();
 document.querySelector<HTMLButtonElement>('[data-offer-id="S02-1080"] .unlock-article')!.click();
 await vi.waitFor(()=>expect(document.querySelectorAll('#season-filter input')).toHaveLength(3));
 expect(document.querySelectorAll('.offer-checkbox:checked')).toHaveLength(1);
 expect(document.querySelector<HTMLInputElement>('[data-offer-id="S02-1080"] input')!.checked).toBe(true);
 (document.getElementById('start-search') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.querySelectorAll('#season-filter input:checked')).toHaveLength(3));
 expect(document.querySelectorAll('.offer-checkbox:checked')).toHaveLength(6);
});
