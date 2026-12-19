import { expect, it } from 'vitest';
import { buildSeerrSearchUrl } from '../../src/seerr/search-link';
import type { SeerrRequestItem } from '../../src/seerr/contracts';

const request: SeerrRequestItem = {
  requestId: 91,
  tmdbId: 348,
  mediaKind: 'movie',
  title: 'Alien & Friends',
  year: '1979',
  posterUrl: 'https://image.tmdb.org/t/p/w342/poster.jpg',
  status: 'Da approvare',
  canApprove: true,
  itemUrl: 'https://seer.example/movie/348',
};

it('builds a same-page extension URL containing only validated search identity fields', () => {
  const result = new URL(buildSeerrSearchUrl('chrome-extension://jspider/search.html?old=1', request));
  expect(result.origin).toBe('null');
  expect(result.protocol).toBe('chrome-extension:');
  expect(result.pathname).toBe('/search.html');
  expect(Object.fromEntries(result.searchParams)).toEqual({
    title: 'Alien & Friends', year: '1979', mediaKind: 'movie', tmdbId: '348',
  });
  expect(result.href).not.toContain('seer.example');
  expect(result.href).not.toContain('91');
});

it('rejects invalid TMDB identities and non-search destinations', () => {
  expect(() => buildSeerrSearchUrl('https://example.com/search.html', request)).toThrow('Ricerca globale');
  expect(() => buildSeerrSearchUrl('chrome-extension://jspider/search.html', { ...request, tmdbId: 0 })).toThrow('TMDB');
  expect(() => buildSeerrSearchUrl('chrome-extension://jspider/search.html', { ...request, mediaKind: 'person' as never })).toThrow('tipo');
  expect(() => buildSeerrSearchUrl('chrome-extension://jspider/search.html', { ...request, title: ' ' })).toThrow('titolo');
});

