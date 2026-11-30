// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveArticleModule } from '../../src/sites/registry';
const origin = 'https://www.ddlitalia.biz';
const primary = origin + '/330655-kokuho-2025-1080p.html';
const other = origin + '/330654-kokuho-2025-720p.html';
const title = 'Kokuho - Il Maestro Di Kabuki (2025) FullHD 1080p Video Untouche';
const report = '[ Info sul file ]\nDimensione: 45,632,786,541 bytes\n[ Info generiche ]\nDurata: 02:55:35 (10535.008 s)\n[ Traccia video ]\nCodec ID: V_MPEG4/ISO/AVC\nRisoluzione: 1920 x 1080\nDimensione stream: 36,881,586,098 bytes\nBitrate (bs): 28006.899518 kbps';
function page(name = title, locked = true, extra = '') {
  return '<h3 id="news-title">' + name + '</h3><div id="full-story"><div id="fbox">'
    + '<a href="https://www.imdb.com/title/tt3597790/">IMDb</a><div class="text_spoiler">' + report.replaceAll('\n', '<br>') + '</div>'
    + (locked ? '<div class="quote">È necessario ringraziare per visualizzare il contenuto nascosto.</div>' : '<b>Password RAR:</b> TEST<br><a href="https://filestore.me/abcdefghijkl/file.rar">RAR</a>')
    + '</div><div id="thx">' + (locked ? '<a onclick="tanksForNews(330655)">Grazie</a>' : 'Ringraziato') + '</div></div>' + extra;
}
const doc = (html = page()) => new DOMParser().parseFromString(html, 'text/html');
const adapter = () => resolveArticleModule(primary)!.article!;
const related = (label: string) => '<ul class="relate2"><li><a href="' + other + '"><span class="relatedtitle">' + label + '</span></a></li></ul>';
afterEach(() => vi.unstubAllGlobals());
describe('DDLItalia article integration', () => {
  it('accepts documentary and TV-program titles but rejects audio/books/software without video evidence',()=>{
    expect(adapter().readPage(doc(page('Docuserie (2026)')),primary).mediaKind).toBe('tv');
    for(const name of ['Libro (2026) EPUB','Album (2026) FLAC','Software (2026)']) {
      const d=doc(page(name));
      d.querySelector('.text_spoiler')!.textContent='General\nFormat : FLAC\nAudio\nFormat : FLAC';
      expect(()=>adapter().readPage(d,primary)).toThrow(/non video/i);
    }
  });

  it('registers exact article URLs and rejects index/home/lookalike domains', () => {
    expect(resolveArticleModule(primary)?.definition.siteId).toBe('ddlitalia');
    expect(resolveArticleModule(origin + '/indice-degli-articoli.html')).toBeNull();
    expect(resolveArticleModule(origin + '/')).toBeNull();
    expect(resolveArticleModule('https://www.ddlitalia.biz.evil.test/1-film.html')).toBeNull();
    expect(adapter().normalizeUrl(primary + '?utm=test#comment')).toBe(primary);
  });
  it('reads IMDb and separate AVInaptic file/video metrics before thanking', () => {
    const s = adapter().readPage(doc(), primary);
    expect(s).toMatchObject({title: 'Kokuho - Il Maestro Di Kabuki', year:'2025', mediaKind:'movie', imdbId:'tt3597790', supportsThanks:true, thanksMode:'selection'});
    expect(s.variants[0]).toMatchObject({key:'ddlitalia:330655', articleUrl:primary, locked:true, linksLoaded:false, technical:{resolution:1080, codec:'H264', category:'untouched', totalBytes:45632786541, videoBytes:36881586098, videoBitrate:28006899.518, duration:10535.008}});
  });
  it('retains TV season and rejects unreadable/login documents', () => {
    expect(adapter().readPage(doc(page('MobLand - Stagione 2 (2026) WEB-DL 2160p')), primary))
      .toMatchObject({title:'MobLand', mediaKind:'tv', variants:[{season:2, technicalSample:true}]});
    expect(() => adapter().readPage(doc('<form>Login</form>'), primary)).toThrow();
  });
  it('reads supported archives/password and reports unsupported collectors', () => {
    const html = page(title, false).replace('</div><div id="thx">','<a href="https://filecrypt.cc/Container/ABC.html">Collector</a></div><div id="thx">');
    expect(adapter().readPage(doc(html), primary).variants[0]).toMatchObject({password:'TEST', links:['https://filestore.me/abcdefghijkl/file.rar'], locked:false, linksLoaded:true, unsupportedCollectors:['https://filecrypt.cc/Container/ABC.html'], linkError:expect.stringContaining('Filecrypt')});
  });
  it('retains Keeplinks for explicit manual unlock without requesting the container', () => {
    const url = 'https://www.keeplinks.org/p3/a9ps9cd2v242z';
    const html = page(title, false).replace('</div><div id="thx">','<a href="' + url + '">Mirror</a></div><div id="thx">');
    expect(adapter().readPage(doc(html), primary).variants[0]?.collectors).toEqual([url]);
  });
  it('loads only linked matching versions with independent provenance', async () => {
    const d = doc(page(title, true, related('Kokuho - Il Maestro Di Kabuki (2025) HD 720p')));
    const fetcher = vi.fn(async () => new Response(page('Kokuho - Il Maestro Di Kabuki (2025) HD 720p')));
    vi.stubGlobal('fetch', fetcher);
    const s = await adapter().loadPage!(d, primary);
    expect(s.variants.map(v=>v.articleUrl)).toEqual([primary,other]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(adapter().readPage(d,primary).variants).toHaveLength(2);
  });
  it('rejects another season or conflicting IMDb and warns on related HTTP failures', async () => {
    const tv = 'MobLand - Stagione 2 (2026) HD 1080p';
    const d = doc(page(tv,true,related('MobLand - Stagione 2 (2026) HD 720p')));
    vi.stubGlobal('fetch', vi.fn(async()=>new Response(page('MobLand - Stagione 1 (2026) HD 720p'))));
    expect((await adapter().loadPage!(d,primary)).variants).toHaveLength(1);
    vi.stubGlobal('fetch', vi.fn(async()=>new Response(page(tv).replace('tt3597790','tt9999999'))));
    expect((await adapter().loadPage!(d,primary)).variants).toHaveLength(1);
    vi.stubGlobal('fetch', vi.fn(async()=>new Response('Unavailable',{status:503})));
    expect((await adapter().loadPage!(d,primary)).warnings?.join(' ')).toContain('503');
  });
  it('thanks selected article and confirms fresh unlocked links without refresh', async () => {
    const d = doc(); let posted = false;
    vi.stubGlobal('fetch', vi.fn(async(url:string,init?:RequestInit)=>{
      if(init?.method==='POST') {
        expect(url).toBe(origin+'/engine/ajax/thankspro.php');
        expect(new URLSearchParams(String(init.body)).get('news_id')).toBe('330655');
        posted=true; return new Response('ok');
      }
      return new Response(page(title,!posted));
    }));
    const result = await adapter().thankSelected!(d,primary,['ddlitalia:330655']);
    expect(result.thanks).toMatchObject({thanked:['ddlitalia:330655'],failed:[]});
    expect(result.context.variants[0]?.links).toEqual(['https://filestore.me/abcdefghijkl/file.rar']);
    expect(adapter().readPage(d,primary).variants[0]?.locked).toBe(false);
  });
  it('does not assume HTTP 200 means thank success and rejects changed identity', async () => {
    const d=doc();
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(page())));
    const result=await adapter().thankSelected!(d,primary,['ddlitalia:330655']);
    expect(result.thanks.thanked).toEqual([]);
    expect(result.thanks.failed[0]?.error).toContain('confermato');
    expect(result.context.variants[0]?.locked).toBe(true);
    const fetcher=vi.fn(async()=>new Response(page('Other (2025) HD 1080p')));
    vi.stubGlobal('fetch',fetcher);
    expect((await adapter().thankSelected!(d,primary,['ddlitalia:330655'])).thanks.failed).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('does not post for already unlocked articles or unknown selection', async () => {
    const d=doc(page(title,false));
    const fetcher=vi.fn(async()=>new Response(page(title,false))); vi.stubGlobal('fetch',fetcher);
    expect((await adapter().thankSelected!(d,primary,['ddlitalia:330655'])).thanks.already).toEqual(['ddlitalia:330655']);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await expect(adapter().thankSelected!(d,primary,['unknown'])).rejects.toThrow('Seleziona');
  });

  it('keeps unlocked links after sidebar refresh while the source DOM has not changed', async () => {
    const d=doc(); let posted=false;
    vi.stubGlobal('fetch',vi.fn(async(_url:string,init?:RequestInit)=>{
      if(init?.method==='POST'){posted=true;return new Response('ok');}
      return new Response(page(title,!posted));
    }));
    await adapter().thankSelected!(d,primary,['ddlitalia:330655']);
    expect((await adapter().loadPage!(d,primary)).variants[0]?.links).toHaveLength(1);
  });
  it('reads text-only bare host IDs from closed spoilers without mixing the hosts', () => {
    const html=page(title,false).replace('<a href="https://filestore.me/abcdefghijkl/file.rar">RAR</a>',
      '<div class="text_spoiler" style="display:none">https://filestore.me/abcdefghijkl<br>https://terabytez.org/123456789abc<br></div>');
    expect(adapter().readPage(doc(html),primary).variants[0]?.links)
      .toEqual(['https://filestore.me/abcdefghijkl','https://terabytez.org/123456789abc']);
  });

  it('drops old related variants after a same-document article identity change', async () => {
    const d=doc(page(title,true,related('Kokuho - Il Maestro Di Kabuki (2025) HD 720p')));
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(page('Kokuho - Il Maestro Di Kabuki (2025) HD 720p'))));
    await adapter().loadPage!(d,primary);
    d.documentElement.innerHTML=page('Other Film (2025) HD 1080p',false);
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(page('Other Film (2025) HD 1080p',false))));
    const result=await adapter().thankSelected!(d,primary,['ddlitalia:330655']);
    expect(result.context.variants).toHaveLength(1);
    expect(result.context.title).toBe('Other Film');
  });

  it('preserves newly unlocked links when an earlier related-page refresh completes late', async () => {
    const d=doc(page(title,true,related('Kokuho - Il Maestro Di Kabuki (2025) HD 720p')));
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(page('Kokuho - Il Maestro Di Kabuki (2025) HD 720p'))));
    await adapter().loadPage!(d,primary);
    let release!:()=>void;
    const waiting=new Promise<void>(resolve=>{release=resolve;});
    let posted=false;
    vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
      if(url===other){await waiting;return new Response(page('Kokuho - Il Maestro Di Kabuki (2025) HD 720p'));}
      if(init?.method==='POST'){posted=true;return new Response('ok');}
      return new Response(page(title,!posted));
    }));
    const refreshing=adapter().loadPage!(d,primary);
    const result=await adapter().thankSelected!(d,primary,['ddlitalia:330655']);
    release();
    expect(result.context.variants[0]?.locked).toBe(false);
    const refreshed=await refreshing;
    expect(refreshed.variants[0]?.locked).toBe(false);
    expect(refreshed.variants[0]?.links).toHaveLength(1);
  });

  it('keeps a newly unlocked related version if an overlapping refresh fails to read it', async () => {
    const alternateTitle='Kokuho - Il Maestro Di Kabuki (2025) HD 720p';
    const d=doc(page(title,true,related(alternateTitle)));
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(page(alternateTitle))));
    await adapter().loadPage!(d,primary);
    let release!:()=>void;
    const waiting=new Promise<void>(resolve=>{release=resolve;});
    let otherReads=0, posted=false;
    vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
      if(init?.method==='POST'){posted=true;return new Response('ok');}
      if(url===other && ++otherReads===1){await waiting;return new Response('Unavailable',{status:503});}
      return new Response(page(alternateTitle,!posted));
    }));
    const refreshing=adapter().loadPage!(d,primary);
    const result=await adapter().thankSelected!(d,primary,['ddlitalia:330654']);
    release();
    expect(result.thanks.thanked).toEqual(['ddlitalia:330654']);
    const refreshed=await refreshing;
    expect(refreshed.variants.find(v=>v.key==='ddlitalia:330654')?.links).toHaveLength(1);
    expect(refreshed.warnings?.join(' ')).toContain('503');
  });
});
