// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildSearchUrl, searchSite } from '../../src/search/providers';
import { resolveArticleModule } from '../../src/sites/registry';
import { isSupportedOverlayUrl } from '../../src/background/sidepanel';
import type { GlobalQuery } from '../../src/search/contracts';

const origin = 'https://oltreilparadiso.eu';
const path = '/film/webdl-1080/123-a-film.html';
const query: GlobalQuery = { title:'A Film', year:'2026', mediaKind:'movie', profile:'4k1080', limitMbps:0 };
const parse = (html:string) => new DOMParser().parseFromString(html, 'text/html');
const article = '<article class="page"><header class="page__header"><h1>A Film (2026) WEB-DL 1080p</h1></header><div class="page__text"><pre>Video\nFormat : AVC\nWidth : 1920 pixels\nHeight : 1080 pixels\nBit rate : 10 Mb/s</pre><a href="https://terabytez.org/123456789abc/a-film.part1.rar">RAR</a></div></article>';

describe('Oltre il Paradiso domain migration', () => {
  it('starts new global searches on the current .eu origin', () => {
    expect(new URL(buildSearchUrl('oltreilparadiso', query)).origin).toBe(origin);
  });

  it('opens the sidebar and keeps stable article keys on the current domain', () => {
    const url = origin + path;
    expect(isSupportedOverlayUrl(url)).toBe(true);
    const module = resolveArticleModule(url)!;
    const current = module.article!.readPage(parse(article),url);
    for (const alias of ['https://oltreilparadiso.foo', 'https://oltreilparadiso.dad', 'https://oltreilparadiso.tel', 'https://oltreilparadiso.link', 'https://oltreilparadiso.fans']) {
      const previous = module.article!.readPage(parse(article),alias + path);
      expect(current.variants[0]!.key).toBe(previous.variants[0]!.key);
    }
    expect(current.variants[0]!.articleUrl).toBe(url);
    for (const invalid of [origin + '/film/', origin + '/libreria/123-a-book.html', 'https://oltreilparadiso.eu.evil.test' + path]) {
      expect(isSupportedOverlayUrl(invalid)).toBe(false);
    }
  });

  it('accepts search and article responses from the configured current origin', async () => {
    const requests:string[] = [];
    const url = origin + path;
    const result = await searchSite('oltreilparadiso',query,async requested => {
      requests.push(requested);
      return {url:requested,document:parse(requested === url ? article
        : '<main><h2 class="card__title"><a href="' + url + '">A Film (2026) WEB-DL 1080p</a></h2></main>')};
    });
    expect(result.status).toBe('complete');
    expect(result.offers).toHaveLength(1);
    expect(result.offers[0]!.articleUrl).toBe(url);
    expect(requests.every(value => new URL(value).origin === origin)).toBe(true);
  });
});
