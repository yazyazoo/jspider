// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/sites/titanhd/article.html?raw';
import { matchesGlobalIdentity } from '../src/search/identity';
import type { ThanksResult } from '../src/sites/contracts';
import { siteModules } from '../src/sites/registry';
import { createSiteDocumentReader, handleSearchContent } from '../src/search/content-transport';
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
describe('authenticated document transport',()=>{
 it('refuses another origin before issuing a request',async()=>{
 const fetcher=vi.fn();
 await expect(createSiteDocumentReader('https://titanhd.space',undefined,fetcher)('https://example.com/')).rejects.toThrow(/autorizzata/);
 expect(fetcher).not.toHaveBeenCalled();
 });
 it('uses read-only credentialed requests and inert DOM parsing',async()=>{
 const fetcher=vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit)=>new Response('<h1>Title</h1><script>globalThis.searchExecuted=true</script>',{status:200}));
 const read=createSiteDocumentReader('https://titanhd.space',undefined,fetcher);
 const result=await read('https://titanhd.space/catalogo/12');
 expect(result.document.querySelector('h1')?.textContent).toBe('Title');
 expect((globalThis as Record<string,unknown>).searchExecuted).toBeUndefined();
 expect(fetcher.mock.calls[0]?.[1]).toMatchObject({credentials:'same-origin',redirect:'error',cache:'no-store'});
 expect(fetcher.mock.calls[0]?.[1]).not.toHaveProperty('method','POST');
 });
 it('maps canonical aliases to the authenticated tab origin',async()=>{
 const fetcher=vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit)=>new Response('<h1>Title</h1>',{status:200}));
 const read=createSiteDocumentReader('https://www.clubnews.biz',undefined,fetcher,['https://clubnews.biz','https://www.clubnews.biz']);
 const page=await read('https://clubnews.biz/index.php?do=search');
 expect(fetcher.mock.calls[0]?.[0]).toBe('https://www.clubnews.biz/index.php?do=search');
 expect(page.url).toBe('https://clubnews.biz/index.php?do=search');
 await expect(read('https://ctrlhits.online/')).rejects.toThrow(/autorizzata/);
 });
 it('does not report access failures as an empty document',async()=>{
 const fetcher=vi.fn(async()=>new Response('denied',{status:403}));
 await expect(createSiteDocumentReader('https://titanhd.space',undefined,fetcher)('https://titanhd.space/catalogo/12')).rejects.toThrow(/403/);
 });
 it('checks fresh identity before any paid thanks',async()=>{
 const adapter=siteModules.find(site=>site.definition.siteId==='titanhd')!.article!;
 const current=adapter.readPage(new DOMParser().parseFromString(fixture,'text/html'),'https://titanhd.space/catalogo/12');
 const thanks=vi.spyOn(adapter,'thankSelected');
 vi.stubGlobal('fetch',vi.fn(async()=>new Response(fixture,{status:200})));
 await expect(handleSearchContent({action:'search.article',siteId:'titanhd',url:current.sourceUrl,thank:true,variantKeys:[current.variants[0]!.key],
 expectedQuery:{title:'Alien',year:'1979',mediaKind:'movie',profile:'4k1080',limitMbps:0}},'https://titanhd.space')).rejects.toThrow(/Identità/);
 expect(thanks).not.toHaveBeenCalled();
 });
 it('preserves freshly verified original-title aliases through thanks and merge',async()=>{
 const adapter=siteModules.find(site=>site.definition.siteId==='titanhd')!.article!;
 const base=adapter.readPage(new DOMParser().parseFromString(fixture,'text/html'),'https://titanhd.space/catalogo/12');
 const snapshot={...base,title:'Il passeggero',year:'1979',imdbId:''};
 vi.spyOn(adapter,'readPage').mockReturnValue(snapshot);
 const thanks=vi.spyOn(adapter,'thankSelected').mockResolvedValue({context:snapshot,thanks:{thanked:[snapshot.variants[0]!.key],already:[],failed:[]}});
 vi.stubGlobal('fetch',vi.fn(async()=>new Response('<p>Titolo originale: Alien</p>',{status:200})));
 const expectedQuery={title:'Alien',year:'1979',mediaKind:'movie',profile:'4k1080',limitMbps:0} as const;
 const result=await handleSearchContent({action:'search.article',siteId:'titanhd',url:base.sourceUrl,thank:true,variantKeys:[snapshot.variants[0]!.key],expectedQuery},'https://titanhd.space') as ThanksResult;
 expect(thanks).toHaveBeenCalledTimes(1);
 expect(matchesGlobalIdentity(expectedQuery,result.context,result.context.variants[0]!).matches).toBe(true);
 });

 it('retains the initially discovered article date after an identity-mismatch reread omits it',async()=>{
 const adapter=siteModules.find(site=>site.definition.siteId==='titanhd')!.article!;
 const url='https://titanhd.space/catalogo/12';
 const base=adapter.readPage(new DOMParser().parseFromString(fixture,'text/html'),url);
 const expectedQuery={title:base.title,year:base.year,mediaKind:base.mediaKind||'movie',profile:'4k1080',limitMbps:0} as const;
 vi.spyOn(adapter,'thankSelected').mockResolvedValue({context:{...base,title:'Other title'},thanks:{thanked:[base.variants[0]!.key],already:[],failed:[]}});
 const dated='<meta property="article:published_time" content="2026-12-07">'+fixture;
 const fetcher=vi.fn().mockResolvedValueOnce(new Response(dated)).mockResolvedValueOnce(new Response(fixture));
 vi.stubGlobal('fetch',fetcher);

 const result=await handleSearchContent({action:'search.article',siteId:'titanhd',url,thank:true,variantKeys:[base.variants[0]!.key],expectedQuery},'https://titanhd.space') as ThanksResult;

 expect(fetcher).toHaveBeenCalledTimes(2);
 expect(result.context.articlePublishedOn).toBe('2026-12-07');
 });

 it('reloads an already unlocked container without issuing another thanks',async()=>{
  const adapter=siteModules.find(site=>site.definition.siteId==='laforestaincantata')!.article!;
  const url='https://laforestaincantata.me/index.php?newsid=123';
  const title='Whalefall (2026) WebDL Tutte Le Codifiche Disponibili';
  const locked='<meta property="og:title" content="'+title+'"><div id="full-story"><div id="thx"><a onclick="tanksForNews(123)">Ringrazia</a></div></div>';
  const old=adapter.readPage(new DOMParser().parseFromString(locked,'text/html'),url);
  const fresh='<meta property="og:title" content="'+title+'"><div id="full-story"><article data-film-version-card><div class="film-version-card-read__badge">WebDL 1080p</div><a href="https://terabytez.org/abcdefghijkl/Film.rar">Link</a></article></div>';
  const thank=vi.spyOn(adapter,'thankSelected');
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(fresh)));
  const result=await handleSearchContent({action:'search.article',siteId:old.siteId,url,thank:true,expandContainer:true,variantKeys:[old.variants[0]!.key],
   expectedQuery:{title:'Whalefall',year:'2026',mediaKind:'movie',profile:'4k1080',limitMbps:0}},new URL(url).origin) as ThanksResult;
  expect(thank).not.toHaveBeenCalled(); expect(result.thanks.already).toEqual([old.variants[0]!.key]);
  expect(result.thanks.replacements?.[old.variants[0]!.key]).toEqual(result.context.variants.map(variant=>variant.key));
 });

 it('only answers readiness probes in the configured site context',async()=>{
 await expect(handleSearchContent({action:'search.ping',siteId:'titanhd'},'https://titanhd.space')).resolves.toBe(true);
 await expect(handleSearchContent({action:'search.ping',siteId:'titanhd'},'https://example.com')).rejects.toThrow(/autorizzato/);
 });
});

