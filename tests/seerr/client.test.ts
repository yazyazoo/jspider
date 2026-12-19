import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeerrClient, normalizeSeerrBaseUrl } from '../../src/seerr/client';
import { SEERR_REQUEST_FILTERS } from '../../src/seerr/contracts';

const requestPage = {
  pageInfo: { pages: 1, page: 1, results: 2 },
  results: [
    { id: 42, status: 1, type: 'movie', media: { tmdbId: 123, status: 1, status4k: 1 } },
    { id: 43, status: 2, type: 'tv', media: { tmdbId: 456, status: 3, status4k: 3 } },
  ],
};

function detail(pathname: string): unknown {
  if (pathname === '/api/v1/movie/123') {
    return { id: 123, title: 'Film richiesto', releaseDate: '2025-04-03', posterPath: '/movie.jpg' };
  }
  if (pathname === '/api/v1/tv/456') {
    return { id: 456, name: 'Serie richiesta', firstAirDate: '2024-02-01', posterPath: null };
  }
  return null;
}

afterEach(() => vi.useRealTimers());

describe('Jellyseerr request client', () => {
  it('normalizes only safe root URLs', () => {
    expect(normalizeSeerrBaseUrl('https://seer.example/')).toBe('https://seer.example');
    expect(normalizeSeerrBaseUrl('http://localhost:5055/')).toBe('http://localhost:5055');
    for (const value of [
      'not-a-url', 'http://remote.example', 'https://user:pass@seer.example',
      'https://seer.example/requests', 'https://seer.example/?key=x', 'https://seer.example/#x',
    ]) expect(() => normalizeSeerrBaseUrl(value)).toThrow('URL base');
  });

  it('lists one page with authenticated requests and enriches only returned items', async () => {
    const seen: Request[] = [];
    const fetcher = vi.fn(async (request: Request) => {
      seen.push(request);
      const url = new URL(request.url);
      const body = url.pathname === '/api/v1/request' ? requestPage : detail(url.pathname);
      return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
    });

    const page = await new SeerrClient('https://seer.example', 'secret-key', fetcher).list('pending', 20);

    expect(seen).toHaveLength(3);
    const list = new URL(seen[0]!.url);
    expect(Object.fromEntries(list.searchParams)).toEqual({
      take: '20', skip: '20', filter: 'pending', mediaType: 'all',
      sort: 'added', sortDirection: 'desc',
    });
    expect(seen.every(request => request.headers.get('X-Api-Key') === 'secret-key')).toBe(true);
    expect(seen.every(request => !request.url.includes('secret-key'))).toBe(true);
    expect(page).toEqual({
      offset: 20,
      limit: 20,
      total: 2,
      items: [
        {
          requestId: 42, tmdbId: 123, mediaKind: 'movie', title: 'Film richiesto', year: '2025',
          posterUrl: 'https://image.tmdb.org/t/p/w342/movie.jpg', status: 'Da approvare',
          canApprove: true, itemUrl: 'https://seer.example/movie/123',
        },
        {
          requestId: 43, tmdbId: 456, mediaKind: 'tv', title: 'Serie richiesta', year: '2024',
          posterUrl: '', status: 'In elaborazione', canApprove: false,
          itemUrl: 'https://seer.example/tv/456',
        },
      ],
    });
  });

  it('passes every supported Jellyseerr filter without changing it', async () => {
    const filters: string[] = [];
    const fetcher = async (request: Request) => {
      const url = new URL(request.url);
      filters.push(url.searchParams.get('filter') ?? '');
      return new Response(JSON.stringify({ pageInfo: { results: 0 }, results: [] }));
    };
    const client = new SeerrClient('https://seer.example', 'key', fetcher);
    for (const filter of SEERR_REQUEST_FILTERS) await client.list(filter, 0);
    expect(filters).toEqual(['all', 'approved', 'available', 'pending', 'processing', 'unavailable', 'failed', 'deleted']);
  });

  it('rejects empty or placeholder keys before any request', () => {
    for (const key of ['', '  ', 'INSERISCI_API_KEY_SEERR', 'YOUR_KEY']) {
      expect(() => new SeerrClient('https://seer.example', key)).toThrow('API key');
    }
  });

  it('rejects malformed request pages and media details instead of creating unsafe items', async () => {
    const badPages = ['{broken', '{}', JSON.stringify({ pageInfo: { results: 1 }, results: [{}] })];
    for (const body of badPages) {
      await expect(new SeerrClient('https://seer.example', 'key', async () => new Response(body)).list('pending', 0))
        .rejects.toThrow('risposta');
    }
    const fetcher = async (request: Request) => new Response(JSON.stringify(
      new URL(request.url).pathname === '/api/v1/request'
        ? { pageInfo: { results: 1 }, results: [{ id: 1, status: 1, type: 'movie', media: { tmdbId: 9, status: 1 } }] }
        : { id: 8, title: 'ID differente', releaseDate: '2025-01-01', posterPath: 'javascript:bad' },
    ));
    await expect(new SeerrClient('https://seer.example', 'key', fetcher).list('pending', 0))
      .rejects.toThrow('dettagli');
  });

  it.each([401, 403, 429, 500])('reports HTTP %s without returning server bodies or secrets', async (status) => {
    const client = new SeerrClient('https://seer.example', 'secret-key', async () => new Response('secret-key server detail', { status }));
    const assertion = expect(client.list('pending', 0)).rejects;
    await (status === 401 || status === 403
      ? assertion.toThrow('API key Jellyseerr')
      : assertion.toThrow('HTTP ' + status));
    await expect(client.list('pending', 0)).rejects.not.toThrow('secret-key');
  });

  it('sanitizes network failures and times out slow requests', async () => {
    await expect(new SeerrClient('https://seer.example', 'secret-key', async () => {
      throw new Error('socket secret-key');
    }).list('pending', 0)).rejects.toThrow('raggiungibile');

    vi.useFakeTimers();
    const fetcher = (request: Request) => new Promise<Response>((_resolve, reject) => {
      request.signal.addEventListener('abort', () => reject(new DOMException('abort', 'AbortError')));
    });
    const pending = new SeerrClient('https://seer.example', 'key', fetcher, 50).list('pending', 0);
    const assertion = expect(pending).rejects.toThrow('tempo');
    await vi.advanceTimersByTimeAsync(51);
    await assertion;
  });

  it('approves exactly one valid request with POST and rejects invalid IDs or failed responses', async () => {
    const seen: Request[] = [];
    const client = new SeerrClient('https://seer.example', 'key', async (request) => {
      seen.push(request);
      return new Response('{}');
    });
    await client.approve(42);
    expect(seen).toHaveLength(1);
    expect(seen[0]!.method).toBe('POST');
    expect(new URL(seen[0]!.url).pathname).toBe('/api/v1/request/42/approve');
    await expect(client.approve(0)).rejects.toThrow('ID richiesta');
    await expect(new SeerrClient('https://seer.example', 'key', async () => new Response('detail', { status: 409 })).approve(42))
      .rejects.toThrow('HTTP 409');
  });
});
