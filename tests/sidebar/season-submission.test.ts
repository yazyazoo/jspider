// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import markup from '../../src/sidebar/sidebar.html?raw';
import {parseTechnicalReport} from '../../src/domain/technical';
import type {PageSnapshot} from '../../src/domain/models';
let sent:Record<string,any>[]=[];
let activeSnapshot:PageSnapshot;
beforeEach(async()=>{
 vi.resetModules();sent=[];document.documentElement.innerHTML=markup;
 const variants=[1,2].flatMap(season=>[2160,1080].map(resolution=>({season,key:'s'+season+'-'+resolution,packageName:'Series S0'+season+' '+resolution,password:'',links:['https://terabytez.org/abcdefghijkl/SeriesS0'+season+'-'+resolution+'.rar'],linksLoaded:true,technical:{...parseTechnicalReport('',resolution+'p HEVC'),resolution,codec:'HEVC',videoBitrate:6e6,overallBitrate:7e6}})));
 const snapshot:PageSnapshot={siteId:'titanhd',siteName:'TitanHD',sourceUrl:'https://titanhd.space/catalogo/1',title:'Series',year:'2025',imdbId:'tt1234567',mediaKind:'tv',supportsThanks:false,thanksMode:'validate-selection',variants};
 activeSnapshot=snapshot;
 const settings={taskflowBaseUrl:'https://taskflow.example',taskflowToken:'test',tmdbCredential:'test',omdbApiKey:'',mdblistApiKey:'',prowlarrBaseUrl:'',prowlarrApiKey:'',amuleBaseUrl:'',amulePassword:'',embyBaseUrl:'',embyToken:'',logDirectoryConfig:'',configFileLinked:true,protectedExecution:false,taskflowConfigured:true,tmdbConfigured:true,omdbConfigured:false,mdblistConfigured:false,embyConfigured:false};
 vi.stubGlobal('chrome',{runtime:{getURL:(p:string)=>'chrome-extension://qa/'+p,sendMessage:vi.fn(async(m:Record<string,any>)=>{
  sent.push(m);if(m.action==='settings.get')return {ok:true,data:settings};
  if(m.action==='page.forward')return {ok:true,data:activeSnapshot};
  if(m.action==='taskflow.catalog')return {ok:true,data:{presets:[{code:'default-with-cleanup',name:'Default w/cleanup',tasks:['tmdb','unrar'],cleanupOnSuccess:true}]}};
  if(m.action==='tmdb.search')return {ok:true,data:{method:'imdb',candidates:[{id:1,title:'Series',year:'2025',mediaKind:'tv',overview:'Series overview',poster:'',voteAverage:null,voteCount:0,url:'https://www.themoviedb.org/tv/1',imdbUrl:''}]}};
  if(m.action==='taskflow.logDirectory.status')return {ok:true,data:{configured:false,name:null,permission:'missing'}};
  if(m.action==='taskflow.quickWorkflow'||m.action==='taskflow.loadPackages')return {ok:false,error:{message:'Captured workflow'}};
  return {ok:true,data:null};
 })},tabs:{create:vi.fn(async()=>({id:9}))},storage:{local:{get:async()=>({}),set:async()=>{}},onChanged:{addListener:vi.fn()}},permissions:{contains:async()=>true,request:async()=>true}});
 await import('../../src/sidebar/index');
 await vi.waitFor(()=>expect(document.querySelectorAll('#versions input:checked')).toHaveLength(4));
 document.querySelector<HTMLInputElement>('#season-filter [data-season="1"]')!.click();
 await vi.waitFor(()=>expect([...document.querySelectorAll<HTMLButtonElement>('#results button')].some(b=>b.textContent==='Valida questo titolo')).toBe(true));
 [...document.querySelectorAll<HTMLButtonElement>('#results button')].find(b=>b.textContent==='Valida questo titolo')!.click();
});
afterEach(()=>{window.dispatchEvent(new Event('pagehide'));vi.unstubAllGlobals();});
it.each(['quick','taskflow'])('excludes disabled seasons from the %s workflow branch',async(branch)=>{
 expect(document.querySelectorAll('#versions input:checked')).toHaveLength(2);expect(document.getElementById('versions')!.textContent).not.toContain('S01');
 if(branch==='taskflow')(document.getElementById('mode-taskflow') as HTMLInputElement).click();
 const action=branch==='quick'?'taskflow.quickWorkflow':'taskflow.loadPackages',button=document.getElementById(branch==='quick'?'quick-workflow':'load-packages') as HTMLButtonElement;
 await vi.waitFor(()=>expect(button.disabled).toBe(false));button.click();
 await vi.waitFor(()=>expect(sent.find(m=>m.action===action)).toBeDefined());
 const payload=sent.find(m=>m.action===action)!;expect(payload.variants.map((v:{season:number})=>v.season)).toEqual([2,2]);
 expect(document.querySelector<HTMLFieldSetElement>('#season-filter fieldset')?.disabled).toBe(true);
});

it('retains the filter on reread and resets it on another article',async()=>{
 (document.getElementById('refresh') as HTMLButtonElement).click();await vi.waitFor(()=>expect(sent.filter(m=>m.action==='page.forward').length).toBeGreaterThan(1));
 expect(document.querySelector<HTMLInputElement>('#season-filter [data-season="1"]')!.checked).toBe(false);expect(document.querySelectorAll('#versions input:checked')).toHaveLength(2);
 activeSnapshot={...activeSnapshot,sourceUrl:'https://titanhd.space/catalogo/2'};
 (document.getElementById('refresh') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.querySelectorAll('#season-filter input:checked')).toHaveLength(2));expect(document.querySelectorAll('#versions input:checked')).toHaveLength(4);
});

it('starts a dedicated comparison with only the actual checked versions and current limit',async()=>{
 const boxes=[...document.querySelectorAll<HTMLInputElement>('#versions input[type="checkbox"]')];boxes[0]!.click();
 const checked=[...document.querySelectorAll<HTMLInputElement>('#versions input:checked')].map(box=>box.dataset.key??box.value);
 (document.getElementById('compare-sites') as HTMLButtonElement).click();await vi.waitFor(()=>expect(sent.find(m=>m.action==='comparison.open')).toBeDefined());
 const request=sent.find(m=>m.action==='comparison.open')!;expect(request.keys).toHaveLength(1);expect(request.seasonExclusions).toEqual([1]);
 expect(request.snapshot.variants.filter((v:{key:string})=>request.keys.includes(v.key)).map((v:{season:number})=>v.season)).toEqual([2]);
 expect(request.query.title).toBe('Series');expect(request.query.imdbId).toBe('tt1234567');
 expect(sent.some(m=>m.action==='taskflow.quickWorkflow')).toBe(false);
});

it('passes the sidebar season filter through the normal global search button',()=>{
 (document.getElementById('global-search') as HTMLButtonElement).click();
 const created=(chrome.tabs.create as ReturnType<typeof vi.fn>).mock.calls[0]![0],url=new URL(created.url);
 expect(JSON.parse(url.searchParams.get('seasonExclusions')!)).toEqual([1]);
 expect(url.searchParams.get('title')).toBe('Series');
});