it('rechecks strong identity on the fresh page before an automatic thanks, including missing-year ambiguity',async()=>{
 const adapter=siteModules.find(site=>site.definition.siteId==='titanhd')!.article!;
 const base=adapter.readPage(new DOMParser().parseFromString(fixture,'text/html'),'https://titanhd.space/catalogo/12');
 const query={title:base.title,year:base.year||'2021',mediaKind:base.mediaKind||'movie',profile:'4k1080' as const,limitMbps:0};
 const read=vi.spyOn(adapter,'readPage');const thanks=vi.spyOn(adapter,'thankSelected');
 vi.stubGlobal('fetch',vi.fn(async()=>new Response(fixture)));
 read.mockReturnValue({...base,year:'',imdbId:''});
 await expect(handleSearchContent({action:'search.article',siteId:'titanhd',url:base.sourceUrl,thank:true,requireExactIdentity:true,variantKeys:[base.variants[0]!.key],expectedQuery:query},'https://titanhd.space')).rejects.toThrow(/Identità non certa/);
 expect(thanks).not.toHaveBeenCalled();
 read.mockReturnValue({...base,title:'Other title'});
 await expect(handleSearchContent({action:'search.article',siteId:'titanhd',url:base.sourceUrl,thank:true,requireExactIdentity:true,variantKeys:[base.variants[0]!.key],expectedQuery:query},'https://titanhd.space')).rejects.toThrow(/Identità non certa/);
 expect(thanks).not.toHaveBeenCalled();
});
