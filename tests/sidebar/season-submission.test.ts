// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import markup from '../../src/sidebar/sidebar.html?raw';
import {parseTechnicalReport} from '../../src/domain/technical';
import type {PageSnapshot} from '../../src/domain/models';
let sent:Record<string,any>[]=[];
let activeSnapshot:PageSnapshot;
let pendingOutboxes:Record<string,any>[]=[];
let releasePendingOutboxes:(()=>void)|null=null;
let permissionRequest:ReturnType<typeof vi.fn>;
beforeEach(async()=>{
 vi.resetModules();sent=[];pendingOutboxes=[];releasePendingOutboxes=null;document.documentElement.innerHTML=markup;
 const currentTestName=expect.getState().currentTestName??'';
 window.history.replaceState(null,'','/');
 if(currentTestName.includes('global Follow'))window.history.replaceState(null,'','/?collection=collection-1');
 if(currentTestName.includes('renders every incomplete outbox'))pendingOutboxes=[
  {fileName:'first.tcs.json',document:{state:'start_failed',draft:{workflowId:'wf-1',show:{tmdbId:1,season:2},selection:{hosts:['terabytez.org']}}}},
  {fileName:'second.tcs.json',document:{state:'pending',draft:{workflowId:'wf-2',show:{tmdbId:1,season:3},selection:{hosts:['terabytez.org']}}}},
  {fileName:'third.tcs.json',document:{state:'conflict',draft:{workflowId:'wf-3',show:{tmdbId:1,season:4},selection:{hosts:['terabytez.org']}}}},
 ];
 if(currentTestName.includes('renders checkpoint recovery'))pendingOutboxes=[
  {kind:'checkpoint',checkpointId:'8f29f506-e4a1-4f85-bf30-7ad68994cafa',registrationId:'8f29f506-e4a1-4f85-bf30-7ad68994cafa',fileName:'failed.tcs.json',workflowId:'wf-created',state:'preparation_pending',chain:{tmdbId:1,season:2,hosts:['terabytez.org'],qualities:['1080p'],sourceVersions:[{sourceId:'a'.repeat(64),sourceVariantKey:'1080p'}]}},
  {kind:'checkpoint',checkpointId:'f3331e7a-18d2-48bd-a6fe-ad3a4d4ab901',registrationId:'f3331e7a-18d2-48bd-a6fe-ad3a4d4ab901',fileName:'other.tcs.json',workflowId:'wf-other',state:'preparation_pending',chain:{tmdbId:2,season:3,hosts:['terabytez.org'],qualities:['1080p'],sourceVersions:[{sourceId:'b'.repeat(64),sourceVariantKey:'1080p'}]}},
 ];
 const variants=[1,2].flatMap(season=>[2160,1080].map(resolution=>({season,key:'s'+season+'-'+resolution,packageName:'Series S0'+season+' '+resolution,password:'',links:[
  'https://terabytez.org/abcdefghijkl/SeriesS0'+season+'-'+resolution+'.rar',
  ...(currentTestName.includes('ignores a collector landing')?['https://filestore.me/abcdefghijkl/SeriesS0'+season+'-'+resolution+'.rar']:[]),
 ],linksLoaded:true,technical:{...parseTechnicalReport('',resolution+'p HEVC'),resolution,codec:'HEVC',videoBitrate:6e6,overallBitrate:7e6}})));
 const snapshot:PageSnapshot={siteId:currentTestName.includes('global Follow')?'global-search':'titanhd',siteName:currentTestName.includes('global Follow')?'Ricerca globale':'TitanHD',sourceUrl:'https://titanhd.space/catalogo/1',title:'Series',year:'2025',imdbId:'tt1234567',mediaKind:'tv',supportsThanks:false,thanksMode:'validate-selection',variants};
 activeSnapshot=snapshot;
 const settings={taskflowBaseUrl:'https://taskflow.example',taskflowToken:'test',tmdbCredential:'test',omdbApiKey:'',mdblistApiKey:'',prowlarrBaseUrl:'',prowlarrApiKey:'',amuleBaseUrl:'',amulePassword:'',embyBaseUrl:'',embyToken:'',logDirectoryConfig:'',configFileLinked:true,protectedExecution:false,taskflowConfigured:true,tmdbConfigured:true,omdbConfigured:false,mdblistConfigured:false,embyConfigured:false,tcsFollowConfigured:true,tcsFollowBaseUrl:'https://tcs.example',tcsFollowCollaborator:''};
 vi.stubGlobal('chrome',{runtime:{getURL:(p:string)=>'chrome-extension://qa/'+p,sendMessage:vi.fn(async(m:Record<string,any>)=>{
  sent.push(m);if(m.action==='settings.get'||m.action==='settings.save')return {ok:true,data:settings};
  if(m.action==='page.forward')return {ok:true,data:activeSnapshot};
  if(m.action==='taskflow.catalog')return {ok:true,data:{presets:[{code:'default-with-cleanup',name:'Default w/cleanup',tasks:['tmdb','unrar'],cleanupOnSuccess:true}]}};
  if(m.action==='tmdb.search')return {ok:true,data:{method:'imdb',candidates:[{id:1,title:'Series',year:'2025',mediaKind:'tv',overview:'Series overview',poster:'',voteAverage:null,voteCount:0,url:'https://www.themoviedb.org/tv/1',imdbUrl:''}]}};
  if(m.action==='taskflow.logDirectory.status')return {ok:true,data:{configured:true,name:'follow-log',permission:'granted'}};
  if(m.action==='taskflow.follow.capabilities')return {ok:true,data:{sites:currentTestName.includes('global Follow')?[{siteId:'site-a',deliveryTypes:['direct']},{siteId:'site-b',deliveryTypes:['direct']}]:[{siteId:'titanhd',deliveryTypes:currentTestName.includes('ignores a collector landing')?['direct','keeplinks']:['direct']}]}};
  if(m.action==='taskflow.follow.sources')return {ok:true,data:m.variants.map((variant:Record<string,any>,index:number)=>({key:variant.key,siteId:index===0?'site-a':'site-b',articleUrl:index===0?'https://a.example/show':'https://b.example/show',sourceVariantKey:index===0?'provider-4k':'provider-1080',quality:variant.technical.resolution===2160?'2160p':'1080p',deliveryPath:{type:'direct',entryUrl:index===0?'https://a.example/show':'https://b.example/show',lastUnlockedUrl:index===0?'https://a.example/show':'https://b.example/show'}}))};
  if(m.action==='taskflow.follow.pending'&&currentTestName.includes('waits for pending outboxes'))return new Promise(resolve=>{
   releasePendingOutboxes=()=>resolve({ok:true,data:pendingOutboxes});
  });
  if(m.action==='taskflow.follow.pending')return {ok:true,data:pendingOutboxes};
  if(m.action==='taskflow.follow.retryStart'||m.action==='taskflow.follow.retryRegistration'||m.action==='taskflow.follow.retryPreparation')return {ok:true,data:{state:'registered'}};
  if(m.action==='taskflow.quickWorkflow'&&currentTestName.includes('never directs remote Follow recovery'))return {ok:true,data:{submissionOnly:false,submission:{outcomes:[]},createdWorkflow:{id:'wf-failed'},startedWorkflow:null,startError:{message:'timeout'},followOutbox:{fileName:'failed.tcs.json',document:{state:'start_uncertain'}}}};
  if(m.action==='taskflow.quickWorkflow'||m.action==='taskflow.loadPackages')return {ok:false,error:{message:'Captured workflow'}};
  return {ok:true,data:null};
 })},tabs:{create:vi.fn(async()=>({id:9}))},storage:{local:{get:async()=>({}),set:async()=>{}},onChanged:{addListener:vi.fn()}},permissions:{contains:async()=>true,request:permissionRequest=vi.fn(async()=>true)}});
 if(currentTestName.includes('ignores a collector landing')){
  const {CollectorUnlockController}=await import('../../src/sidebar/collector-unlock');
  vi.spyOn(CollectorUnlockController.prototype,'resolvedDeliveryPath').mockImplementation((_identity,_key,submittedLinks)=>
   submittedLinks.some(link=>new URL(link).hostname==='terabytez.org')
    ?{type:'keeplinks',entryUrl:'https://keeplinks.example/container',lastUnlockedUrl:'https://keeplinks.example/landing'}:null);
 }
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

it('submits remote Follow with all selected first-run links and never sends legacy local Follow',async()=>{
 const toggle=document.getElementById('follow-season') as HTMLInputElement;
 await vi.waitFor(()=>expect(toggle.disabled).toBe(false));
 toggle.click();
 const button=document.getElementById('quick-workflow') as HTMLButtonElement;
 await vi.waitFor(()=>expect(button.disabled).toBe(false));
 button.click();
 await vi.waitFor(()=>expect(sent.find(m=>m.action==='taskflow.quickWorkflow')).toBeDefined());
 const request=sent.find(m=>m.action==='taskflow.quickWorkflow')!;
 expect(request).not.toHaveProperty('follow');
 expect(request.remoteFollow).toMatchObject({
  registrationId:expect.stringMatching(/^[0-9a-f-]{36}$/i),
  show:{tmdbId:1,title:'Series',season:2},
  selection:{hosts:['terabytez.org'],versions:[
   {quality:'2160p',packageName:'Series S02 2160'},
   {quality:'1080p',packageName:'Series S02 1080'},
  ]},
 });
 expect(request.remoteFollow.sources).toHaveLength(1);
 expect(request.variants.flatMap((item:{links:string[]})=>item.links)).toHaveLength(2);
 expect(sent.some(m=>m.action==='taskflow.followSeason.prepare')).toBe(false);
});

it('ignores a collector landing that contributed only links excluded by the selected host',async()=>{
 const filestore=document.getElementById('filestore') as HTMLInputElement;
 const terabytez=document.getElementById('terabytez') as HTMLInputElement;
 filestore.checked=true;terabytez.checked=false;filestore.dispatchEvent(new Event('input'));
 const toggle=document.getElementById('follow-season') as HTMLInputElement;
 await vi.waitFor(()=>expect(toggle.disabled).toBe(false));toggle.click();
 const button=document.getElementById('quick-workflow') as HTMLButtonElement;
 await vi.waitFor(()=>expect(button.disabled).toBe(false));button.click();
 await vi.waitFor(()=>expect(sent.find(message=>message.action==='taskflow.quickWorkflow')).toBeDefined());
 const request=sent.find(message=>message.action==='taskflow.quickWorkflow')!;
 expect(request.hosts).toEqual(['filestore.me']);
 expect(request.remoteFollow.sources).toEqual([
  expect.objectContaining({versions:expect.arrayContaining([
   expect.objectContaining({deliveryPaths:[expect.objectContaining({type:'direct'})]}),
  ])}),
 ]);
});

it('waits for pending outboxes before enabling preparation or a new Follow run',async()=>{
 const toggle=document.getElementById('follow-season') as HTMLInputElement;
 await vi.waitFor(()=>expect(document.getElementById('follow-season-state')!.textContent).toContain('outbox'));
 expect(toggle.disabled).toBe(true);
 toggle.checked=true;toggle.dispatchEvent(new Event('change'));
 const button=document.getElementById('quick-workflow') as HTMLButtonElement;
 expect(button.disabled).toBe(true);
 button.click();
 expect(sent.some(message=>message.action==='taskflow.quickWorkflow')).toBe(false);
 expect(sent.some(message=>message.action==='taskflow.follow.sources')).toBe(false);
 toggle.checked=false;toggle.dispatchEvent(new Event('change'));
 expect(releasePendingOutboxes).not.toBeNull();releasePendingOutboxes!();
 await vi.waitFor(()=>expect(toggle.disabled).toBe(false));
});

it('renders every incomplete outbox and retries only the explicitly selected file',async()=>{
 const rows=()=>[...document.querySelectorAll<HTMLElement>('[data-follow-outbox]')];
 await vi.waitFor(()=>expect(rows()).toHaveLength(3));
 expect(rows().map(row=>row.textContent)).toEqual([
  expect.stringContaining('wf-1'),expect.stringContaining('wf-2'),expect.stringContaining('wf-3'),
 ]);
 const buttons=[...document.querySelectorAll<HTMLButtonElement>('[data-follow-outbox] button')];
 expect(buttons.map(button=>button.textContent)).toEqual(['Riprova Start','Riprova registrazione TCS']);
 expect(buttons.map(button=>button.getAttribute('aria-label'))).toEqual([
  expect.stringContaining('first.tcs.json'),expect.stringContaining('second.tcs.json'),
 ]);
 buttons[1]!.click();
 await vi.waitFor(()=>expect(sent.find(message=>message.action==='taskflow.follow.retryRegistration')).toMatchObject({fileName:'second.tcs.json'}));
 expect(sent.some(message=>message.action==='taskflow.follow.retryStart')).toBe(false);
});

it('saves unrelated settings without requesting the already configured TCS origin and refreshes capabilities',async()=>{
 const before=sent.filter(message=>message.action==='taskflow.follow.capabilities').length;
 permissionRequest.mockClear();
 const form=document.getElementById('settings-form') as HTMLFormElement;
 form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
 await vi.waitFor(()=>expect(sent.filter(message=>message.action==='taskflow.follow.capabilities').length).toBeGreaterThan(before));
 const requested=permissionRequest.mock.calls.flatMap(call=>call[0]?.origins??[]);
 expect(requested).not.toContain('https://tcs.example/*');
});

it('never directs remote Follow recovery to the TaskFlow WebUI',async()=>{
 const toggle=document.getElementById('follow-season') as HTMLInputElement;
 await vi.waitFor(()=>expect(toggle.disabled).toBe(false));toggle.click();
 const button=document.getElementById('quick-workflow') as HTMLButtonElement;
 await vi.waitFor(()=>expect(button.disabled).toBe(false));button.click();
 const state=document.getElementById('status')!;
 await vi.waitFor(()=>expect(state.textContent).toContain('Riprova Start'));
 expect(state.textContent).not.toContain('WebUI');
});

it('renders checkpoint recovery without exposing URLs or directing the operator to TaskFlow WebUI',async()=>{
 const rows=()=>[...document.querySelectorAll<HTMLElement>('[data-follow-checkpoint]')];
 await vi.waitFor(()=>expect(rows()).toHaveLength(2));
 const row=rows()[0]!;
 expect(row.textContent).toContain('failed.tcs.json');
 expect(row.textContent).toContain('wf-created');
 expect(row.textContent).not.toContain('http');
 expect(row.textContent).not.toContain('WebUI');
 const buttons=rows().map(item=>item.querySelector<HTMLButtonElement>('button')!);
 const button=buttons[0]!;
 expect(button.textContent).toBe('Riprova preparazione Follow');
 expect(button.getAttribute('aria-label')).toContain('8f29f506-e4a1-4f85-bf30-7ad68994cafa');
 button.click();
 await vi.waitFor(()=>expect(sent.find(message=>message.action==='taskflow.follow.retryPreparation')).toMatchObject({
  fileName:'failed.tcs.json',registrationId:'8f29f506-e4a1-4f85-bf30-7ad68994cafa',
 }));
 expect(sent.some(message=>message.action==='taskflow.follow.retryStart')).toBe(false);
 expect(sent.some(message=>message.action==='taskflow.follow.retryRegistration')).toBe(false);
 expect(sent.filter(message=>message.action==='taskflow.follow.retryPreparation')).toHaveLength(1);
});

it('keeps 2160p and 1080p from different articles as two sources in one global Follow',async()=>{
 const toggle=document.getElementById('follow-season') as HTMLInputElement;
 await vi.waitFor(()=>expect(toggle.disabled).toBe(false));toggle.click();
 const button=document.getElementById('quick-workflow') as HTMLButtonElement;
 await vi.waitFor(()=>expect(button.disabled).toBe(false));button.click();
 await vi.waitFor(()=>expect(sent.find(message=>message.action==='taskflow.quickWorkflow')).toBeDefined());
 const request=sent.find(message=>message.action==='taskflow.quickWorkflow')!;
 expect(request.collectionId).toBe('collection-1');
 expect(request.remoteFollow.sources).toHaveLength(2);
 expect(request.remoteFollow.selection.versions.map((version:Record<string,unknown>)=>version.sourceVariantKey)).toEqual(['provider-4k','provider-1080']);
});
