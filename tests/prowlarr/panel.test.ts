// @vitest-environment jsdom
import {beforeEach,expect,it,vi} from 'vitest';
import html from '../../src/search/search.html?raw';
import {initializeProwlarrPanel} from '../../src/prowlarr/panel';
const query={title:'Silo',year:'2023',mediaKind:'tv' as const,imdbId:'tt14688458',tmdbId:125988};
const rows=[{title:'Silo S01 1080p',indexer:'One',size:1024,seeders:4,publishDate:'',infoUrl:'https://tracker.example/1'},{title:'Silo S02 2160p',indexer:'Two',size:2048,seeders:2,publishDate:'',infoUrl:''}];
beforeEach(()=>{document.documentElement.innerHTML=html;(document.getElementById('search-controls') as HTMLFieldSetElement).disabled=false;});
function setup(search=vi.fn(async()=>rows)) {
 const ports={readQuery:vi.fn(async()=>query),loadConnection:vi.fn(async()=>({prowlarrBaseUrl:'https://prowlarr.example',prowlarrApiKey:'test-key'})),hasAccess:vi.fn(async()=>true),requestAccess:vi.fn(async()=>true),search};
 const controller=initializeProwlarrPanel(document,ports);
 return {ports,controller,button:document.getElementById('search-prowlarr') as HTMLButtonElement,details:document.getElementById('prowlarr-results') as HTMLDetailsElement,filter:document.getElementById('prowlarr-filter') as HTMLInputElement};
}
it('does not contact Prowlarr until clicked, opens only its spoiler and keeps the query in the header',async()=>{
 const {ports,button,details}=setup();expect(ports.loadConnection).not.toHaveBeenCalled();expect(details.open).toBe(false);
 button.click();await vi.waitFor(()=>expect(ports.search).toHaveBeenCalledOnce());
 expect(details.open).toBe(true);expect(document.getElementById('sites-results')?.hasAttribute('open')).toBe(false);
 await vi.waitFor(()=>expect(document.getElementById('prowlarr-status')?.textContent).toContain('2 risultati'));
 expect(document.getElementById('prowlarr-query')?.textContent).toBe('Silo 2023');
});
it('filters titles instantly without requests, clears the filter, and preserves results when collapsed',async()=>{
 const {ports,button,details,filter}=setup();button.click();await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(2));
 filter.value='s01';filter.dispatchEvent(new Event('input'));
 expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(1);expect(document.getElementById('prowlarr-count')?.textContent).toBe('1 / 2');
 details.open=false;expect(filter.value).toBe('s01');expect(ports.search).toHaveBeenCalledOnce();details.open=true;
 (document.getElementById('prowlarr-clear-filter') as HTMLButtonElement).click();expect(filter.value).toBe('');expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(2);
 filter.value='S01';filter.dispatchEvent(new Event('input'));button.click();await vi.waitFor(()=>expect(ports.search).toHaveBeenCalledTimes(2));expect(filter.value).toBe('');
});
it('keeps failures distinct from empty results and does not search when permission is denied',async()=>{
 const {ports,button}=setup();ports.hasAccess.mockResolvedValue(false);ports.requestAccess.mockResolvedValue(false);button.click();
 await vi.waitFor(()=>expect(document.getElementById('prowlarr-authorize')?.hidden).toBe(false));
 expect(ports.search).not.toHaveBeenCalled();
 (document.getElementById('prowlarr-authorize') as HTMLButtonElement).click();
 expect(ports.requestAccess).toHaveBeenCalledOnce();
 await vi.waitFor(()=>expect(document.getElementById('prowlarr-error')?.textContent).toContain('Permesso'));
 expect(ports.search).not.toHaveBeenCalled();expect(document.getElementById('prowlarr-empty')?.hidden).toBe(true);
});
it('cancels without accepting late results and can retry',async()=>{
 let resolve!:(value:typeof rows)=>void;const search=vi.fn(()=>new Promise<typeof rows>(done=>{resolve=done;}));
 const {button,details}=setup(search);button.click();await vi.waitFor(()=>expect(search).toHaveBeenCalledOnce());
 details.open=false;expect(search.mock.calls[0]).toBeDefined();
 (document.getElementById('cancel-prowlarr') as HTMLButtonElement).click();
 expect((search.mock.calls[0] as unknown as [unknown,unknown,AbortSignal])[2].aborted).toBe(true);resolve(rows);
 await vi.waitFor(()=>expect(button.disabled).toBe(false));expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(0);
 expect(document.getElementById('prowlarr-status')?.textContent).toContain('interrotta');
});
it('renders titles as text and leaves links to unsafe schemes inactive',async()=>{
 const {button}=setup(vi.fn(async()=>[{...rows[0]!,title:'<img src=x onerror=alert(1)>',infoUrl:'javascript:alert(1)'}]));
 button.click();await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(1));
 expect(document.querySelector('#prowlarr-rows img')).toBeNull();expect(document.querySelector('#prowlarr-rows a')).toBeNull();
});

