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

  it.each([
    ['DDLItalia', '<div class="storyheader"><a><i class="fa fa-clock-o"></i> 3-12-2026, 22:23</a></div>', '2026-12-03'],
    ['La Foresta Incantata', '<div id="dle-content"><div class="general_box lfi-story-card--full"><div class="headerbar lfi-story-meta"><a href="?year=2026&month=12&day=5"><i class="fa fa-clock-o"></i> 5-12-2026, 15:59</a></div></div></div>', '2026-12-05'],
    ['HDItaliaBits', '<header class="short-head"><div class="short-metas"><a href="/2026/11/24/">24-11-2026, 14:14</a></div></header>', '2026-11-24'],
    ['CtrlHits', '<div id="maincontent"><div class="postpadding"><span class="desc">del <a href="/2026/11/29/"><i class="fa fa-clock-o"></i> 29-11-26, 14:29</a></span></div></div>', '2026-11-29'],
    ['LostPlanet', '<article class="story full"><div class="story_inf"><li><b>Data:</b> <a href="/2026/12/02/">Yesterday, 17:18</a></li></div></article>', '2026-12-02'],
    ['MondoWarezz', '<div id="dle-content"><article class="full"><div class="mw-info"><a href="/2026/12/02/">Yesterday, 17:19</a></div></article></div>', '2026-12-02'],
    ['Oltre il Paradiso', '<article class="page"><div class="page__subcol-main"><div data-text="Data"><span>02 dic 2026, 17:19</span></div><div class="card__meta card__meta--move">02 dic 2026, 17:19</div></div></article>', '2026-12-02'],
    ['ClubNews', '<div id="dle-content"><div class="Dwrapper"><div class="section_bg"><h2><span id="news-title">Titolo</span></h2><i class="fa fa-clock-o"></i> Yesterday, 17:14 <hr><div class="entry-content">Rapporto del 01-01-2020</div></div></div></div>', '2026-12-02'],
  ])('reads the visible title metadata used by %s', (_site, html, expected) => {
    expect(readArticlePublishedOn(parse(html), new Date(2026, 11, 3, 12))).toBe(expected);
  });

  it('does not mistake a media release date or body report date for article publication', () => {
    const html = '<dl class="dt-facts"><div><dt>Uscita</dt><dd>13 luglio 2025</dd></div></dl>'
      + '<div class="entry-content">Rapporto creato in data 3-12-2026 22:08:24</div>';
    expect(readArticlePublishedOn(parse(html), new Date(2026, 11, 7))).toBeUndefined();
  });

  it('formats normalized dates for Italian results and fails open for unknown values', () => {
    expect(formatArticlePublishedOn('2026-12-07')).toBe('07/12/2026');
    expect(formatArticlePublishedOn()).toBe('Non disponibile');
    expect(formatArticlePublishedOn('not-a-date')).toBe('Non disponibile');
  });
});
