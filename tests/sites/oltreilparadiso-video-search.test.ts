// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSearchUrl, searchSite } from '../../src/search/providers';
import { resolveArticleModule } from '../../src/sites/registry';
import type { GlobalQuery } from '../../src/search/contracts';

const origin = 'https://oltreilparadiso.link';
const primary = origin + '/film/webdl-1080/123-dune.html';
const alternate = origin + '/film/hevc-1080p/124-dune.html';
const query: GlobalQuery = { title:'Dune', year:'2021', mediaKind:'movie', profile:'4k1080', limitMbps:0 };
const parse = (html:string) => new DOMParser().parseFromString(html, 'text/html');
const article = '<article class="page"><header class="page__header"><h1>Dune (2021) WEB-DL 1080p</h1></header><div class="page__text"><pre>Video\nFormat : AVC\nWidth : 1920 pixels\nHeight : 1080 pixels\nBit rate : 10 Mb/s</pre><a href="https://terabytez.org/123456789abc/dune.part1.rar">RAR</a></div></article>';
const result = (url:string) => '<main><h2 class="card__title"><a href="'+url+'">Dune (2021) WEB-DL 1080p</a></h2></main>';
const bookResults = result(origin + '/libreria/125-dune.html');
const scoped = (url:URL) => url.searchParams.get('full_search') === '1' && url.searchParams.get('titleonly') === '3'
  && url.searchParams.getAll('catlist[]').includes('2') && url.searchParams.getAll('catlist[]').includes('13');
afterEach(() => vi.unstubAllGlobals());

describe('Oltre il Paradiso native video category search', () => {
  it('sends repeated video category parameters and title-only search on every global result page', () => {
    for (const page of [1,2,3]) {
      const url = new URL(buildSearchUrl('oltreilparadiso',query,page));
      expect(scoped(url)).toBe(true);
      expect(url.searchParams.get('showposts')).toBe('0');
      expect(url.searchParams.get('story')).toBe('Dune');
      expect(url.searchParams.get('search_start')).toBe(String(page));
      expect(url.searchParams.get('result_from')).toBe(String((page-1)*12+1));
      const categories = url.searchParams.getAll('catlist[]');
      for (const video of ['2','9','161','13','79','135','10','99','54','102','19','41','72']) expect(categories).toContain(video);
      for (const other of ['0','145','43','22','27','17']) expect(categories).not.toContain(other);
      expect(new Set(categories).size).toBe(categories.length);
    }
  });

  it('finds video offers instead of consuming the search limit on book result pages', async () => {
    const requests:string[] = [];
    const found = await searchSite('oltreilparadiso',query,async value => {
      requests.push(value);
      const url = new URL(value);
      if (value === alternate || value === primary) return {url:value,document:parse(article)};
      const page = Number(url.searchParams.get('search_start'));
      return {url:value,document:parse(!scoped(url) ? bookResults+'<a onclick="list_submit(100)">Last</a>'
        : page===1 ? result(primary)+'<a onclick="list_submit(2)">Next</a>' : result(alternate))};
    });
    expect(found.status).toBe('complete');
    expect(found.offers.some(offer => offer.articleUrl===alternate)).toBe(true);
    const searches = requests.filter(value=>new URL(value).pathname==='/index.php');
    expect(searches).toHaveLength(2);
    expect(searches.every(value=>scoped(new URL(value)))).toBe(true);
    expect(requests.some(value=>value.includes('/libreria/'))).toBe(false);
  });

  it('applies the same native categories when the sidebar looks up other editions', async () => {
    const searches:URL[] = [];
    vi.stubGlobal('fetch',vi.fn(async(value:string) => {
      const url = new URL(value);
      if (url.pathname !== '/index.php') return new Response(article);
      searches.push(url);
      const page = Number(url.searchParams.get('search_start'));
      return new Response(!scoped(url) ? bookResults
        : page===1 ? result(primary)+'<a onclick="list_submit(2)">Next</a>' : result(alternate));
    }));
    const adapter = resolveArticleModule(primary)!.article!;
    const snapshot = await adapter.loadPage!(parse(article),primary);
    expect(snapshot.variants.map(variant=>variant.articleUrl)).toContain(alternate);
    expect(searches).toHaveLength(2);
    for (const url of searches) {
      const global = new URL(buildSearchUrl('oltreilparadiso',query,Number(url.searchParams.get('search_start'))));
      expect(url.searchParams.getAll('catlist[]')).toEqual(global.searchParams.getAll('catlist[]'));
      expect(url.searchParams.get('titleonly')).toBe('3');
    }
  });
});
