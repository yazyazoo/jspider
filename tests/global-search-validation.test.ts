// @vitest-environment jsdom
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import html from '../src/search/search.html?raw';
const candidate={id:348,title:'Alien',year:'1979',mediaKind:'movie',overview:'A space crew encounters an alien.',poster:'',voteAverage:8.2,voteCount:1,url:'https://www.themoviedb.org/movie/348',imdbUrl:'https://www.imdb.com/title/tt0078748/'};
let send:ReturnType<typeof vi.fn>;
const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const settings={mdblistConfigured:true,omdbConfigured:true,embyConfigured:true,embyBaseUrl:'https://emby.example'};
const mdbRatings=(awards:{text:string;url:string}|null={text:'Won 1 Oscar',url:'https://www.imdb.com/title/tt0078748/awards/'})=>({
 ratings:[{source:'imdb',label:'IMDb',value:'8.5',votes:123456,url:'https://www.imdb.com/title/tt0078748/'}],
 awards,imdbId:'tt0078748',
});
beforeEach(()=>{
 vi.resetModules();document.documentElement.innerHTML=html;history.replaceState(null,'','/');
 send=vi.fn(async(m:Record<string,any>)=>m.action==='tmdb.search'?{ok:true,data:{method:'title',candidates:[candidate]}}
  :m.action==='settings.get'?{ok:true,data:{...settings,prowlarrBaseUrl:'https://prowlarr.example',prowlarrApiKey:'test-key'}}
  :m.action==='mdblist.lookup'?{ok:true,data:mdbRatings()}
  :m.action==='justwatch.lookup'?{ok:true,data:null}
  :m.action==='omdb.awards'?{ok:true,data:{text:'Nominated for 1 Oscar',url:'https://www.imdb.com/title/tt0078748/awards/'}}
  :m.action==='emby.check'?{ok:true,data:{state:'present',files:['Alien.1979.2160p']}}
  :m.action==='search.start'?{ok:true,data:{id:'s',query:m.query,done:true,sites:[]}}:{ok:true,data:{}});
 vi.stubGlobal('chrome',{runtime:{sendMessage:send,getURL:(p:string)=>'chrome-extension://qa/'+p},permissions:{contains:async()=>true,request:async()=>true}});
});
afterEach(()=>{window.dispatchEvent(new Event('pagehide'));vi.unstubAllGlobals();history.replaceState(null,'','/');});
async function lookup(){get<HTMLInputElement>('title').value='Alien';get<HTMLFormElement>('search-form').requestSubmit();await vi.waitFor(()=>expect(get('title-results').querySelector('.candidate')).not.toBeNull());}
function validate(){[...get('title-results').querySelectorAll<HTMLButtonElement>('button')].find(b=>b.textContent==='Valida questo titolo')!.click();}
it('separates validation and engines into two sections, with every engine initially disabled',async()=>{
 await import('../src/search/page');
 expect(get('title-validation').contains(get('imdb-search'))).toBe(true);expect(get('title-validation').contains(get('tmdb-search'))).toBe(true);
 expect(get('search-phase').contains(get('start-search'))).toBe(true);
 for(const id of ['start-search','search-prowlarr','search-prowlarr-id','search-amule'])expect(get(id).matches(':disabled')).toBe(true);
 expect(send).not.toHaveBeenCalled();
});
it('prefills three independent engine queries and sends the edited site query with the validated identity',async()=>{
 await import('../src/search/page');await lookup();validate();
 for(const id of ['sites-search-query','prowlarr-search-query','amule-search-query'])expect(get<HTMLInputElement>(id).value).toBe('Alien 1979');
 get<HTMLInputElement>('sites-search-query').value='Alien Director Cut';
 expect(get<HTMLInputElement>('prowlarr-search-query').value).toBe('Alien 1979');
 expect(get<HTMLInputElement>('amule-search-query').value).toBe('Alien 1979');
 get('start-search').click();
 await vi.waitFor(()=>expect(send.mock.calls.some(c=>c[0].action==='search.start')).toBe(true));
 expect(send.mock.calls.find(c=>c[0].action==='search.start')?.[0].query).toMatchObject({title:'Alien',year:'1979',searchText:'Alien Director Cut',tmdbId:348,imdbId:'tt0078748'});
});
it('resolves the IMDb ID from the selected TMDB candidate before enabling ID search',async()=>{
 const unresolved={...candidate,imdbUrl:'https://www.imdb.com/find/?q=Alien'};
 send.mockImplementation(async(m:Record<string,any>)=>m.action==='tmdb.search'
  ?{ok:true,data:m.input.identifier?{method:'tmdb',candidates:[candidate]}:{method:'title',candidates:[unresolved]}}
  :m.action==='settings.get'?{ok:true,data:{...settings,prowlarrBaseUrl:'https://prowlarr.example',prowlarrApiKey:'test-key'}}
  :m.action==='mdblist.lookup'?{ok:true,data:null}
  :m.action==='justwatch.lookup'?{ok:true,data:null}
  :m.action==='emby.check'?{ok:true,data:{state:'absent'}}:{ok:true,data:{}});
 const requests:Request[]=[];vi.stubGlobal('fetch',vi.fn(async(request:Request)=>{requests.push(request);return new Response('[]');}));
 await import('../src/search/page');await lookup();validate();
 await vi.waitFor(()=>expect(get('start-search').matches(':disabled')).toBe(false));
 expect(send.mock.calls.filter(call=>call[0].action==='tmdb.search')).toHaveLength(2);
 get('search-prowlarr-id').click();await vi.waitFor(()=>expect(requests).toHaveLength(1));
 expect(new URL(requests[0]!.url).searchParams.get('query')).toBe('{ImdbId:tt0078748}');
});
it('Enter looks up metadata only; validation unlocks engines without starting any search',async()=>{
 await import('../src/search/page');await lookup();
 expect(send.mock.calls.some(c=>c[0].action==='search.start')).toBe(false);
 expect(get<HTMLInputElement>('start-search').matches(':disabled')).toBe(true);validate();
 expect(get('start-search').matches(':disabled')).toBe(false);expect(send.mock.calls.some(c=>c[0].action==='search.start')).toBe(false);
 get('start-search').click();await vi.waitFor(()=>expect(send.mock.calls.some(c=>c[0].action==='search.start')).toBe(true));
 expect(send.mock.calls.at(-1)?.[0].query).toMatchObject({title:'Alien',year:'1979',tmdbId:348,imdbId:'tt0078748'});
});

