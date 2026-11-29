// @vitest-environment jsdom
/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clubNewsModule } from '../../src/sites/clubnews/module';
import movie from '../fixtures/sites/clubnews/movie.html?raw';
import tv from '../fixtures/sites/clubnews/tv.html?raw';

const primary = 'https://clubnews.biz/film-4k-uhd-video-untouched/358055-prometheus-2012-mkv-uhd-vu-2160p-hevc-hdr-dts-hd-ma-71-eng-dts-51-ita-eng-ac3-51-ita.html';
const alternative = 'https://clubnews.biz/film-bluray-full-hdr-4k/358054-prometheus-2012-full-blu-ray-4k-2160p-uhd-hdr-10bits-hevc-ita-dts-51-eng-dts-hd-ma-71-multi.html';
const tvUrl = 'https://clubnews.biz/sezione-serie-tv/serie_tv_hd/381941-blade-runner-2099-stagione-1-2026-completa-web-dl-2160p-hdr-dv-ita-eng-ddp51-x265-mkv.html';
const documentFor = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const adapter = clubNewsModule.article!;
afterEach(() => vi.unstubAllGlobals());

describe('ClubNews article adapter', () => {
  it('reads film metrics from the hidden report before thanks and ignores comments', () => {
    const snapshot = adapter.readPage(documentFor(movie), primary);
    expect(snapshot).toMatchObject({ siteId: 'clubnews', title: 'Prometheus', year: '2012', mediaKind: 'movie', supportsThanks: true });
    expect(snapshot.variants).toHaveLength(1);
    expect(snapshot.variants[0]).toMatchObject({ articleId: '358055', locked: true, linksLoaded: false, links: [], technical: { codec: 'HEVC', width: 3840, height: 2160, resolution: 2160, videoBitrate: 34_700_000, overallBitrate: 42_600_000, bitDepth: 10, duration: 7380 } });
  });

  it('reads a TV episode technical sample while retaining season identity', () => {
    const snapshot = adapter.readPage(documentFor(tv), tvUrl);
    expect(snapshot).toMatchObject({ title: 'Blade Runner 2099', year: '2026', mediaKind: 'tv' });
    expect(snapshot.variants[0]).toMatchObject({ season: 1, technicalSample: true, locked: true, technical: { codec: 'HEVC', width: 3840, height: 1600, videoBitrate: 14_000_000, overallBitrate: 15_200_000, bitDepth: 10, duration: 3720 } });
  });

  it('accepts only film and TV article paths and normalizes the known WWW alias', () => {
    expect(adapter.normalizeUrl(primary.replace('https://clubnews.biz', 'https://www.clubnews.biz') + '#comment')).toBe(primary);
    for (const path of ['/film/micro-hd-1080p/123-test-2026.html', '/film/micro-hd-720p/123-test-2026.html', '/sezione-film-hevc/hd-1080p-hevc-x265/123-test-2026.html', '/film-4k-uhd/123-test-2026.html', '/serie-tv-hevc/123-test-2026.html', '/serie-tv-hdtv/123-test-2026.html']) {
      expect(adapter.matches('https://clubnews.biz' + path), path).toBe(true);
    }
    for (const url of ['https://clubnews.biz/', 'https://clubnews.biz/index.php?do=sitemap', 'https://clubnews.biz/film/', 'https://clubnews.biz/sezione-software/utility/123-test.html', 'https://clubnews.biz/anime/123-test.html', 'https://clubnews.biz/streaming/anime-film/123-test.html', primary.replace('clubnews.biz', 'clubnews.biz.evil.test')]) {
      expect(adapter.matches(url), url).toBe(false);
    }
  });

  it('loads only a same-title link from this page using the related title rather than its description', async () => {
    const alternativeHtml = movie.replaceAll('358055', '358054').replace('Prometheus (2012) .mkv UHD VU 2160p HEVC HDR DTS-HD MA 7.1 ENG DTS 5.1 ITA ENG AC3 5.1 ITA', 'Prometheus (2012) Full Blu-ray 4K 2160p UHD HDR 10bits HEVC').replace('film-4k-uhd-video-untouched/', 'film-bluray-full-hdr-4k/');
    const requests: string[] = [];
    vi.stubGlobal('fetch', async (value: string | URL | Request, init?: RequestInit) => {
      const target = String(value); requests.push(target);
      if (target !== alternative || init?.method === 'POST') throw new Error('Unexpected request');
      return new Response(alternativeHtml);
    });
    const snapshot = await adapter.loadPage!(documentFor(movie), primary);
    expect(snapshot.variants.map(variant => variant.articleUrl)).toEqual([primary, alternative]);
    expect(requests).toEqual([alternative]);
  });
  it('falls back to a GET for the current title when the page has no matching related version', async () => {
    const current = documentFor(movie);
    current.querySelector('.relate2')?.remove();
    const searchResults = '<div id="dle-content">'
      + '<h2 class="basetitle"><span class="titledefault"><a href="' + primary.replace('https://clubnews.biz', 'https://www.clubnews.biz') + '">Prometheus (2012) .mkv UHD VU 2160p HEVC HDR</a></span></h2>'
      + '<h2 class="basetitle"><span class="titledefault"><a href="' + alternative.replace('https://clubnews.biz', 'https://www.clubnews.biz') + '">Prometheus (2012) Full Blu-ray 4K 2160p UHD HDR HEVC</a></span></h2>'
      + '<h2 class="basetitle"><span class="titledefault"><a href="https://www.clubnews.biz/sezione-giochi/giochi-pc/205821-pc-the-prometheus-secret-noohra-2019-full-eng.html">[PC] The Prometheus Secret Noohra (2019) - FULL ENG</a></span></h2>'
      + '</div>';
    const alternativeHtml = movie.replaceAll('358055', '358054');
    const requestedArticles: string[] = [];
    let searchReads = 0;
    vi.stubGlobal('fetch', async (value: string | URL | Request, init?: RequestInit) => {
      if (init?.method === 'POST') throw new Error('Title fallback must use GET');
      const target = new URL(String(value));
      if (target.pathname === '/index.php') {
        expect(target.origin).toBe('https://clubnews.biz');
        expect(target.searchParams.get('do')).toBe('search');
        expect(target.searchParams.get('subaction')).toBe('search');
        expect(target.searchParams.get('story')).toBe('Prometheus');
        expect(target.searchParams.get('titleonly')).toBe('3');
        expect(target.searchParams.get('full_search')).toBe('1');
        searchReads++;
        return new Response(searchResults);
      }
      requestedArticles.push(target.href);
      if (target.href !== alternative) throw new Error('Unrelated search result requested');
      return new Response(alternativeHtml);
    });
    const snapshot = await adapter.loadPage!(current, primary);
    expect(snapshot.variants.map(variant => variant.articleUrl)).toEqual([primary, alternative]);
    expect(searchReads).toBe(1);
    expect(requestedArticles).toEqual([alternative]);
  });

});
