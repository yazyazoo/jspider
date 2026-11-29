// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDleAdapter } from '../../src/sites/dle/article';
import type { SiteDefinition } from '../../src/sites/contracts';

const origin = 'https://lostplanet.online';
const url = origin + '/films-hd/1080p/100-alien-1979.html';
const related = origin + '/films-hd/720p/101-alien-1979.html';
const definition: SiteDefinition = { siteId: 'test-dle', siteName: 'Test DLE', origins: [origin],
 articleMatches: [origin+'/*.html',origin+'/index.php*'], searchMatches:[], capabilities:{article:true,search:false} };
const profile = { titleSelector:'#news-title',bodySelector:'.story_c',relatedSelector:'.relate2 a[href]',
 thanksSelector:'#thx [onclick*="tanksForNews"]',categorySelector:'.categories a[href]',
 moviePaths:['/films-hd/'],tvPaths:['/serie-tv/'],featuredPaths:['/vetrina/'],excludedPaths:['/documentari/','/teatro/'] };
const report = 'General\nFile size : 2 GiB\nDuration : 1 h 30 min\nOverall bit rate : 3 Mb/s\nVideo\nFormat : HEVC\nWidth : 1 920 pixels\nHeight : 1 080 pixels\nBit rate : 2 Mb/s\nStream size : 1.5 GiB';
function html(title='Alien (1979) 1080p HEVC', locked=true, extras='') {
 return '<span id="news-title">'+title+'</span><div class="story_c"><div id="thx">'
 +'<a href="https://www.imdb.com/title/tt0078748/">IMDb</a><div class="text_spoiler">'+report.replaceAll('\n','<br>')+'</div>'
 +(locked?'<div class="quote dlehidden">Testo nascosto premi Ringrazia</div><a onclick="tanksForNews(100)">Ringrazia</a>'
 :'<b>Password RAR:</b> TEST<br><a href="https://filestore.me/abcdefghijkl/film.part1.rar">RAR</a><a href="https://filecrypt.cc/Container/ABCD1234.html">Filecrypt</a>')
 +'</div></div>'+extras;
}
const doc=(value=html())=>new DOMParser().parseFromString(value,'text/html');
const response=(value:string,status=200)=>new Response(value,{status});
afterEach(()=>vi.unstubAllGlobals());

