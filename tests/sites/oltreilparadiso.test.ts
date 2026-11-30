// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {resolveArticleModule,listSearchProviders} from '../../src/sites/registry';
const origin='https://oltreilparadiso.fans';
const primary=origin+'/film/webdl-1080/1202593-mutiny-2026.html';
const alternate=origin+'/film/hevc-1080p/1202594-mutiny-2026-hevc.html';
const avinaptic='[ Info sul file ]\nDimensione: 10,069,741,461 bytes\n[ Info generiche ]\nDurata: 01:35:18 (5718.208 s)\n[ Traccia video ]\nCodec ID: V_MPEG4/ISO/AVC\nRisoluzione: 1920 x 960\nDimensione stream: 8,696,456,880 bytes\nBitrate (bs): 12166.249 kbps';
const mediaInfo='[b]INFO[/b][spoiler]General\nFile size : 1.56 GiB\nDuration : 1 h 2 min\nOverall bit rate : 3 577 kb/s\nVideo\nFormat : HEVC\nBit rate : 2 803 kb/s\nWidth : 1 920 pixels\nHeight : 800 pixels\nStream size : 1.22 GiB\n[/spoiler]';
const links='<a href="https://filestore.me/abcdefghijkl/film.part1.rar">RAR</a><br><a href="https://terabytez.org/123456789abc">Alt</a>';
function page(title='Mutiny (2026) WEB-DL 1080p',body=avinaptic,extra='',spoiler=true) {
 return '<article class="page pmovie"><header class="page__header"><h1>'+title+'</h1></header><div class="page__text">'
   +(spoiler?'<div class="text_spoiler">':'<p>')+body.replaceAll('\n','<br>')+(spoiler?'</div>':'</p>')
   +'<br>'+links+extra+'</div></article>';
}
const doc=(html=page())=>new DOMParser().parseFromString(html,'text/html');
const adapter=()=>resolveArticleModule(primary)!.article!;
const result=(url=alternate,title='Mutiny (2026) WEB-DL 1080p HEVC')=>'<main><h2 class="card__title"><a href="'+url+'">'+title+'</a></h2></main>';
afterEach(()=>vi.unstubAllGlobals());
describe('Oltre il Paradiso current article',()=>{
 it('accepts video article routes with exact configured origins',()=>{
  expect(resolveArticleModule(primary)?.definition.siteId).toBe('oltreilparadiso');
  expect(adapter().matches(origin+'/serie-tv/123-serie.html')).toBe(true);
  for(const url of [origin+'/',origin+'/film/',origin+'/libreria/123-libro.html',origin+'/software/123-programma.html','https://oltreilparadiso.fans.evil.test/film/123-film.html','https://u:p@oltreilparadiso.fans/film/123-film.html'])
   expect(adapter().matches(url)).toBe(false);
  expect(adapter().normalizeUrl(primary+'?utm=test#x')).toBe(primary);
  expect(listSearchProviders().some(provider => provider.siteId === 'oltreilparadiso')).toBe(true);
 });
 it('reads scoped AVInaptic and direct links without thanks or external DOM links',()=>{
  const d=doc(page(undefined,undefined,'<b>Password RAR:</b> TEST<br>')+'<a href="https://filestore.me/xxxxxxxxxxxx/bad.rar">outside</a>');
  const s=adapter().readPage(d,primary);
  expect(s).toMatchObject({title:'Mutiny',year:'2026',mediaKind:'movie',supportsThanks:false,thanksMode:'validate-selection'});
  expect(adapter().thankSelected).toBeUndefined();
  expect(s.variants[0]).toMatchObject({key:'oltreilparadiso:1202593',articleId:'1202593',articleUrl:primary,password:'TEST',linksLoaded:true,technical:{resolution:1080,codec:'H264',duration:5718.208,totalBytes:10069741461,videoBytes:8696456880,videoBitrate:12166249}});
  expect(s.variants[0]?.links).toEqual(['https://filestore.me/abcdefghijkl/film.part1.rar','https://terabytez.org/123456789abc']);
 });
 it('reads raw BBCode MediaInfo and marks a TV report as an episode sample',()=>{
  const url=origin+'/serie-tv/serie-tv-hd/1202665-blade-runner.html';
  const s=adapter().readPage(doc(page('Blade Runner 2099 - Stagione 1 (2026) WEB-DL 1080P HEVC',mediaInfo,'',false)),url);
  expect(s).toMatchObject({title:'Blade Runner 2099',year:'2026',mediaKind:'tv'});
  expect(s.variants[0]).toMatchObject({season:1,technicalSample:true,technical:{resolution:1080,codec:'HEVC',videoBitrate:2803000,overallBitrate:3577000,duration:3720,totalBytes:1.56*1024**3,videoBytes:1.22*1024**3}});
 });
 it('reads IMDb only from the article and distinguishes collectors without direct archives',()=>{
  const html=page(undefined,undefined,'<a href="https://www.imdb.com/title/tt1234567/?ref=x">IMDb</a><a href="https://www.keeplinks.org/p51/test">Mirror</a>');
  expect(adapter().readPage(doc(html),primary).imdbId).toBe('tt1234567');
  const v=adapter().readPage(doc(html.replace(links,'')),primary).variants[0]!;
  expect(v.links).toEqual([]);
  expect(v.linkError).toContain('Keeplinks');
 });
 it('retains a valid Filecrypt container for explicit unlock without treating it as an archive',()=>{
  const url='https://filecrypt.cc/Container/638BC8E0AE.html';
  const html=page(undefined,undefined,'<a href="'+url+'">Container</a>').replace(links,'');
  const variant=adapter().readPage(doc(html),primary).variants[0]!;
  expect(variant.collectors).toEqual([url]);
  expect(variant.unsupportedCollectors).toEqual([]);
  expect(variant.links).toEqual([]);
  expect(variant.linkError).toContain('sblocca Filecrypt');
 });
 it('rejects a login document and does not invent report metrics',()=>{
  expect(()=>adapter().readPage(doc('<main>Login</main>'),primary)).toThrow();
  const s=adapter().readPage(doc(page('Mutiny (2026) WEB-DL 1080p','No report')),primary);
  expect(s.variants[0]?.technical.videoBitrate).toBeNull();
  expect(s.warnings?.join(' ')).toContain('MediaInfo');
 });
 it('looks up only the open title and confirms aliases from each fetched article',async()=>{
  const d=doc(page('Mutiny (2026) WEB-DL 1080p').replace('<div class="page__text">','<div class="page__text"><p>Titolo: Mutiny - Inverti la rotta</p>'));
  const fetcher=vi.fn(async(url:string,init?:RequestInit)=>{
   expect(init?.method??'GET').toBe('GET');
   expect(new URL(url).origin).toBe(origin);
   if(new URL(url).pathname==='/index.php'){
    expect(new URL(url).searchParams.get('story')).toBe('Mutiny');
    return new Response(result(alternate,'Mutiny - Inverti la rotta (2026) HEVC 1080p'));
   }
   return new Response(page('Mutiny - Inverti la rotta (2026) HEVC 1080p'));
  });
  vi.stubGlobal('fetch',fetcher);
  const s=await adapter().loadPage!(d,primary);
  expect(s.variants.map(v=>v.articleUrl)).toEqual([primary,alternate]);
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(adapter().readPage(d,primary).variants).toHaveLength(2);
 });
 it('filters unrelated years, categories and media kinds before fetching',async()=>{
  const d=doc();
  const fetcher=vi.fn(async()=>new Response(result(alternate,'Mutiny (2025) WEB-DL 1080p')
   +result(origin+'/libreria/123-mutiny.html','Mutiny (2026)')
   +result(origin+'/serie-tv/123-mutiny.html','Mutiny (2026)')));
  vi.stubGlobal('fetch',fetcher);
  expect((await adapter().loadPage!(d,primary)).variants).toHaveLength(1);
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it('rejects a mismatched IMDb or a false title prefix after reading candidate HTML',async()=>{
  const d=doc(page(undefined,undefined,'<a href="https://imdb.com/title/tt1234567/">IMDb</a>'));
  let differentId=true;
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>new Response(url.includes('/index.php')
   ?result(alternate,'Mutiny Again (2026) HEVC 1080p')
   :differentId?page('Mutiny (2026) HEVC 1080p',avinaptic,'<a href="https://imdb.com/title/tt9999999/">IMDb</a>')
    :page('Mutiny Again (2026) HEVC 1080p'))));
  expect((await adapter().loadPage!(d,primary)).variants).toHaveLength(1);
  differentId=false;
  expect((await adapter().loadPage!(d,primary)).variants).toHaveLength(1);
 });
 it('never merges a different TV season',async()=>{
  const url=origin+'/serie-tv/123-example.html',next=origin+'/serie-tv/124-example.html';
  const d=doc(page('Example - Stagione 2 (2026) HEVC 1080p',mediaInfo,'',false));
  vi.stubGlobal('fetch',vi.fn(async(u:string)=>new Response(u.includes('/index.php')?result(next,'Example - Stagione 2 (2026) H264 1080p'):page('Example - Stagione 1 (2026) H264 1080p',mediaInfo,'',false))));
  expect((await adapter().loadPage!(d,url)).variants).toHaveLength(1);
 });
 it('keeps the current article when search is unavailable or malformed',async()=>{
  for(const response of [()=>new Response('Unavailable',{status:503}),()=>new Response('<main>Attendi prima di cercare di nuovo</main>')]){
   vi.stubGlobal('fetch',vi.fn(async()=>response()));
   const s=await adapter().loadPage!(doc(),primary);
   expect(s.variants).toHaveLength(1);expect(s.warnings?.length).toBeGreaterThan(0);
  }
 });
 it('distinguishes a confirmed empty search from an error',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('<main>La ricerca non ha prodotto nessun risultato</main>')));
  const s=await adapter().loadPage!(doc(),primary);
  expect(s.variants).toHaveLength(1);
  expect(s.warnings?.join(' ')).not.toContain('non disponibile');
 });
 it('does not keep related versions when the article changes in the same document',async()=>{
  const d=doc();
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>new Response(url.includes('/index.php')?result():page('Mutiny (2026) HEVC 1080p'))));
  await adapter().loadPage!(d,primary);
  d.documentElement.innerHTML=page('Another Film (2026) WEB-DL 1080p');
  expect(adapter().readPage(d,primary).variants).toHaveLength(1);
  expect(adapter().readPage(d,primary).title).toBe('Another Film');
 });

 it('does not use descriptive running time as MediaInfo data',()=>{
  const s=adapter().readPage(doc(page('Mutiny (2026) WEB-DL 1080p','Genere: Azione\nDurata: 95 min')),primary);
  expect(s.variants[0]?.technical.duration).toBeNull();
  expect(s.warnings?.join(' ')).toContain('MediaInfo');
 });
 it('invalidates cached versions if only the heading changes while old aliases remain in the body',async()=>{
  const html=page().replace('<div class="page__text">','<div class="page__text"><p>Titolo: Mutiny</p>');
  const d=doc(html);
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>new Response(url.includes('/index.php')?result():page('Mutiny (2026) HEVC 1080p'))));
  await adapter().loadPage!(d,primary);
  d.querySelector('h1')!.textContent='Another Film (2026) WEB-DL 1080p';
  expect(adapter().readPage(d,primary).variants).toHaveLength(1);
 });
 it('bounds paginated discovery and deduplicates the same article across pages',async()=>{
  const fetcher=vi.fn(async(url:string)=>{
   const u=new URL(url);
   if(u.pathname==='/index.php')return new Response(result()+'<a onclick="list_submit(999)">Last</a>');
   return new Response(page('Mutiny (2026) HEVC 1080p'));
  });
  vi.stubGlobal('fetch',fetcher);
  const s=await adapter().loadPage!(doc(),primary);
  expect(s.variants).toHaveLength(2);
  expect(fetcher.mock.calls.filter(([u])=>u.includes('/index.php'))).toHaveLength(3);
  expect(fetcher.mock.calls.filter(([u])=>u===alternate)).toHaveLength(1);
  expect(s.warnings?.join(' ')).toContain('3 pagine');
 });

 it('keeps only the current TV version when the season cannot be identified',async()=>{
  const url=origin+'/serie-tv/123-unknown.html';
  const fetcher=vi.fn(async()=>new Response(result(origin+'/serie-tv/124-unknown.html','Example (2026) HEVC 1080p')));
  vi.stubGlobal('fetch',fetcher);
  const s=await adapter().loadPage!(doc(page('Example (2026) HEVC 1080p',mediaInfo,'',false)),url);
  expect(s.variants).toHaveLength(1);
  expect(fetcher).not.toHaveBeenCalled();
  expect(s.warnings?.join(' ')).toContain('stagione');
 });

 it('does not reduce a multi-season package to its first season',()=>{
  const url=origin+'/serie-tv/123-multi.html';
  const s=adapter().readPage(doc(page('Example - Stagioni 1 e 2 (2026) HEVC 1080p',mediaInfo,'',false)),url);
  expect(s.variants[0]?.season).toBeUndefined();
 });

 it('retains Italian MediaInfo file and video sizes from closed spoilers',()=>{
  const report=['Generale','Dimensione : 16,3 GiB','Durata : 2 o 0 min','Bitrate totale : 19,3 Mb/s',
   'Video','Formato : HEVC','Bitrate : 17,6 Mb/s','Larghezza : 3.840 pixel','Altezza : 2.076 pixel',
   'Dimensione della traccia : 14,9 GiB (91%)','Audio #1','Dimensione della traccia : 1,27 GiB'].join('\n');
  const s=adapter().readPage(doc(page('Lezioni Di Piano (1993) UHD 2160p UHDrip HDR HEVC',report)),primary);
  expect(s.variants[0]?.technical).toMatchObject({totalBytes:16.3*1024**3,videoBytes:14.9*1024**3,duration:7200,resolution:2160});
 });
});
