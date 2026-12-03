// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { resolveArticleModule } from '../../src/sites/registry';
const report='General\nFile size : 2 GiB\nVideo\nFormat : AVC\nWidth : 1920 pixels\nHeight : 1080 pixels\nBit rate : 5 Mb/s';
function page(site:string,title:string,categories:string[],body=report) {
 const links=categories.map(h=>'<a href="'+h+'">Categoria</a>').join('');
 const tech='<pre>'+body+'</pre>';
 const html=site==='hditaliabits'?'<div class="short-item"><header class="short-head"><h1>'+title+'</h1></header><div class="full-text">'+tech+'</div><div class="short-bottom">'+links+'</div></div>'
 :site==='clubnews'?'<div id="dle-content"><div class="Dwrapper"><h1 id="news-title">'+title+'</h1><div class="entry-content">'+tech+'</div><div class="section_bg">'+links+'</div></div></div>'
 :site==='ctrlhits'?'<div id="maincontent"><h1 id="news-title">'+title+'</h1><div class="postpadding"><div class="desc">'+links+'</div><div id="thx">'+tech+'</div></div></div>'
 :site==='mondowarezz'?'<div id="dle-content"><article class="full"><h1 class="fone">'+title+'</h1><div class="mw-info">'+links+'</div><div class="locandina-short"><div id="thx">'+tech+'</div></div></article></div>'
 :'<div id="dle-content"><article class="story full"><h1 id="news-title">'+title+'</h1><div class="cat">'+links+'</div><div class="story_c">'+tech+'</div></article></div>';
 return new DOMParser().parseFromString(html,'text/html');
}
const cases=[
 ['hditaliabits','https://hditaliabits.online/594742-fomo.html','FOMO - Stagione 1 (2026) 720p',['/televisione-serie-tv/serie-tv-hd/','/film/documentari/'],'tv'],
 ['clubnews','https://clubnews.biz/documentari-sport/documentari/123-documentario.html','Documentario (2026) 1080p',['/documentari-sport/documentari/'],'movie'],
 ['clubnews','https://clubnews.biz/programmi-tv/123-programma.html','Programma - Stagione 1 (2026)',['/programmi-tv/'],'tv'],
 ['ctrlhits','https://ctrlhits.online/doc-sport-tv-hd/123-serie.html','Docuserie - Stagione 1 (2026)',['/documentari-sport-tv/'],'tv'],
 ['mondowarezz','https://mondowarezz.cz/documentari-sport-tv/doc-sport-tv-hd/123-doc.html','Documentario (2026) 1080p',['/documentari-sport-tv/'],'movie'],
 ['mondowarezz','https://mondowarezz.cz/musica/concerti-video-hd/123-concerto.html','Concerto (2026) BluRay',['/musica/','/musica/concerti-video-hd/'],'movie'],
 ['lostplanet','https://lostplanet.online/serie-tv/teatro/123-teatro.html','Teatro (2026) 1080p',['/serie-tv/teatro/'],'tv'],
 ['lostplanet','https://lostplanet.online/musica/video-hd-sd/123-video.html','Concerto (2026) 1080p',['/musica/video-hd-sd/'],'movie'],
 ['hditaliabits','https://hditaliabits.online/123-cartone.html','Cartone - Stagione 1 (2026)',['/anime-e-cartoon/cartoni-animati-hd/'],'tv'],
] as const;
describe('all video categories',()=>{
 it.each(['/documentari-sport-tv-hd/','/documentari-sport-tv-sd/'])('accepts the standalone LostPlanet video category %s without a report',path=>{
  const url='https://lostplanet.online'+path+'123-doc.html';
  expect(resolveArticleModule(url)!.article!.readPage(page('lostplanet','Documentario (2026) 1080p',[path],'Report non ancora disponibile'),url).mediaKind).toBe('movie');
 });

 it('accepts known documentary categories even when the report is not published',()=>{
  const url='https://lostplanet.online/documentari/123-doc.html';
  const result=resolveArticleModule(url)!.article!.readPage(page('lostplanet','Documentario (2026) 1080p',['/documentari/'],'Report non ancora disponibile'),url);
  expect(result.mediaKind).toBe('movie');
 });

 it('discovers the same docuseries season even under a film/documentary URL',async()=>{
  const url='https://hditaliabits.online/123-fomo.html';
  const related='https://hditaliabits.online/film/documentari/124-fomo.html';
  const title='FOMO - Stagione 1 (2026) 720p';
  const d=page('hditaliabits',title,['/televisione-serie-tv/serie-tv-hd/','/film/documentari/']);
  d.body.insertAdjacentHTML('beforeend','<div class="oq-item"><a href="'+related+'">'+title+'</a></div>');
  const fetcher=vi.fn(async()=>new Response(page('hditaliabits',title,['/film/documentari/']).documentElement.outerHTML));
  vi.stubGlobal('fetch',fetcher);
  try {
   const snapshot=await resolveArticleModule(url)!.article!.loadPage!(d,url);
   expect(fetcher).toHaveBeenCalledTimes(1);
   expect(snapshot.variants).toHaveLength(2);
   expect(snapshot.mediaKind).toBe('tv');
  } finally {vi.unstubAllGlobals();}
 });

 it.each(cases)('reads %s video %s', (site,url,title,categories,kind)=>{
  const adapter=resolveArticleModule(url)?.article;expect(adapter,'article routing').toBeTruthy();
  const result=adapter!.readPage(page(site,title,[...categories]),url);
  expect(result.mediaKind).toBe(kind);expect(result.variants[0]?.technical.resolution).toBe(1080);
 });
 it('accepts a new video category when its article contains a real video report',()=>{
  const url='https://ctrlhits.online/nuovi-video/123-video.html';
  const adapter=resolveArticleModule(url)!.article!;
  expect(adapter.readPage(page('ctrlhits','Video (2026)',['/nuovi-video/']),url).mediaKind).toBe('movie');
 });
 it.each(['clubnews','ctrlhits','mondowarezz','lostplanet','hditaliabits'])('rejects books and software metadata on %s even with a copied video report',site=>{
  const host=site==='clubnews'?'clubnews.biz':site==='mondowarezz'?'mondowarezz.cz':site+'.online';
  const url='https://'+host+'/index.php?newsid=123';
  const adapter=resolveArticleModule(url)!.article!;
  for(const category of ['/software/utility/','/ebooks/libri/','/giochi/pc/'])
   expect(()=>adapter.readPage(page(site,'Title (2026)',[category]),url)).toThrow(/non video/i);
 });
 it('does not accept audio-only articles just because they contain archive links',()=>{
  const url='https://hditaliabits.online/123-album.html';
  expect(()=>resolveArticleModule(url)!.article!.readPage(page('hditaliabits','Album (2026) FLAC',['/musica/'],'General\nFormat : FLAC\nAudio\nFormat : FLAC'),url)).toThrow(/non video/i);
 });
 it.each([
  ['/programmi-tv-spettacoli/programmitv/123-show.html','Show - Stagione 1 (2026)','tv'],
  ['/animazione-cartoon/anime-sub-ita/123-anime.html','Anime - Stagione 1 (2026)','tv'],
  ['/musica-e-canzoni/concerti/123-concerto.html','Concerto (2026)','movie'],
 ])('supports Oltre il Paradiso video route %s',(path,title,kind)=>{
  const url='https://oltreilparadiso.fans'+path;
  const doc=new DOMParser().parseFromString('<article class="page"><header class="page__header"><h1>'+title+'</h1></header><div class="page__text"><pre>'+report+'</pre></div></article>','text/html');
  const adapter=resolveArticleModule(url)?.article;expect(adapter).toBeTruthy();
  expect(adapter!.readPage(doc,url).mediaKind).toBe(kind);
 });
});
