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
    expect(readArticlePublishedOn(parse('<article itemscope itemtype="https://schema.org/Article"><time itemprop="datePublished" datetime="2026-12-07">oggi</time></article>')))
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

  it('rejects Movie-owned microdata and conflicting article dates while deduplicating equivalent values', () => {
    const movieInsideArticle = '<article itemscope itemtype="https://schema.org/Article">'
      + '<div itemscope itemtype="https://schema.org/Movie"><time itemprop="datePublished" datetime="1988-01-08"></time></div>'
      + '</article>';
    expect(readArticlePublishedOn(parse(movieInsideArticle))).toBeUndefined();
    expect(readArticlePublishedOn(parse('<meta property="article:published_time" content="2026-12-07">'
      + '<meta property="article:published_time" content="2026-12-08">'))).toBeUndefined();
    expect(readArticlePublishedOn(parse('<script type="application/ld+json">{"@graph":['
      + '{"@type":"Article","datePublished":"2026-12-07"},'
      + '{"@type":"NewsArticle","datePublished":"2026-12-08"}]}</script>'))).toBeUndefined();
    expect(readArticlePublishedOn(parse('<meta property="article:published_time" content="2026-12-07">'
      + '<script type="application/ld+json">{"@type":"Article","datePublished":"2026-12-07T09:00:00Z"}</script>')))
      .toBe('2026-12-07');
  });

  it('ignores malformed timestamps and malformed JSON-LD values without rejecting later valid metadata', () => {
    expect(readArticlePublishedOn(parse('<meta property="article:published_time" content="2026-12-07T77:88:99+64:90">')))
      .toBeUndefined();
    const malformed = '<script type="application/ld+json">{"@graph":['
      + '{"@type":{"toString":null},"datePublished":{"toString":null}},'
      + '{"@type":"Article","datePublished":"2026-12-07"}]}</script>';
    expect(() => readArticlePublishedOn(parse(malformed))).not.toThrow();
    expect(readArticlePublishedOn(parse(malformed))).toBe('2026-12-07');
  });

  it('formats normalized dates for Italian results and fails open for unknown values', () => {
    expect(formatArticlePublishedOn('2026-12-07')).toBe('07/12/2026');
    expect(formatArticlePublishedOn()).toBe('Non disponibile');
    expect(formatArticlePublishedOn('not-a-date')).toBe('Non disponibile');
  });
});
