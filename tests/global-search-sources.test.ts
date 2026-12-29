// @vitest-environment jsdom
import {confirmGlobalTitle} from './helpers/global-title';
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
 await confirmGlobalTitle();(document.getElementById('start-search') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.getElementById('search-status')!.textContent).toContain('terminata'));
 expect(sites.open).toBe(true);expect(prowlarr.open).toBe(false);expect(fetch).not.toHaveBeenCalled();
 document.getElementById('sites')!.innerHTML='<label><input id="preserved" type="checkbox" checked>Versione conservata</label>';
 sites.open=false;(document.getElementById('search-prowlarr') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(1));
 expect(sites.open).toBe(false);expect((document.getElementById('preserved') as HTMLInputElement).checked).toBe(true);
 expect(send.mock.calls.filter(([m])=>m.action==='search.start')).toHaveLength(1);
 expect(prowlarr.open).toBe(true);expect(document.getElementById('sites-query')!.textContent).toContain('Silo 2023');
});
it('prefills a normal page without starting any motor',async()=>{
 history.replaceState(null,'','/?title=Silo&year=2023&mediaKind=tv');await import('../src/search/page');
 expect(send).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
});

it('opens Follow inside Global Search and preserves the search page on return', async () => {
 const createTab = vi.fn(async () => ({}));
 Object.assign(chrome, {tabs: {create: createTab}});
 send.mockResolvedValueOnce({ok: true, data: {taskflowBaseUrl: 'https://taskflow.example'}});
 send.mockResolvedValueOnce({ok: true, data: {followBaseUrl: 'https://follow.example'}});
 send.mockResolvedValueOnce({ok: true, data: {followBaseUrl: ''}});
 await import('../src/search/page');
 const taskflow = document.querySelector<HTMLButtonElement>('#open-taskflow-webui')!;
 const follow = document.querySelector<HTMLButtonElement>('#open-follow-webui')!;
 const frame = document.querySelector<HTMLIFrameElement>('#follow-webui-frame')!;
 const home = document.querySelector<HTMLElement>('#search-home')!;
 const panel = document.querySelector<HTMLElement>('#follow-full-panel')!;
 expect(taskflow.nextElementSibling).toBe(follow);
 taskflow.click();
 await vi.waitFor(() => expect(createTab).toHaveBeenNthCalledWith(1, {url: 'https://taskflow.example'}));
 follow.click();
 await vi.waitFor(() => expect(frame.src).toBe('https://follow.example/'));
 expect(home.hidden).toBe(true);
 expect(panel.hidden).toBe(false);
 expect(follow.textContent).toBe('Torna a JSpider');
 follow.click();
 expect(home.hidden).toBe(false);
 expect(panel.hidden).toBe(true);
 expect(frame.hasAttribute('src')).toBe(false);
 follow.click();
 await vi.waitFor(() => expect(frame.src).toBe('https://follow.redprimrose.mov/'));
 expect(createTab).toHaveBeenCalledTimes(1);
 expect(fetch).not.toHaveBeenCalled();
});

