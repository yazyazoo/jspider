// @vitest-environment jsdom
import {parseTechnicalReport} from '../src/domain/technical';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import html from '../src/search/search.html?raw';
let send:ReturnType<typeof vi.fn>;
beforeEach(()=>{
 vi.resetModules();document.documentElement.innerHTML=html;history.replaceState(null,'','/');
 send=vi.fn(async(message:Record<string,unknown>)=>{
  if(message.action==='settings.get')return {ok:true,data:{prowlarrBaseUrl:'https://prowlarr.example',prowlarrApiKey:'test-key'}};
  if(message.action==='search.start')return {ok:true,data:{id:'s1',query:message.query,done:true,sites:[]}};
  throw Error('Unexpected action '+message.action);
 });
 vi.stubGlobal('chrome',{runtime:{sendMessage:send,getURL:(path:string)=>'chrome-extension://id/'+path},permissions:{contains:vi.fn(async()=>true),request:vi.fn(async()=>true)}});
 vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify([{title:'Silo S01',indexer:'One',size:10,seeders:1}]))));
});
afterEach(()=>{window.dispatchEvent(new Event('pagehide'));vi.unstubAllGlobals();});
it('keeps both searches independent and scopes collection controls inside Sites',async()=>{
 await import('../src/search/page');
 expect(send).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
 const sites=document.getElementById('sites-results') as HTMLDetailsElement;
 const prowlarr=document.getElementById('prowlarr-results') as HTMLDetailsElement;
 expect(sites.contains(document.getElementById('import-selected'))).toBe(true);
 expect(prowlarr.contains(document.getElementById('import-selected'))).toBe(false);
 (document.getElementById('title') as HTMLInputElement).value='Silo';(document.getElementById('year') as HTMLInputElement).value='2023';
 document.getElementById('search-form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
 await vi.waitFor(()=>expect(document.getElementById('search-status')!.textContent).toContain('terminata'));
 expect(sites.open).toBe(true);expect(prowlarr.open).toBe(false);expect(fetch).not.toHaveBeenCalled();
 document.getElementById('sites')!.innerHTML='<label><input id="preserved" type="checkbox" checked>Versione conservata</label>';
 sites.open=false;(document.getElementById('search-prowlarr') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(1));
 expect(sites.open).toBe(false);expect((document.getElementById('preserved') as HTMLInputElement).checked).toBe(true);
 expect(send.mock.calls.filter(([m])=>m.action==='search.start')).toHaveLength(1);
 expect(prowlarr.open).toBe(true);expect(document.getElementById('sites-query')!.textContent).toContain('Silo (2023)');
});
it('runs only site search for the existing seeded-page auto-start',async()=>{
 history.replaceState(null,'','/?title=Silo&year=2023&mediaKind=tv');await import('../src/search/page');
 await vi.waitFor(()=>expect(send.mock.calls.some(([m])=>m.action==='search.start')).toBe(true));expect(fetch).not.toHaveBeenCalled();
});

it('preserves previous site results when a new manual query is invalid',async()=>{
 await import('../src/search/page');(document.getElementById('title') as HTMLInputElement).value='Silo';
 document.getElementById('search-form')!.dispatchEvent(new Event('submit',{cancelable:true}));
 await vi.waitFor(()=>expect(document.getElementById('search-status')!.textContent).toContain('terminata'));
 document.getElementById('sites')!.innerHTML='<p id="retained">Keep results</p>';
 (document.getElementById('title') as HTMLInputElement).value='';document.getElementById('search-form')!.dispatchEvent(new Event('submit',{cancelable:true}));
 await Promise.resolve();expect(document.getElementById('retained')).not.toBeNull();
 expect(send.mock.calls.filter(([m])=>m.action==='search.start')).toHaveLength(1);
});
it('does not reuse the seeded article IMDb after resolving and clearing another explicit ID',async()=>{
 history.replaceState(null,'','/?sourceImdbId=tt0078748');await import('../src/search/page');
 send.mockImplementation(async(message:Record<string,unknown>)=>message.action==='tmdb.search'?{ok:true,data:{candidates:[{id:125988,title:'Silo',year:'2023',mediaKind:'tv',imdbUrl:'https://www.imdb.com/title/tt14688458/'}]}}:{ok:true,data:{id:'s',query:message.query,done:true,sites:[]}});
 const id=document.getElementById('media-id') as HTMLInputElement;id.value='tt14688458';
 document.getElementById('search-form')!.dispatchEvent(new Event('submit',{cancelable:true}));
 await vi.waitFor(()=>expect(send.mock.calls.filter(([m])=>m.action==='search.start')).toHaveLength(1));
 id.value='';document.getElementById('search-form')!.dispatchEvent(new Event('submit',{cancelable:true}));
 await vi.waitFor(()=>expect(send.mock.calls.filter(([m])=>m.action==='search.start')).toHaveLength(2));
 expect(send.mock.calls.filter(([m])=>m.action==='search.start').at(-1)?.[0].query).not.toHaveProperty('imdbId');
});

it('preserves real offer selections through Prowlarr filtering and independent cancellations, then imports the same IDs',async()=>{
 const offers=['a','b'].map((id,index)=>({id,siteId:'titanhd',siteName:'TitanHD',articleUrl:'https://titanhd.space/catalogo/'+(index+1),sourceKey:id,
 snapshot:{title:'Silo',year:'2023',mediaKind:'tv',imdbId:''},host:'available',variant:{key:id,packageName:'Silo 1080p '+id,password:'',links:['https://terabytez.org/'+id+'/Silo.rar'],linksLoaded:true,technical:parseTechnicalReport('','1080p H264')}}));
 let activeQuery:unknown;const state=()=>({id:'s',query:activeQuery,done:false,sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete',offers}]});
 send.mockImplementation(async(message:Record<string,unknown>)=>{
  if(message.action==='settings.get')return {ok:true,data:{prowlarrBaseUrl:'https://prowlarr.example',prowlarrApiKey:'test-key'}};
  if(message.action==='search.start'){activeQuery=message.query;return {ok:true,data:state()};}
  if(message.action==='search.cancel')return {ok:true,data:{...state(),done:true}};
  if(message.action==='search.import')return {ok:false,error:{message:'Stop navigation in test'}};
  return {ok:true,data:state()};
 });
 let resolve!:(value:Response)=>void;let signal!:AbortSignal;
 vi.stubGlobal('fetch',vi.fn((request:Request)=>{signal=request.signal;return new Promise<Response>((done,reject)=>{resolve=done;signal.addEventListener('abort',()=>reject(new DOMException('abort','AbortError')));});}));
 await import('../src/search/page');(document.getElementById('title') as HTMLInputElement).value='Silo';
 (document.getElementById('media-kind') as HTMLSelectElement).value='tv';document.getElementById('search-form')!.dispatchEvent(new Event('submit',{cancelable:true}));
 await vi.waitFor(()=>expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(2));
 while(document.querySelector('.offer-checkbox:checked')) (document.querySelector('.offer-checkbox:checked') as HTMLInputElement).click();
 (document.querySelector('[data-offer-id="b"] .offer-checkbox') as HTMLInputElement).click();
 (document.getElementById('search-prowlarr') as HTMLButtonElement).click();await vi.waitFor(()=>expect(fetch).toHaveBeenCalledOnce());
 (document.getElementById('cancel-prowlarr') as HTMLButtonElement).click();expect(signal.aborted).toBe(true);
 expect(send.mock.calls.some(([m])=>m.action==='search.cancel')).toBe(false);expect((document.querySelector('[data-offer-id="b"] .offer-checkbox') as HTMLInputElement).checked).toBe(true);
 (document.getElementById('search-prowlarr') as HTMLButtonElement).click();await vi.waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));
 (document.getElementById('cancel-search') as HTMLButtonElement).click();await vi.waitFor(()=>expect(send.mock.calls.some(([m])=>m.action==='search.cancel')).toBe(true));expect(signal.aborted).toBe(false);
 resolve(new Response(JSON.stringify([{title:'Silo S01',indexer:'One'}])));await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(1));
 const filter=document.getElementById('prowlarr-filter') as HTMLInputElement;filter.value='S01';filter.dispatchEvent(new Event('input'));
 (document.getElementById('import-selected') as HTMLButtonElement).click();await vi.waitFor(()=>expect(send.mock.calls.some(([m])=>m.action==='search.import')).toBe(true));
 expect(send.mock.calls.find(([m])=>m.action==='search.import')?.[0]).toMatchObject({offerIds:['b']});
});

it('starts with season empty even when the source article has a season hint',async()=>{
 history.replaceState(null,'','/?title=Silo&year=2023&mediaKind=tv&season=1');await import('../src/search/page');
 await vi.waitFor(()=>expect(send.mock.calls.some(([m])=>m.action==='search.start')).toBe(true));
 expect((document.getElementById('season') as HTMLInputElement).value).toBe('');
 expect(send.mock.calls.find(([m])=>m.action==='search.start')?.[0].query).not.toHaveProperty('season');
});