it('requests first-use permission directly from the grant button then resumes the prepared search',async()=>{
 const {ports,button}=setup();ports.hasAccess.mockResolvedValue(false);button.click();
 await vi.waitFor(()=>expect(document.getElementById('prowlarr-authorize')?.hidden).toBe(false));
 expect(ports.requestAccess).not.toHaveBeenCalled();
 (document.getElementById('prowlarr-authorize') as HTMLButtonElement).click();expect(ports.requestAccess).toHaveBeenCalledOnce();
 await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(2));
});

it('toggles every sortable header and keeps sorting with filtering without new requests',async()=>{
 const {ports,button,filter}=setup();button.click();await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(2));
 const header=(column:string)=>document.querySelector<HTMLButtonElement>('[data-prowlarr-sort="'+column+'"]')!;
 const titles=()=>[...document.querySelectorAll('#prowlarr-rows tr td:first-child')].map(e=>e.textContent);
 for(const column of ['title','indexer','size','seeders','publishDate']) {
  header(column).click();expect(header(column).closest('th')?.getAttribute('aria-sort')).toBe('ascending');
  header(column).click();expect(header(column).closest('th')?.getAttribute('aria-sort')).toBe('descending');
 }
 header('title').click();header('title').click();expect(titles()).toEqual(['Silo S02 2160p','Silo S01 1080p']);
 filter.value='S01';filter.dispatchEvent(new Event('input'));expect(titles()).toEqual(['Silo S01 1080p']);
 (document.getElementById('prowlarr-clear-filter') as HTMLButtonElement).click();expect(titles()).toEqual(['Silo S02 2160p','Silo S01 1080p']);
 expect(ports.search).toHaveBeenCalledOnce();
 button.click();await vi.waitFor(()=>expect(ports.search).toHaveBeenCalledTimes(2));
 expect(header('title').closest('th')?.getAttribute('aria-sort')).toBe('none');
});

it('searches the editable text or the selected metadata ID and applies the ITA toggle',async()=>{
 const {ports,button}=setup();
 const input=document.getElementById('prowlarr-search-query') as HTMLInputElement;
 const ita=document.getElementById('prowlarr-ita') as HTMLInputElement;
 const idType=document.getElementById('prowlarr-id-type') as HTMLSelectElement;
 input.value='Silo versione estesa';ita.checked=true;button.click();
 await vi.waitFor(()=>expect(ports.search).toHaveBeenCalledOnce());
 expect((ports.search.mock.calls[0] as unknown as [unknown,{queryText?:string;italianOnly?:boolean;mode?:string}])[1]).toMatchObject({queryText:'Silo versione estesa',italianOnly:true,mode:'text'});
 expect(document.getElementById('prowlarr-query')?.textContent).toBe('Silo versione estesa ita');
 await vi.waitFor(()=>expect(button.disabled).toBe(false));
 idType.value='tmdb';(document.getElementById('search-prowlarr-id') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(ports.search).toHaveBeenCalledTimes(2));
 expect((ports.search.mock.calls[1] as unknown as [unknown,{mode?:string;tmdbId?:number;italianOnly?:boolean}])[1]).toMatchObject({mode:'tmdb',tmdbId:125988,italianOnly:true});
 expect(document.getElementById('prowlarr-query')?.textContent).toBe('{TmdbId:125988}');
});


