// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hdiItaliaBitsModule } from '../../src/sites/hditaliabits/module';
import { resolveArticleModule } from '../../src/sites/registry';
const adapter = hdiItaliaBitsModule.article!;
const origin = 'https://hditaliabits.online';
const url = origin + '/595093-coyote-vs-acme.html';
const rar = (name: string) => 'https://terabytez.org/abcdefghijkl/' + name + '.part01.rar';
const report = (width=3840, bitrate=65) => 'General\nFile size : 50 GiB\nDuration : 1 h 42 min\nOverall bit rate : 70 Mb/s\nVideo\nFormat : HEVC\nWidth : '+width+' pixels\nHeight : '+(width===3840?2160:804)+' pixels\nBit rate : '+bitrate+' Mb/s\nStream size : 45 GiB';
function html(locked=true, extras='', category='/film/4k-uhd-untouched-2160p/') {
 return '<div class="short-item"><header class="short-head"><h1>Coyote vs. Acme (2026) 4k VU / 1080p</h1></header>'
 +'<div class="full-text"><a href="https://www.imdb.com/title/tt1754850/">IMDb</a>'
 +'<section class="dl-picker" data-dl-kind="film" data-dl-page="595093">'
 +['v1','v2'].map((v,i)=>'<button class="dl-picker__version" data-dl-quality="'+v+'" title="Coyote vs. Acme (2026) '+(i?'1080p HEVC':'2160p HEVC Untouched')+'"></button>'
 +'<div class="dl-picker__detail" data-dl-quality="'+v+'" data-dl-package="Coyote vs. Acme (2026) - '+(i?'1080p HEVC':'2160p HEVC Untouched')+'" '+(i?'hidden':'')+'>'
 +(locked?'<div class="dl-picker__locked"><button data-dl-action="thanks" data-dl-news="595093">Ringrazia</button></div>'
 :'<div class="dl-picker__version-links">'+rar(v)+'<br>https://filecrypt.cc/Container/ABCD123'+i+'.html</div>')
 +'<details><pre class="dl-picker__raw">'+report(i?1920:3840,i?5:65)+'</pre></details></div>').join('')
 +'</section></div><div class="short-bottom"><a href="'+origin+category+'">Categoria</a></div>'
 +'<div id="thx">'+(locked?'<a onclick="tanksForNews(595093)">Ringrazia</a>':'Grazie ricevuti')+'</div></div>'+extras;
}
const doc=(text=html())=>new DOMParser().parseFromString(text,'text/html');
afterEach(()=>vi.unstubAllGlobals());
describe('HDItaliaBits',()=>{

 it('counts nested pre/code MediaInfo once without changing the technical data',()=>{
   const base=adapter.readPage(doc(html(false)),url);
   const d=doc(html(false));
   for(const pre of d.querySelectorAll('pre')){
     const code=d.createElement('code');code.className='dl-picker__raw hljs';code.textContent=pre.textContent;
     pre.replaceChildren(code);
   }
   const result=adapter.readPage(d,url);
   expect(result.variants.map(v=>v.technical)).toEqual(base.variants.map(v=>v.technical));
   expect(result.warnings).toEqual([]);
 });
 it('still reports genuinely different technical reports inside the same quality',()=>{
   const d=doc(html(false)), extra=d.createElement('pre');
   extra.textContent=report(1920,12);
   d.querySelector('.dl-picker__detail')!.append(extra);
   const result=adapter.readPage(d,url);
   expect(result.warnings?.some(w=>w.includes('Più report'))).toBe(true);
   expect(result.variants[0]!.technical.videoBitrate).toBe(65000000);
 });
 it('does not warn about a missing season for a complete series whose panels already identify every season',async()=>{
   const d=doc(html(false).replaceAll('Coyote vs. Acme (2026)','Example - Serie Completa (2026)')
     .replaceAll('/film/4k-uhd-untouched-2160p/','/televisione-serie-tv/serie-tv-hd/'));
   const picker=d.querySelector('.dl-picker')!;
   const first=d.createElement('div');first.className='dl-picker__season';first.setAttribute('data-dl-season','1');
   first.append(...picker.childNodes);picker.append(first);
   for(const season of ['2','3']){const next=first.cloneNode(true) as Element;next.setAttribute('data-dl-season',season);picker.append(next);}
   const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
   const result=await adapter.loadPage!(d,url);
   expect(result.variants.map(v=>v.season)).toEqual([1,1,2,2,3,3]);
   expect(result.warnings).toEqual([]);expect(fetcher).not.toHaveBeenCalled();
 });
 it('retains the discovery warning if the series seasons really are unknown',async()=>{
   const d=doc(html(false).replaceAll('Coyote vs. Acme (2026)','Example - Serie Completa (2026)')
     .replaceAll('/film/4k-uhd-untouched-2160p/','/televisione-serie-tv/serie-tv-hd/'));
   vi.stubGlobal('fetch',vi.fn());
   const result=await adapter.loadPage!(d,url);
   expect(result.variants.every(v=>v.season===undefined)).toBe(true);
   expect(result.warnings).toContain('Altre codifiche non aggregate: anno o stagione non identificati.');
 });

 it('routes its own flat article URLs without treating them as Titan',()=>{
   expect(resolveArticleModule(url)?.definition.siteId).toBe('hditaliabits');
   expect(adapter.normalizeUrl(url+'?utm_source=test#links')).toBe(url);
   expect(adapter.matches(origin+'/index.php?newsid=595093')).toBe(true);
   for(const bad of [origin+'/',origin+'/index.php?do=sitemap','https://titanhd.space/catalogo/595093',
     origin+'/software/123-programma.html','http://hditaliabits.online/123-film.html',origin+'/index.php?newsid=1&do=delete'])
     expect(adapter.matches(bad),bad).toBe(false);
 });
 it('reads hidden quality panels with their own report and stable key',()=>{
   const snapshot=adapter.readPage(doc(),url);
   expect(snapshot).toMatchObject({siteId:'hditaliabits',title:'Coyote vs. Acme',year:'2026',mediaKind:'movie',imdbId:'tt1754850'});
   expect(snapshot.variants).toHaveLength(2);
   expect(snapshot.variants[0]).toMatchObject({key:'hditaliabits:595093:v1',articleUrl:url,locked:true,technical:{resolution:2160,videoBitrate:65000000}});
   expect(snapshot.variants[1]).toMatchObject({key:'hditaliabits:595093:v2',locked:true,technical:{resolution:1080,videoBitrate:5000000}});
 });
 it('uses package quality when the tooltip title omits the resolution',()=>{
   const d=doc();const button=d.querySelectorAll('.dl-picker__version')[1]!;
   button.setAttribute('title','Coyote vs. Acme (2026) Full BluRay AVC');
   d.querySelectorAll('.dl-picker__raw')[1]?.remove();
   const variant=adapter.readPage(d,url).variants[1]!;
   expect(variant.technical.resolution).toBe(1080);
   expect(variant.packageName).toBe('Coyote vs. Acme (2026) - 1080p HEVC');
 });
 it('keeps archives and collectors confined to their own panel',()=>{
   const snapshot=adapter.readPage(doc(html(false,'<aside>'+rar('outside')+'</aside>')),url);
   expect(snapshot.variants[0]?.links).toEqual([rar('v1')]);
   expect(snapshot.variants[1]?.links).toEqual([rar('v2')]);
   expect(snapshot.variants[1]?.collectors).toEqual(['https://filecrypt.cc/Container/ABCD1231.html']);
 });
 it('retains a ControlC paste as its own collector instead of treating it as Keeplinks',()=>{
   const controlc='https://controlc.com/ipv9jl71';
   const d=doc(html(false));
   d.querySelector('.dl-picker__version-links')!.append(document.createTextNode('\n'+controlc));
   expect(adapter.readPage(d,url).variants[0]?.collectors).toEqual([
     'https://filecrypt.cc/Container/ABCD1230.html',controlc,
   ]);
 });
 it('does not borrow the first quality report when another quality lacks one',()=>{
   const d=doc(); d.querySelectorAll('.dl-picker__raw')[1]?.remove();
   expect(adapter.readPage(d,url).variants[1]?.technical.videoBitrate).toBeNull();
 });
 it('reads legacy series links from raw fields without executing page scripts',()=>{
   const d=doc('<div class="short-item"><header class="short-head"><h1>La famiglia Panini - Stagione 1 (2026) [2/6] 1080p</h1></header>'
    +'<div class="full-text"><pre>'+report(1920,6)+'</pre><div id="campo-aggiuntivo">'+rar('PaniniS01E01')+'<br>'+rar('PaniniS01E02')+'</div>'
    +'<script>throw new Error("must not execute")</script></div><div class="short-bottom"><a href="/televisione-serie-tv/serie-tv-hd/">Serie</a></div></div>');
   const s=adapter.readPage(d,origin+'/594725-la-famiglia-panini.html');
   expect(s.variants).toHaveLength(1);
   expect(s.variants[0]).toMatchObject({season:1,technicalSample:true,links:[rar('PaniniS01E01'),rar('PaniniS01E02')],locked:false});
   expect(s.mediaKind).toBe('tv');
 });
 it('refuses software metadata even for flat numeric article paths',()=>{
   expect(()=>adapter.readPage(doc(html(true,'','/software/')),url)).toThrow(/Categoria/);
 });
 it('thanks a multi-quality article once and confirms all requested panels freshly',async()=>{
   const fetcher=vi.fn(async(_target:unknown,init?:RequestInit)=>new Response(init?.method==='POST'?'ok':html(fetcher.mock.calls.length<3)));
   vi.stubGlobal('fetch',fetcher);
   const a=hdiItaliaBitsModule.article!;const d=doc();
   const result=await a.thankSelected!(d,url,['hditaliabits:595093:v1','hditaliabits:595093:v2']);
   expect(result.thanks).toEqual({thanked:['hditaliabits:595093:v1','hditaliabits:595093:v2'],already:[],failed:[]});
   expect(fetcher.mock.calls.filter(([,init])=>init?.method==='POST')).toHaveLength(1);
   expect(fetcher.mock.calls).toHaveLength(3);
   expect(result.context.variants.map(v=>v.links)).toEqual([[rar('v1')],[rar('v2')]]);
 });
 it('does not confirm thanks when fresh selected panels remain locked or disappear',async()=>{
   vi.stubGlobal('fetch',vi.fn(async()=>new Response(html())));
   const result=await adapter.thankSelected!(doc(),url,['hditaliabits:595093:v1']);
   expect(result.thanks.failed).toHaveLength(1);
   expect(result.context.variants[0]?.locked).toBe(true);
 });
 it('rejects mismatched picker article IDs and duplicate quality identifiers',()=>{
   const wrong=doc();wrong.querySelector('.dl-picker')!.setAttribute('data-dl-page','123');
   expect(()=>adapter.readPage(wrong,url)).toThrow(/altro articolo/);
   const duplicate=doc();duplicate.querySelectorAll('.dl-picker__detail')[1]!.setAttribute('data-dl-quality','v1');
   expect(()=>adapter.readPage(duplicate,url)).toThrow(/ambiguo/);
 });
 it('does not confirm a selected quality which disappeared after thanks',async()=>{
   let posted=false;
   vi.stubGlobal('fetch',vi.fn(async(_target:unknown,init?:RequestInit)=>{
     if(init?.method==='POST'){posted=true;return new Response('ok');}
     const d=doc(html(!posted));if(posted)d.querySelectorAll('.dl-picker__detail')[1]?.remove();
     return new Response(d.documentElement.outerHTML);
   }));
   const result=await adapter.thankSelected!(doc(),url,['hditaliabits:595093:v2']);
   expect(result.thanks.thanked).toEqual([]);
   expect(result.thanks.failed[0]?.error).toMatch(/non più disponibile/);
 });
 it('uses GET only for an already thanked multi-quality article',async()=>{
   const fetcher=vi.fn(async()=>new Response(html(false)));vi.stubGlobal('fetch',fetcher);
   const result=await adapter.thankSelected!(doc(html(false)),url,['hditaliabits:595093:v1','hditaliabits:595093:v2']);
   expect(result.thanks.already).toHaveLength(2);expect(fetcher).toHaveBeenCalledTimes(1);
   expect(fetcher.mock.calls.every(call=>(call as unknown[]).length<2 || (call as unknown[])[1]===undefined || ((call as unknown[])[1] as RequestInit).method==='GET')).toBe(true);
 });

 it('uses the season package name rather than the sample episode filename',()=>{
   const d=doc(html(false).replaceAll('Coyote vs. Acme (2026)','Blade Runner 2099 - Stagione 1 (2026)')
     .replaceAll('/film/4k-uhd-untouched-2160p/','/televisione-serie-tv/serie-tv-hd/'));
   const picker=d.querySelector('.dl-picker')!;
   const season=d.createElement('div');season.className='dl-picker__season';season.setAttribute('data-dl-season','1');
   season.append(...picker.childNodes);picker.append(season);
   season.querySelector('.dl-picker__version')!.setAttribute('title','Blade.Runner.2099.S01E01.2160p.AMZN.WEB-DL.HEVC.mkv');
   const result=adapter.readPage(d,url);
   expect(result.variants[0]).toMatchObject({key:'hditaliabits:595093:s1:v1',season:1,technicalSample:true,
     packageName:'Blade Runner 2099 - Stagione 1 (2026) - 2160p HEVC Untouched'});
   expect(result.variants[0]?.packageName).not.toContain('S01E01');
 });
 it('separates reused quality identifiers across different season panels',()=>{
   const d=doc(html(false).replaceAll('Coyote vs. Acme (2026)','Example - Stagioni 1-2 (2026)')
     .replaceAll('/film/4k-uhd-untouched-2160p/','/televisione-serie-tv/serie-tv-hd/'));
   const picker=d.querySelector('.dl-picker')!;
   const first=d.createElement('div');first.className='dl-picker__season';first.setAttribute('data-dl-season','1');
   first.append(...picker.childNodes);picker.append(first);
   const second=first.cloneNode(true) as Element;second.setAttribute('data-dl-season','2');picker.append(second);
   const variants=adapter.readPage(d,url).variants;
   expect(variants.map(v=>v.key)).toEqual(['hditaliabits:595093:s1:v1','hditaliabits:595093:s1:v2','hditaliabits:595093:s2:v1','hditaliabits:595093:s2:v2']);
   expect(variants.map(v=>v.season)).toEqual([1,1,2,2]);
 });

 it('loads only verified related editions of the same title',async()=>{
   const alternative=origin+'/587286-coyote-vs-acme.html';
   vi.stubGlobal('fetch',vi.fn(async()=>new Response(html(false).replaceAll('595093','587286'))));
   const d=doc(html(true,'<div class="oq-item"><a href="'+alternative+'">Coyote vs. Acme (2026) 1080p</a></div>'
     +'<div class="oq-item"><a href="'+origin+'/123-other.html">Other (2026)</a></div>'));
   const result=await adapter.loadPage!(d,url);
   expect(result.variants).toHaveLength(4);
   expect(result.variants[2]?.articleUrl).toBe(alternative);
   expect(fetch).toHaveBeenCalledTimes(1);
 });
});
