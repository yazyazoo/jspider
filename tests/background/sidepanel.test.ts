import { describe, expect, it, vi } from 'vitest';
import { handleActionClick, isSupportedOverlayUrl } from '../../src/background/sidepanel';

describe('JSpider action routing', () => {
  it.each([
    'https://hditaliabits.online/595093-coyote-vs-acme.html',
    'https://clubnews.biz/film/filmhd-1080/123-film-2026.html',
    'https://www.clubnews.biz/sezione-serie-tv/serie-tv-hd/124-serie-2026.html',
    'https://ctrlhits.online/films-hd/1080p/125-film-2026.html',
    'https://mondowarezz.cz/vetrina/126-film-2026.html',
    'https://lostplanet.online/serie-tv/serie-tv-hd/127-serie-2026.html',
  ])('opens the overlay from the extension icon on %s',async(url)=>{
    const sendMessage=vi.fn().mockResolvedValue({ok:true});
    expect(isSupportedOverlayUrl(url)).toBe(true);
    await expect(handleActionClick({id:42,url},{sendMessage})).resolves.toBe(true);
    expect(sendMessage).toHaveBeenCalledWith(42,{target:'content',action:'overlay.reload'});
  });

  it('does not open the overlay on new site homes, catalogs or excluded sections',()=>{
    for(const url of [
      'https://clubnews.biz/index.php?do=sitemap',
      'https://ctrlhits.online/',
      'https://mondowarezz.cz/films/',
      'https://lostplanet.online/software/123-programma.html',
    ]) expect(isSupportedOverlayUrl(url),url).toBe(false);
  });


  it('recognizes only exact supported title and article URLs', () => {
    expect(isSupportedOverlayUrl('https://titanhd.space/catalogo/14481')).toBe(true);
    expect(isSupportedOverlayUrl('https://oltreilparadiso.tel/film/webdl-1080/123-film.html')).toBe(true);
    expect(isSupportedOverlayUrl('https://oltreilparadiso.dad/serie-tv/seri-tvhd-completaita/1208020-i-12-segni-di-valentina-stagione-1-2026-mkv-webdl-720p-e-ac3-ita-eng-por.html')).toBe(true);
    expect(isSupportedOverlayUrl('https://oltreilparadiso.fans/film/webdl-1080/123-film.html')).toBe(true);
    expect(isSupportedOverlayUrl('https://oltreilparadiso.fans/film/')).toBe(false);
    expect(isSupportedOverlayUrl('https://oltreilparadiso.fans/libreria/123-libro.html')).toBe(false);
    expect(isSupportedOverlayUrl('https://www.ddlitalia.biz/330655-kokuho.html')).toBe(true);
    expect(isSupportedOverlayUrl('https://www.ddlitalia.biz/indice-degli-articoli.html')).toBe(false);
    expect(isSupportedOverlayUrl('https://laforestaincantata.me/index.php?newsid=77')).toBe(true);
    expect(isSupportedOverlayUrl('https://titanhd.space/catalogo/')).toBe(false);
    expect(isSupportedOverlayUrl('https://laforestaincantata.me/index.php')).toBe(false);
    expect(isSupportedOverlayUrl('https://example.com/catalogo/14481')).toBe(false);
  });

  it('asks the supported tab content script to toggle the overlay', async () => {
    const sendMessage = vi.fn().mockResolvedValue({ ok: true, data: { open: true, width: 650 } });
    const handled = await handleActionClick({
      id: 9,
      url: 'https://titanhd.space/catalogo/14481',
    }, { sendMessage });

    expect(handled).toBe(true);
    expect(sendMessage).toHaveBeenCalledWith(9, { target: 'content', action: 'overlay.reload' });
  });

  it('ignores unsupported pages without requiring the Side Panel API', async () => {
    const sendMessage = vi.fn();
    await expect(handleActionClick({ id: 9, url: 'https://example.com/' }, { sendMessage }))
      .resolves.toBe(false);
    expect(sendMessage).not.toHaveBeenCalled();
  });
});