it('shows MDBList ratings and awards on TMDB candidates without delaying validation',async()=>{
 await import('../src/search/page');await lookup();
 expect(get('start-search').matches(':disabled')).toBe(true);
 await vi.waitFor(()=>expect(document.querySelector('.rating-imdb .rating-value')?.textContent).toBe('8.5'));
 expect(document.querySelector('.rating-awards')?.textContent).toContain('Won 1 Oscar');
 expect(send.mock.calls.some(call=>call[0].action==='omdb.awards')).toBe(false);
 validate();expect(get('start-search').matches(':disabled')).toBe(false);
});

it('uses OMDb awards only when MDBList has no awards',async()=>{
 send.mockImplementation(async(m:Record<string,any>)=>m.action==='tmdb.search'?{ok:true,data:{method:'title',candidates:[candidate]}}
  :m.action==='settings.get'?{ok:true,data:settings}
  :m.action==='mdblist.lookup'?{ok:true,data:mdbRatings(null)}
  :m.action==='justwatch.lookup'?{ok:true,data:null}
  :m.action==='omdb.awards'?{ok:true,data:{text:'Nominated for 1 Oscar',url:'https://www.imdb.com/title/tt0078748/awards/'}}
  :{ok:true,data:{}});
 await import('../src/search/page');await lookup();
 await vi.waitFor(()=>expect(document.querySelector('.rating-awards')?.textContent).toContain('Nominated for 1 Oscar'));
 expect(send.mock.calls.filter(call=>call[0].action==='omdb.awards')).toHaveLength(1);
});

