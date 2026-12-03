// @vitest-environment jsdom
/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lostPlanetModule } from '../../src/sites/lostplanet/module';
import movie from '../fixtures/sites/lostplanet/movie.html?raw';
import tv from '../fixtures/sites/lostplanet/tv.html?raw';
const origin='https://lostplanet.online';
const url=origin+'/films-hd/bluray-rip-1080p-x264/186258-smetto-quando-voglio-2-masterclass-2017-mkv-bdrip-1080p-x264-ita-dts-ac3-ping.html';
const tvUrl=origin+'/serie-tv/serie-tv-hd/380378-mobland-stagione-2-2026-1-10-web-dl-2160p-hdr-dv-ita-eng-ddp51-x265-mkv.html';
const doc=(html:string)=>new DOMParser().parseFromString(html,'text/html');
const adapter=lostPlanetModule.article!;
afterEach(()=>vi.unstubAllGlobals());
describe('LostPlanet article adapter',()=>{
 it('discovers the actual LostPlanet related-list layout rather than sidebar articles',async()=>{
   const target=origin+'/films-hd/full-bluray-1080p-i-11/186261-smetto-quando-voglio-2-masterclass-2017-full.html';
   const d=doc(movie.replace('</article></div>','</article><div class="static_c"><ul class="related"><li><a href="'+target+'">Smetto Quando Voglio 2 - Masterclass (2017) Full BluRay 1080p</a></li></ul></div></div>'));
   const fetcher=vi.fn(async()=>new Response(movie.replaceAll('186258','186261')));
   vi.stubGlobal('fetch',fetcher);
   const snapshot=await adapter.loadPage!(d,url);
   expect(fetcher).toHaveBeenCalledTimes(1);
   expect(snapshot.variants.map(v=>v.articleId)).toEqual(['186258','186261']);
 });

 it('reads movie AVInaptic file/video metrics and supported collectors',()=>{
   const s=adapter.readPage(doc(movie),url);
   expect(s.variants[0]?.technical.audio?.map(track=>track.language)).toEqual(['ita','ita','ita']);
   expect(s).toMatchObject({title:'Smetto Quando Voglio 2 - Masterclass',year:'2017',mediaKind:'movie'});
   expect(s.variants[0]).toMatchObject({locked:false,technical:{resolution:1080,codec:'H264',totalBytes:9387318322,videoBytes:7379149994,width:1920,height:800,duration:7161.483},collectors:['https://www.keeplinks.org/p3/abcdefghijklm']});
 });
 it('reads the current TV title and first-episode HDR sample before thanks',()=>{
   const s=adapter.readPage(doc(tv),tvUrl);
   expect(s).toMatchObject({title:'MobLand',year:'2026',mediaKind:'tv',supportsThanks:true});
   expect(s.variants[0]).toMatchObject({locked:true,linksLoaded:false,season:2,technicalSample:true,technical:{resolution:2160,codec:'HEVC',videoBitrate:24700000,duration:2934}});
 });
 it('canonicalizes an ID URL through the article metadata without changing its identity',()=>{
   expect(adapter.readPage(doc(movie),origin+'/index.php?newsid=186258').sourceUrl).toBe(url);
   expect(()=>adapter.readPage(doc(movie),origin+'/index.php?newsid=999')).toThrow(/corrisponde/);
 });
 it.each(['/','/index.php?do=sitemap','/software/1-programma.html','/ebook/1-libro.html'])('rejects non-video or non-article path %s',(path)=>{
   expect(adapter.matches(origin+path)).toBe(false);
 });
});
