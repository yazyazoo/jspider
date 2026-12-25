// @vitest-environment jsdom
/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ctrlHitsModule } from '../../src/sites/ctrlhits/module';
import movieFixture from '../fixtures/sites/ctrlhits/movie.html?raw';
import tvFixture from '../fixtures/sites/ctrlhits/tv.html?raw';

const movieUrl = 'https://ctrlhits.online/films-sd/brrip-dvdrip-news/910001-fammi-il-piacere-2026.html';
const tvUrl = 'https://ctrlhits.online/serie-tv/serie-tv-hd-in-corso/920001-segreti-di-stato-stagione-1-2026-15.html';
const adapter = ctrlHitsModule.article!;
afterEach(() => vi.unstubAllGlobals());

describe('CtrlHits article adapter', () => {
  it('accepts exact HTTPS video articles and rejects books/software', () => {
    expect(adapter.matches(movieUrl)).toBe(true);
    expect(adapter.matches(tvUrl)).toBe(true);
    for (const url of [
      'http://ctrlhits.online/films-sd/910001-title.html',
      'https://ctrlhits.online.evil.test/films-sd/910001-title.html',
      'https://ctrlhits.online:8443/films-sd/910001-title.html',
      'https://ctrlhits.online/software/910001-title.html',
      'https://ctrlhits.online/libri/910001-title.html',
      'https://ctrlhits.online/films-sd/',
    ]) expect(adapter.matches(url), url).toBe(false);
    expect(ctrlHitsModule.search).toBeUndefined();
  });

  it('reads locked movie AVInaptic metrics before thanks without inventing IMDb', () => {
    document.body.innerHTML = movieFixture;
    const snapshot = adapter.readPage(document, movieUrl);
    expect(snapshot).toMatchObject({ siteId: 'ctrlhits', title: 'Fammi Il Piacere', year: '2026', mediaKind: 'movie', imdbId: '', supportsThanks: true });
    expect(snapshot.variants).toHaveLength(1);
    expect(snapshot.variants[0]).toMatchObject({ locked: true, links: [], technical: { codec: 'H264', width: 720, height: 384, totalBytes: 1462079478 } });
    expect(snapshot.variants[0]!.technical.videoBitrate).toBeCloseTo(1549012.309);
  });

  it('recognizes a plain KeepShield landing URL in the article as a container', () => {
    const landing = 'https://www.keepshield.org/safe/1da28516';
    document.body.innerHTML = movieFixture;
    document.querySelector('#thx')!.append(document.createTextNode(landing));
    const [version] = adapter.readPage(document, movieUrl).variants;
    expect(version?.collectors).toContain(landing);
    expect(version?.links).not.toContain(landing);
  });

  it('takes the updated TV package title from the DOM rather than the stale slug', () => {
    document.body.innerHTML = tvFixture;
    const snapshot = adapter.readPage(document, tvUrl);
    expect(snapshot).toMatchObject({ title: 'Segreti Di Stato', year: '2026', mediaKind: 'tv', imdbId: '' });
    expect(snapshot.variants[0]).toMatchObject({ season: 1, technicalSample: true, locked: true, technical: { width: 1280, height: 640, totalBytes: 1787097410 } });
    expect(snapshot.variants[0]!.packageName).toContain('[2/5]');
    expect(snapshot.variants[0]!.technical.videoBitrate).toBeCloseTo(3577353.307);
  });

  it('accepts a video report on mixed featured articles but rejects missing video evidence', () => {
    const featuredUrl = 'https://ctrlhits.online/off-topic/in-evidenza/910001-fammi-il-piacere-2026.html';
    document.body.innerHTML = movieFixture;
    expect(adapter.readPage(document, featuredUrl).mediaKind).toBe('movie');
    document.querySelector('.desc')!.innerHTML = '<a href="/off-topic/">Off Topic</a>';
    expect(adapter.readPage(document, featuredUrl).mediaKind).toBe('movie');
    document.querySelectorAll('#thx pre,#thx code,#thx .text_spoiler').forEach(node => node.remove());
    expect(() => adapter.readPage(document, featuredUrl)).toThrow(/non video/i);
  });

  it('loads only deduplicated versions of the same movie and year from related anchors', async () => {
    document.body.innerHTML = movieFixture;
    const requests: string[] = [];
    vi.stubGlobal('fetch', async (url: string | URL, options?: RequestInit) => {
      expect(options?.method ?? 'GET').toBe('GET');
      requests.push(String(url));
      const body = new DOMParser().parseFromString(movieFixture.replaceAll('910001', '910002'), 'text/html');
      if (String(url).includes('/musica-audio-video/')) {
        body.querySelector('.desc')!.innerHTML = '<a href="/musica-audio-video/">Musica</a>';
        body.querySelector('#thx')!.innerHTML = '<pre>General\nFormat : FLAC\nAudio\nFormat : FLAC</pre>';
      }
      return { ok: true, status: 200, url: String(url), text: async () => body.documentElement.outerHTML };
    });
    const snapshot = await adapter.loadPage!(document, movieUrl);
    expect(requests).toEqual(['https://ctrlhits.online/films-hd/hd-720p-news/910002-fammi-il-piacere-2026-720p.html', 'https://ctrlhits.online/musica-audio-video/910005-fammi-il-piacere-2026.html']);
    expect(snapshot.variants).toHaveLength(2);
  });

  it('excludes another season and unrelated titles from TV related versions', async () => {
    document.body.innerHTML = tvFixture;
    const requests: string[] = [];
    vi.stubGlobal('fetch', async (url: string | URL, options?: RequestInit) => {
      expect(options?.method ?? 'GET').toBe('GET');
      requests.push(String(url));
      return { ok: true, status: 200, url: String(url), text: async () => tvFixture.replaceAll('920001', '920002').replaceAll('720p', '1080p') };
    });
    const snapshot = await adapter.loadPage!(document, tvUrl);
    expect(requests).toEqual(['https://ctrlhits.online/serie-tv/serie-tv-hd-in-corso/920002-segreti-di-stato-stagione-1-2026-15-web-dl-1080p.html']);
    expect(snapshot.variants).toHaveLength(2);
    expect(snapshot.variants.every((variant) => variant.season === 1)).toBe(true);
  });
});