it('shows the informational Emby result after title validation',async()=>{
 await import('../src/search/page');await lookup();validate();
 await vi.waitFor(()=>expect(get('global-emby-status').classList.contains('present')).toBe(true));
 expect(get('global-emby-status').textContent).toContain('Alien.1979.2160p');
 expect(get('start-search').matches(':disabled')).toBe(false);
});

it('ignores a late enrichment response from an invalidated TMDB search',async()=>{
 const newer={...candidate,id:679,title:'Aliens',year:'1986',url:'https://www.themoviedb.org/movie/679',imdbUrl:'https://www.imdb.com/title/tt0090605/'};
 let finishOld!:(response:unknown)=>void;
 send.mockImplementation(async(m:Record<string,any>)=>{
  if(m.action==='tmdb.search')return {ok:true,data:{method:'title',candidates:[m.input.title==='Aliens'?newer:candidate]}};
  if(m.action==='settings.get')return {ok:true,data:settings};
  if(m.action==='mdblist.lookup'&&m.input.tmdbId===348)return new Promise(resolve=>{finishOld=resolve;});
  if(m.action==='mdblist.lookup')return {ok:true,data:{...mdbRatings(),ratings:[{source:'imdb',label:'IMDb',value:'9.1',votes:10,url:newer.imdbUrl}]}};
  if(m.action==='justwatch.lookup')return {ok:true,data:null};
  return {ok:true,data:{}};
 });
 await import('../src/search/page');await lookup();
 get<HTMLInputElement>('title').value='Aliens';get('title').dispatchEvent(new Event('input',{bubbles:true}));
 get<HTMLFormElement>('search-form').requestSubmit();
 await vi.waitFor(()=>expect(document.querySelector('.candidate h3')?.textContent).toContain('Aliens'));
 await vi.waitFor(()=>expect(document.querySelector('.rating-imdb .rating-value')?.textContent).toBe('9.1'));
 finishOld({ok:true,data:mdbRatings(null)});await Promise.resolve();await Promise.resolve();
 expect(document.querySelector('.candidate h3')?.textContent).toContain('Aliens');
 expect(document.querySelector('.rating-imdb .rating-value')?.textContent).toBe('9.1');
});
it.each(['title','year','media-kind','media-id'])('invalidates validation after editing %s',async id=>{
 await import('../src/search/page');await lookup();validate();
 get<HTMLInputElement>(id).value=id==='media-kind'?'tv':'changed';get(id).dispatchEvent(new Event('input',{bubbles:true}));
 expect(get('start-search').matches(':disabled')).toBe(true);expect(get('search-prowlarr').matches(':disabled')).toBe(true);
 expect(send.mock.calls.some(c=>c[0].action==='search.start')).toBe(false);
});
it('keeps validation when season, profile or bitrate limit changes',async()=>{
 await import('../src/search/page');await lookup();validate();
 for(const[id,value]of [['season','S01'],['profile','manual'],['limit','35']]){get<HTMLInputElement>(id!).value=value!;get(id!).dispatchEvent(new Event('input',{bubbles:true}));}
 expect(get('start-search').matches(':disabled')).toBe(false);
});
it('does not auto search on a prefilled normal page or an ID-only link',async()=>{
 history.replaceState(null,'','/?title=Alien&year=1979&identifier=tt0078748');await import('../src/search/page');await Promise.resolve();
 expect(send).not.toHaveBeenCalled();expect(get<HTMLInputElement>('title').value).toBe('Alien');expect(get('start-search').matches(':disabled')).toBe(true);
});
it('resolves and validates the visible Seer TMDB id without starting any search engine',async()=>{
 history.replaceState(null,'','/?title=Alien&year=1979&mediaKind=movie&tmdbId=348');await import('../src/search/page');await Promise.resolve();
 await vi.waitFor(()=>expect(send.mock.calls.some(call=>call[0].action==='tmdb.search')).toBe(true));
 const tmdbCall=send.mock.calls.find(call=>call[0].action==='tmdb.search')?.[0];
 expect(tmdbCall.input).toMatchObject({mode:'auto',identifier:'348',mediaKind:'movie'});
 expect(get<HTMLInputElement>('media-id').value).toBe('348');
 await vi.waitFor(()=>expect(get('start-search').matches(':disabled')).toBe(false));
 expect(get('title-status').textContent).toContain('TMDB 348');
 expect(send.mock.calls.some(call=>['search.start','prowlarr.search','amule.search'].includes(call[0].action))).toBe(false);
});
it('accepts a full ID link without title/year and waits for manual validation',async()=>{
 await import('../src/search/page');get<HTMLInputElement>('media-id').value='https://www.imdb.com/title/tt0078748/';get('media-id').dispatchEvent(new Event('input'));get('imdb-search').click();
 await vi.waitFor(()=>expect(get('title-results').querySelector('.candidate')).not.toBeNull());
 expect(send.mock.calls[0]?.[0]).toMatchObject({action:'tmdb.search',input:{identifier:'https://www.imdb.com/title/tt0078748/',title:'',year:''}});
 expect(get('start-search').matches(':disabled')).toBe(true);validate();expect(get('start-search').matches(':disabled')).toBe(false);
});

