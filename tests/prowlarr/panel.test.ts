// @vitest-environment jsdom
import {beforeEach,expect,it,vi} from 'vitest';
import html from '../../src/search/search.html?raw';
import {initializeProwlarrPanel} from '../../src/prowlarr/panel';
const query={title:'Silo',year:'2023',mediaKind:'tv' as const};
const rows=[{title:'Silo S01 1080p',indexer:'One',size:1024,seeders:4,publishDate:'',infoUrl:'https://tracker.example/1'},{title:'Silo S02 2160p',indexer:'Two',size:2048,seeders:2,publishDate:'',infoUrl:''}];
beforeEach(()=>{document.documentElement.innerHTML=html;});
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

it('searches title year ita from the extra button without changing the next normal search',async()=>{
 const {ports,button}=setup();const ita=document.getElementById('search-prowlarr-ita') as HTMLButtonElement;
 ita.click();await vi.waitFor(()=>expect(ports.search).toHaveBeenCalledOnce());
 expect((ports.search.mock.calls[0] as unknown as [unknown,{italianOnly?:boolean}])[1].italianOnly).toBe(true);
 expect(document.getElementById('prowlarr-query')?.textContent).toBe('Silo 2023 ita');
 await vi.waitFor(()=>expect(button.disabled).toBe(false));expect(ita.disabled).toBe(false);
 button.click();await vi.waitFor(()=>expect(ports.search).toHaveBeenCalledTimes(2));
 expect((ports.search.mock.calls[1] as unknown as [unknown,{italianOnly?:boolean}])[1].italianOnly).not.toBe(true);
 expect(document.getElementById('prowlarr-query')?.textContent).toBe('Silo 2023');
});
