// @vitest-environment jsdom
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { mondowarezzModule } from '../../src/sites/mondowarezz/module';
import filmFixture from '../fixtures/sites/mondowarezz/film.html?raw';
import tvFixture from '../fixtures/sites/mondowarezz/tv.html?raw';

const origin = 'https://mondowarezz.cz';
const filmUrl = origin + '/vetrina/179284-sunny-dancer-2026-web-dl-1080p-h264-e-ac3-ac3-ita-eng.html';
const tvUrl = origin + '/serie-tv/serie-tv-4k-uhd/179276-blade-runner-2099-stagione-1-2026-completa-web-dl-2160p-hdr-dv-ita-eng-ddp51-x265-mkv.html';
const adapter = mondowarezzModule.article!;
const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('MondoWarezz article adapter', () => {
  it('reads a featured film from its movie category rather than the disclaimer heading', () => {
    const result = adapter.readPage(doc(filmFixture), filmUrl);
    expect(result).toMatchObject({siteId: 'mondowarezz', title: 'Sunny Dancer', year: '2026', mediaKind: 'movie', supportsThanks: true, thanksMode: 'selection'});
    expect(result.variants[0]).toMatchObject({key: 'mondowarezz:179284', articleUrl: filmUrl, locked: true, linksLoaded: false, links: []});
  });

  it('reads hidden MediaInfo before thanking with separate file and video metrics', () => {
    const variant = adapter.readPage(doc(filmFixture), filmUrl).variants[0]!;
    expect(variant.technical).toMatchObject({codec: 'H264', resolution: 1080, width: 1920, height: 960, videoBitrate: 10_000_000, overallBitrate: 12_300_000, duration: 6360});
    expect(variant.technical.totalBytes).toBeCloseTo(9_889_162_199.04);
    expect(variant.technical.videoBytes).toBeCloseTo(7_838_315_315.2);
    expect(variant.locked).toBe(true);
  });

  it('reads an unlocked article when MondoWarezz separates content from the thanks list', () => {
    const page = doc(filmFixture);
    const wrapper = page.querySelector('.locandina-short')!;
    const thanks = wrapper.querySelector<HTMLElement>(':scope > #thx')!;
    const content = page.createElement('div');
    content.innerHTML = thanks.innerHTML + '<div>https://terabytez.org/abcdefghijkl/film.part1.rar</div>';
    content.querySelector('.push_button')?.closest('center')?.remove();
    content.querySelector('.quote')?.remove();
    thanks.innerHTML = '<div class="title_spoiler">Thanks: 4</div><div class="text_spoiler">user1, user2</div>';
    wrapper.prepend(content);

    const variant = adapter.readPage(page, filmUrl).variants[0]!;
    expect(variant).toMatchObject({
      locked: false,
      linksLoaded: true,
      links: ['https://terabytez.org/abcdefghijkl/film.part1.rar'],
      technical: {resolution: 1080, audio: [{language: 'Italian', codec: 'AC-3', channels: '', bitrate: 640_000}]},
    });
  });

  it('retains TV season and treats its episode report as a technical sample', () => {
    const result = adapter.readPage(doc(tvFixture), tvUrl);
    expect(result).toMatchObject({title: 'Blade Runner 2099', year: '2026', mediaKind: 'tv'});
    expect(result.variants[0]).toMatchObject({key: 'mondowarezz:179276', season: 1, technicalSample: true, locked: true, technical: {codec: 'HEVC', resolution: 2160, bitDepth: 10, videoBitrate: 14_000_000, duration: 3720}});
  });

  it('uses video-report evidence on featured articles and still rejects non-video categories', () => {
    const missingCategory = doc(filmFixture);
    missingCategory.querySelector('.mw-info')!.remove();
    expect(adapter.readPage(missingCategory, filmUrl).mediaKind).toBe('movie');
    missingCategory.querySelectorAll('pre,code,.text_spoiler').forEach(node => node.remove());
    expect(() => adapter.readPage(missingCategory, filmUrl)).toThrow();
    const unrelated = filmFixture.replaceAll('/films/webdl-1080p/', '/giochi/giochi-pc/');
    expect(() => adapter.readPage(doc(unrelated), filmUrl)).toThrow();
    const foreign = filmFixture.replaceAll('https://mondowarezz.cz/films/webdl-1080p/', 'https://mondowarezz.cz.evil.test/films/webdl-1080p/');
    const foreignDoc = doc(foreign);
    foreignDoc.querySelectorAll('pre,code,.text_spoiler').forEach(node => node.remove());
    expect(() => adapter.readPage(foreignDoc, filmUrl)).toThrow();
  });

  it.each(['/software/12-programma.html', '/ebook/12-libro.html', '/giochi/giochi-pc/12-film.html', '/films/', '/index.php', '/'])('rejects non-article or excluded path %s', (path) => {
    expect(adapter.matches(origin + path)).toBe(false);
    expect(() => adapter.readPage(doc(filmFixture), origin + path)).toThrow();
  });

  it.each(['https://mondowarezz.cz.evil.test', 'http://mondowarezz.cz', 'https://www.mondowarezz.cz', 'https://mondowarezz.cz:8443', 'https://user:pass@mondowarezz.cz'])('rejects noncanonical authority %s', (authority) => {
    const value = filmUrl.replace(origin, authority);
    expect(adapter.matches(value)).toBe(false);
    expect(() => adapter.readPage(doc(filmFixture), value)).toThrow();
  });

  it('normalizes tracking and fragment components on a valid article URL', () => {
    expect(adapter.normalizeUrl(filmUrl + '?utm_source=fixture#comments')).toBe(filmUrl);
  });
});