it('hides MD across the site and Prowlarr results until the one global flag is disabled', async () => {
 const titles = ['Silo 2023 1080p ITA MD AC3', 'Silo 2023 1080p ITA AC3'];
 const offers = titles.map((packageName, index) => ({
  id: String(index), siteId: 'titanhd', siteName: 'TitanHD', articleUrl: 'https://titanhd.space/catalogo/'+index,
  sourceKey: String(index), snapshot: {title:'Silo',year:'2023',mediaKind:'tv',imdbId:''}, host:'available',
  variant:{key:String(index),packageName,password:'',links:['https://terabytez.org/'+index+'/Silo.rar'],linksLoaded:true,
   technical:{...parseTechnicalReport('','1080p H264'),videoBitrate: 4e6 + (1-index)*1e6, overallBitrate: 5e6 + (1-index)*1e6}, season:1},
 }));
 const baseSend = send.getMockImplementation() as (message: Record<string, unknown>) => Promise<unknown>;
 send.mockImplementation(async message => message.action === 'search.start'
  ? {ok:true,data:{id:'s',query:message.query,done:true,sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete',offers}]}}
  : baseSend(message));
 vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(titles.map(title => ({title,indexer:'One'}))))));
 await import('../src/search/page');
 (document.getElementById('title') as HTMLInputElement).value = 'Silo';
 await confirmGlobalTitle();
 const flag = document.querySelector<HTMLInputElement>('#hide-md-audio')!;
 expect(flag.checked).toBe(true);
 document.querySelector<HTMLButtonElement>('#start-search')!.click();
 document.querySelector<HTMLButtonElement>('#search-prowlarr')!.click();
 await vi.waitFor(() => {
  expect(document.querySelector('[data-offer-id="1"] .offer-checkbox:checked')).not.toBeNull();
  expect(document.querySelector('[data-offer-id="0"]')).toBeNull();
  expect(document.getElementById('prowlarr-rows')!.textContent).toContain(titles[1]);
  expect(document.getElementById('prowlarr-rows')!.textContent).not.toContain(titles[0]);
 });
 flag.click();
 expect(document.querySelector('[data-offer-id="0"]')).not.toBeNull();
 expect(document.getElementById('prowlarr-rows')!.textContent).toContain(titles[0]);
 expect(fetch).toHaveBeenCalledOnce();
});

it('preserves previous site results when a new manual query is invalid',async()=>{
 await import('../src/search/page');(document.getElementById('title') as HTMLInputElement).value='Silo';
 await confirmGlobalTitle();(document.getElementById('start-search') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.getElementById('search-status')!.textContent).toContain('terminata'));
 document.getElementById('sites')!.innerHTML='<p id="retained">Keep results</p>';
 (document.getElementById('title') as HTMLInputElement).value='';document.getElementById('title')!.dispatchEvent(new Event('input'));
 await Promise.resolve();expect(document.getElementById('retained')).not.toBeNull();
 expect(send.mock.calls.filter(([m])=>m.action==='search.start')).toHaveLength(1);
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
 (document.getElementById('media-kind') as HTMLSelectElement).value='tv';await confirmGlobalTitle();(document.getElementById('start-search') as HTMLButtonElement).click();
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
 expect(send).not.toHaveBeenCalled();await confirmGlobalTitle();(document.getElementById('start-search') as HTMLButtonElement).click();await vi.waitFor(()=>expect(send.mock.calls.some(([m])=>m.action==='search.start')).toBe(true));
 expect((document.getElementById('season') as HTMLInputElement).value).toBe('');
 expect(send.mock.calls.find(([m])=>m.action==='search.start')?.[0].query).not.toHaveProperty('season');
});

it.each([['season','S00'],['limit','-1']])('preserves the current site search when %s is invalid',async(field,value)=>{
 send.mockImplementation(async(message:Record<string,any>)=>message.action==='search.start'?{ok:true,data:{id:'old',query:message.query,done:false,sites:[]}}:{ok:true,data:{}});
 await import('../src/search/page');(document.getElementById('title') as HTMLInputElement).value='Silo';await confirmGlobalTitle();(document.getElementById('start-search') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(send.mock.calls.some(([m])=>m.action==='search.start')).toBe(true));
 await vi.waitFor(()=>expect((document.getElementById('start-search') as HTMLButtonElement).disabled).toBe(false));
 document.getElementById('sites')!.innerHTML='<p id="retained-options">Keep current results</p>';
 (document.getElementById(field!) as HTMLInputElement).value=value!;(document.getElementById('start-search') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.getElementById('page-error')!.textContent).not.toBe(''));
 expect(document.getElementById('retained-options')).not.toBeNull();
 expect(send.mock.calls.some(([m])=>m.action==='search.cancel')).toBe(false);expect(send.mock.calls.filter(([m])=>m.action==='search.start')).toHaveLength(1);
});