describe('shared DLE article adapter',()=>{
 it('trusts a fresh locked related page over old unlocked cached archives',async()=>{
   const fetcher=vi.fn(async()=>response(html('Alien (1979) 720p',false)));
   vi.stubGlobal('fetch',fetcher);
   const d=doc(html(undefined,true,'<ul class="relate2"><li><a href="'+related+'">Alien (1979) 720p</a></li></ul>'));
   const adapter=createDleAdapter(definition,profile);
   expect((await adapter.loadPage!(d,url)).variants[1]?.locked).toBe(false);
   fetcher.mockImplementation(async()=>response(html('Alien (1979) 720p',true)));
   const refreshed=await adapter.loadPage!(d,url);
   expect(refreshed.variants[1]).toMatchObject({locked:true,links:[]});
 });
 it('replaces old unlocked data when fresh thanks confirmation stays locked',async()=>{
   const fetcher=vi.fn(async()=>response(html()));vi.stubGlobal('fetch',fetcher);
   const adapter=createDleAdapter(definition,profile);const d=doc(html(undefined,false));
   await adapter.loadPage!(d,url);
   const result=await adapter.thankSelected!(d,url,['test-dle:100']);
   expect(result.thanks.failed).toHaveLength(1);
   expect(result.context.variants[0]).toMatchObject({locked:true,links:[]});
 });

 it('reads technical data and IMDb before thanks without requests',()=>{
   const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
   const s=createDleAdapter(definition,profile).readPage(doc(),url);
   expect(s).toMatchObject({title:'Alien',year:'1979',imdbId:'tt0078748',mediaKind:'movie',supportsThanks:true});
   expect(s.variants[0]).toMatchObject({locked:true,linksLoaded:false,technical:{resolution:1080,codec:'HEVC',videoBitrate:2000000}});
   expect(fetcher).not.toHaveBeenCalled();
 });
 it('reads archives, collectors and password only from the main body',()=>{
   const s=createDleAdapter(definition,profile).readPage(doc(html(undefined,false,'<aside><a href="https://terabytez.org/aaaaaaaaaaaa">Other</a></aside>')),url);
   expect(s.variants[0]).toMatchObject({locked:false,linksLoaded:true,password:'TEST',links:['https://filestore.me/abcdefghijkl/film.part1.rar'],collectors:['https://filecrypt.cc/Container/ABCD1234.html']});
 });
 it('validates the actual related title and season, excluding misleading labels',async()=>{
   const bad=origin+'/films-hd/1080p/102-another.html';
   const extras='<ul class="relate2"><li><a href="'+related+'">Alien (1979) 720p AVC</a></li>'
    +'<li><a href="'+bad+'">Alien (1979) 1080p</a></li><li><a href="'+origin+'/serie-tv/103-alien.html">Alien - Stagione 1 (1979)</a></li></ul>';
   const fetcher=vi.fn(async(request)=>response(request===related?html('Alien (1979) 720p AVC'):html('Aliens (1979) 1080p').replaceAll('tt0078748', 'tt0090605')));
   vi.stubGlobal('fetch',fetcher);
   const adapter=createDleAdapter(definition,profile);
   const d=doc(html(undefined,true,extras));
   const s=await adapter.loadPage!(d,url);
   expect(s.variants.map(v=>v.articleId)).toEqual(['100','101']);
   expect(fetcher).toHaveBeenCalledTimes(2);
   expect(adapter.readPage(d,url).variants).toHaveLength(2);
 });
 it('thanks selected articles only and confirms fresh state before exposing links',async()=>{
   const fetcher=vi.fn(async(_request,init?:RequestInit)=>response(init?.method==='POST'?'Thanks':html(undefined,fetcher.mock.calls.length<3)));
   vi.stubGlobal('fetch',fetcher);
   const d=doc();const adapter=createDleAdapter(definition,profile);
   const result=await adapter.thankSelected!(d,url,['test-dle:100']);
   expect(result.thanks).toMatchObject({thanked:['test-dle:100'],failed:[]});
   expect(result.context.variants[0]).toMatchObject({locked:false,linksLoaded:true});
   const post=fetcher.mock.calls.find(([,init])=>init?.method==='POST')!;
   expect(post[0]).toBe(origin+'/engine/ajax/thanks.php');
   expect(String(post[1]?.body)).toBe('thanks=tanksForNews&news_id=100');
   expect(post[1]).toMatchObject({credentials:'same-origin',redirect:'error'});
   expect(adapter.readPage(d,url).variants[0]?.locked).toBe(false);
 });
 it('does not claim success while a fresh page is still locked',async()=>{
   vi.stubGlobal('fetch',vi.fn(async()=>response(html())));
   const result=await createDleAdapter(definition,profile).thankSelected!(doc(),url,['test-dle:100']);
   expect(result.thanks.thanked).toEqual([]);
   expect(result.thanks.failed[0]?.error).toMatch(/confermat/i);
 });
 it('never thanks an unknown selection or an already unlocked article',async()=>{
   const fetcher=vi.fn(async(_request: string, _init?: RequestInit)=>response(html(undefined,false)));vi.stubGlobal('fetch',fetcher);
   const adapter=createDleAdapter(definition,profile);
   await expect(adapter.thankSelected!(doc(),url,['other:1'])).rejects.toThrow();
   const result=await adapter.thankSelected!(doc(html(undefined,false)),url,['test-dle:100']);
   expect(result.thanks.already).toEqual(['test-dle:100']);
   expect(fetcher.mock.calls.every(([,init])=>init?.method!=='POST')).toBe(true);
 });
 it('rejects unsafe and unsupported article URLs',()=>{
   const adapter=createDleAdapter(definition,profile);
   for(const value of [origin+'/',origin+'/music/999-album.html',origin+'/serie-tv/documentari/998-doc.html',origin+'/index.php?do=logout',origin+'.evil/films-hd/1-title.html']){
     expect(adapter.matches(value)).toBe(false);
   }
   expect(()=>adapter.readPage(doc('<form>Login</form>'),url)).toThrow();
   expect(adapter.normalizeUrl(url+'?utm_source=test#comment')).toBe(url);
 });
});
