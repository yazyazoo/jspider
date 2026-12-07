// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { formatArticlePublishedOn, readArticlePublishedOn } from '../src/search/article-publication';

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('article publication metadata', () => {
  it('normalizes explicit Open Graph, schema Article and microdata dates', () => {
    expect(readArticlePublishedOn(parse('<meta property="article:published_time" content="2026-12-07T18:42:00+01:00">')))
      .toBe('2026-12-07');
    expect(readArticlePublishedOn(parse('<script type="application/ld+json">{"@graph":[{"@type":"Article","datePublished":"2026-12-07T09:00:00Z"}]}</script>')))
      .toBe('2026-12-07');
    expect(readArticlePublishedOn(parse('<article><time itemprop="datePublished" datetime="2026-12-07">oggi</time></article>')))
      .toBe('2026-12-07');
  });

  it('ignores media dates, arbitrary text, impossible dates and missing metadata', () => {
    expect(readArticlePublishedOn(parse('<script type="application/ld+json">{"@type":"Movie","datePublished":"2026-12-07"}</script>')))
      .toBeUndefined();
    expect(readArticlePublishedOn(parse('<article>Pubblicato il 07/12/2026</article>'))).toBeUndefined();
    expect(readArticlePublishedOn(parse('<meta property="article:published_time" content="2026-02-31">'))).toBeUndefined();
    expect(readArticlePublishedOn(parse('<article><time datetime="2026-12-07">durata</time></article>'))).toBeUndefined();
    expect(readArticlePublishedOn(parse('<html></html>'))).toBeUndefined();
  });

  it('formats normalized dates for Italian results and fails open for unknown values', () => {
    expect(formatArticlePublishedOn('2026-12-07')).toBe('07/12/2026');
    expect(formatArticlePublishedOn()).toBe('Non disponibile');
    expect(formatArticlePublishedOn('not-a-date')).toBe('Non disponibile');
  });
});