it('starts only the clicked release and keeps its sent status through filter and sort',async()=>{
 let finish!:(response:Response)=>void;const requests:Request[]=[];
 vi.stubGlobal('fetch',(request:Request)=>{requests.push(request);return new Promise<Response>(resolve=>{finish=resolve;});});
 try {
  const {button,filter}=setup(vi.fn(async()=>rows.map((row,i)=>({...row,grab:{guid:'release-'+i,indexerId:i+1}}))));
  button.click();await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows tr')).toHaveLength(2));expect(requests).toHaveLength(0);
  const action=document.querySelector<HTMLButtonElement>('#prowlarr-rows .prowlarr-grab')!;
  expect(action.textContent).toBe('Invia al client');action.click();action.click();expect(requests).toHaveLength(1);
  filter.value='S02';filter.dispatchEvent(new Event('input'));filter.value='';filter.dispatchEvent(new Event('input'));
  expect(document.querySelector<HTMLButtonElement>('#prowlarr-rows .prowlarr-grab')!.disabled).toBe(true);
  finish(new Response('{}'));await vi.waitFor(()=>expect(document.querySelector('#prowlarr-rows tr')!.textContent).toContain('Inviato al client'));
  document.querySelector<HTMLButtonElement>('[data-prowlarr-sort=title]')!.click();
  const sent=[...document.querySelectorAll('#prowlarr-rows tr')].find(row=>row.textContent?.includes('S01'))!;
  expect(sent.querySelector<HTMLButtonElement>('.prowlarr-grab')!.disabled).toBe(true);
  expect(await requests[0]!.json()).toEqual({guid:'release-0',indexerId:1});
 } finally {vi.unstubAllGlobals();}
});
it('shows a row error for expired results and disables missing identifiers',async()=>{
 vi.stubGlobal('fetch',async()=>new Response('not cached',{status:404}));
 try {
  const {button}=setup(vi.fn(async()=>[{...rows[0]!,grab:{guid:'one',indexerId:1}},rows[1]!]));button.click();
  await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows .prowlarr-grab')).toHaveLength(2));
  const actions=document.querySelectorAll<HTMLButtonElement>('#prowlarr-rows .prowlarr-grab');expect(actions[1]!.disabled).toBe(true);actions[0]!.click();
  await vi.waitFor(()=>expect(document.querySelector('#prowlarr-rows tr')!.textContent).toContain('Ripeti la ricerca'));
  expect(document.getElementById('prowlarr-error')!.hidden).toBe(true);
 } finally {vi.unstubAllGlobals();}
});
it('does not attach a previous download completion to new search results',async()=>{
 let finish!:(response:Response)=>void;vi.stubGlobal('fetch',()=>new Promise<Response>(resolve=>{finish=resolve;}));
 try {
  let round=0;
  const {button}=setup(vi.fn(async()=>[{...rows[0]!,grab:{guid:++round === 1 ? 'one' : 'two',indexerId:1}}]));button.click();
  await vi.waitFor(()=>expect(document.querySelector('#prowlarr-rows .prowlarr-grab')).not.toBeNull());
  document.querySelector<HTMLButtonElement>('#prowlarr-rows .prowlarr-grab')!.click();button.click();
  await vi.waitFor(()=>expect(document.querySelector('#prowlarr-rows .prowlarr-grab')?.textContent).toBe('Invia al client'));
  finish(new Response('{}'));await new Promise(resolve=>setTimeout(resolve,10));
  expect(document.querySelector('#prowlarr-rows .prowlarr-grab')!.textContent).toBe('Invia al client');
 } finally {vi.unstubAllGlobals();}
});