it('requires a manual choice when metadata search returns multiple candidates',async()=>{
 const other={...candidate,id:679,title:'Aliens',year:'1986',url:'https://www.themoviedb.org/movie/679',imdbUrl:'https://www.imdb.com/title/tt0090605/'};
 send.mockImplementation(async(m:Record<string,any>)=>m.action==='tmdb.search'?{ok:true,data:{method:'title',candidates:[candidate,other]}}:{ok:true,data:{id:'s',query:m.query,done:true,sites:[]}});
 await import('../src/search/page');await lookup();
 expect(document.querySelectorAll('#title-results .candidate')).toHaveLength(2);expect(get('start-search').matches(':disabled')).toBe(true);
 const buttons=[...document.querySelectorAll<HTMLButtonElement>('#title-results .candidate-actions button')].filter(b=>b.textContent==='Valida questo titolo');buttons[1]!.click();
 get('start-search').click();await vi.waitFor(()=>expect(send.mock.calls.some(c=>c[0].action==='search.start')).toBe(true));
 expect(send.mock.calls.at(-1)?.[0].query).toMatchObject({title:'Aliens',year:'1986',tmdbId:679,imdbId:'tt0090605'});
});
it('discards late metadata after identity edits and never enables engines from the stale reply',async()=>{
 let finish!:(value:unknown)=>void;send.mockImplementation(()=>new Promise(done=>{finish=done;}));
 await import('../src/search/page');get<HTMLInputElement>('title').value='Alien';get<HTMLFormElement>('search-form').requestSubmit();
 get<HTMLInputElement>('title').value='Another movie';get('title').dispatchEvent(new Event('input'));
 finish({ok:true,data:{method:'title',candidates:[candidate]}});await Promise.resolve();await Promise.resolve();
 expect(get('title-results').children).toHaveLength(0);expect(get('start-search').matches(':disabled')).toBe(true);expect(get<HTMLInputElement>('title').value).toBe('Another movie');
});
it('supports explicit title/year confirmation without carrying metadata IDs into motor queries',async()=>{
 await import('../src/search/page');await lookup();
 document.querySelector<HTMLButtonElement>('#title-results .candidate-fallback')!.click();get('start-search').click();
 await vi.waitFor(()=>expect(send.mock.calls.some(c=>c[0].action==='search.start')).toBe(true));
 const query=send.mock.calls.at(-1)?.[0].query;expect(query).toMatchObject({title:'Alien',year:'1979'});expect(query).not.toHaveProperty('tmdbId');expect(query).not.toHaveProperty('imdbId');
});

it('reports malformed metadata without leaving the title controller unusable',async()=>{
 send.mockResolvedValue({ok:true,data:{}});await import('../src/search/page');
 get<HTMLInputElement>('title').value='Alien';get<HTMLFormElement>('search-form').requestSubmit();
 await vi.waitFor(()=>expect(get('title-status').textContent).toContain('Risposta metadati non valida'));
 expect(get('title-results').children).toHaveLength(0);expect(get('start-search').matches(':disabled')).toBe(true);expect((get('tmdb-search') as HTMLButtonElement).disabled).toBe(false);
});