it('reads already-thanked article content outside the narrow thanks box and excludes comments',()=>{
 document.body.innerHTML='<div id="maincontent"><h2 class="postheader"><span id="news-title">L&#39;Istituto - Stagione 2 (2026) WEB-DL 2160p</span></h2>'
  +'<div class="postpadding"><p>Titolo originale: The Institute</p><pre>General\nDuration : 1 h\nVideo\nFormat : HEVC\nWidth : 3840 pixels\nHeight : 1920 pixels\nBit rate : 14.7 Mb/s</pre>'
  +'https://www.filecrypt.cc/Container/A1B2C3D4E5.html<div id="thx"><div id="thanks" class="text_spoiler">Thanks from users</div></div></div>'
  +'<form id="dle-comments-form"><div class="postpadding"><a href="https://terabytez.org/abcdefghijkl/Unrelated.rar">Comment link</a><pre>Video\nBit rate : 80 Mb/s</pre></div></form></div>';
 const result=adapter.readPage(document,'https://ctrlhits.online/serie-tv/serie-tv-4k-uhd/424957-listituto.html'),version=result.variants[0]!;
 expect(version.technical.videoBitrate).toBe(14.7e6);expect(version.technical.resolution).toBe(2160);
 expect(version.collectors).toHaveLength(1);expect(version.collectors![0]).toContain('/Container/A1B2C3D4E5.html');expect(version.links).toEqual([]);expect(version.locked).toBe(false);
 expect(result.warnings?.some(w=>w.includes('Più report'))).toBe(false);
});