it('keeps the local file action independent from client submission',async()=>{
 const requests:Request[]=[];let clickedName='';
 vi.stubGlobal('fetch',async(request:Request)=>{requests.push(request);return new Response('d4:infod4:name4:Siloee');});
 const create=vi.fn(()=> 'blob:local-torrent'),revoke=vi.fn();
 vi.stubGlobal('URL',class extends URL { static createObjectURL=create; static revokeObjectURL=revoke; });
 const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(this:HTMLAnchorElement){clickedName=this.download;});
 try {
  const {button,filter}=setup(vi.fn(async()=>[{...rows[0]!,grab:{guid:'one',indexerId:1},downloadPath:'/1/download?link=opaque'},rows[1]!]));button.click();
  await vi.waitFor(()=>expect(document.querySelectorAll('#prowlarr-rows .prowlarr-file')).toHaveLength(2));
  const files=document.querySelectorAll<HTMLButtonElement>('#prowlarr-rows .prowlarr-file');expect(files[1]!.disabled).toBe(true);files[0]!.click();
  await vi.waitFor(()=>expect(clickedName,document.querySelector('#prowlarr-rows tr')!.textContent ?? '').toBe('Silo S01 1080p.torrent'));
  expect(requests.map(request=>request.method)).toEqual(['GET']);expect(document.querySelector<HTMLButtonElement>('#prowlarr-rows .prowlarr-grab')!.disabled).toBe(false);
  filter.value='S01';filter.dispatchEvent(new Event('input'));expect(document.querySelector('#prowlarr-rows tr')!.textContent).toContain('Download avviato');
 } finally {click.mockRestore();vi.unstubAllGlobals();}
});

it('keeps a pending client submission locked when the same release is found again',async()=>{
 let finish!:(response:Response)=>void;let sent=0;
 vi.stubGlobal('fetch',()=>{sent++;return new Promise<Response>(resolve=>{finish=resolve;});});
 try {
  const {button,ports}=setup(vi.fn(async()=>[{...rows[0]!,grab:{guid:'one',indexerId:1}}]));button.click();
  await vi.waitFor(()=>expect(document.querySelector('#prowlarr-rows .prowlarr-grab')).not.toBeNull());
  document.querySelector<HTMLButtonElement>('#prowlarr-rows .prowlarr-grab')!.click();button.click();
  await vi.waitFor(()=>expect(ports.search).toHaveBeenCalledTimes(2));
  await vi.waitFor(()=>expect(document.querySelector('#prowlarr-rows .prowlarr-grab')?.textContent).toBe('Invio…'));
  document.querySelector<HTMLButtonElement>('#prowlarr-rows .prowlarr-grab')!.click();expect(sent).toBe(1);
  finish(new Response('{}'));await vi.waitFor(()=>expect(document.querySelector('#prowlarr-rows .prowlarr-grab')?.textContent).toBe('Inviato al client'));
 } finally {vi.unstubAllGlobals();}
});

it('exposes compact icon actions with distinct tooltips and accessible names',async()=>{
 const {button}=setup(vi.fn(async()=>[{...rows[0]!,grab:{guid:'one',indexerId:1},downloadPath:'/1/download?link=opaque'}]));button.click();
 await vi.waitFor(()=>expect(document.querySelector('#prowlarr-rows .prowlarr-grab')).not.toBeNull());
 const cell=document.querySelector('#prowlarr-rows .prowlarr-download')!;
 const actions=cell.querySelector('.prowlarr-row-actions')!;expect(actions).not.toBeNull();
 const send=actions.querySelector<HTMLButtonElement>('.prowlarr-grab')!,file=actions.querySelector<HTMLButtonElement>('.prowlarr-file')!;
 expect(send.title).toContain('client');expect(file.title).toContain('.torrent');
 expect(send.getAttribute('aria-label')).toContain('Invia al client');expect(file.getAttribute('aria-label')).toContain('Scarica .torrent');
 for(const action of [send,file])expect(action.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
});
