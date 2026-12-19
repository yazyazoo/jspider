import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigFileRepository, type WritableConfigFile } from '../../src/background/config-file';
import { handle, serializeError } from '../../src/background/application';

let config: Record<string, unknown>;
let seen: Request[];

beforeEach(() => {
  config = { seerrBaseUrl: 'https://seer.example', seerrApiKey: 'secret-key' };
  seen = [];
  const handle = {
    name: 'config.local.json',
    async getFile() { return { text: async () => JSON.stringify(config) }; },
  } as unknown as WritableConfigFile;
  vi.spyOn(ConfigFileRepository.prototype, 'load').mockResolvedValue(handle);
  vi.stubGlobal('chrome', {
    runtime: { getURL: (path: string) => `chrome-extension://jspider/${path}` },
    storage: { local: { get: vi.fn(async () => ({})), set: vi.fn(async () => undefined) } },
  });
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    seen.push(request);
    const url = new URL(request.url);
    if (url.pathname === '/api/v1/request') {
      return new Response(JSON.stringify({
        pageInfo: { results: 1 },
        results: [{ id: 7, status: 1, type: 'movie', media: { tmdbId: 99, status: 1 } }],
      }));
    }
    if (url.pathname === '/api/v1/movie/99') {
      return new Response(JSON.stringify({ id: 99, title: 'Richiesta', releaseDate: '2026-01-02', posterPath: '/p.jpg' }));
    }
    if (url.pathname === '/api/v1/request/7/approve') return new Response('{}');
    return new Response('not found secret-key', { status: 404 });
  }));
});

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('background Jellyseerr actions', () => {
  it('returns a safe connection summary without exposing the API key', async () => {
    const result = await handle({ target: 'background', action: 'seerr.connection' }, {} as chrome.runtime.MessageSender);
    expect(result).toEqual({ baseUrl: 'https://seer.example', configured: true });
    expect(JSON.stringify(result)).not.toMatch(/secret-key|X-Api-Key/);
  });

  it('defaults to pending offset zero and returns only normalized request cards', async () => {
    const result = await handle({ target: 'background', action: 'seerr.requests' }, {} as chrome.runtime.MessageSender);
    expect(result).toMatchObject({ offset: 0, limit: 20, total: 1, items: [
      { requestId: 7, tmdbId: 99, title: 'Richiesta', canApprove: true },
    ] });
    const list = new URL(seen[0]!.url);
    expect(list.searchParams.get('filter')).toBe('pending');
    expect(list.searchParams.get('skip')).toBe('0');
    expect(seen.every(request => request.headers.get('X-Api-Key') === 'secret-key')).toBe(true);
    expect(JSON.stringify(result)).not.toContain('secret-key');
  });

  it('approves one validated request ID', async () => {
    await expect(handle({ target: 'background', action: 'seerr.approve', requestId: 7 }, {} as chrome.runtime.MessageSender))
      .resolves.toEqual({ approved: true });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.method).toBe('POST');
  });

  it.each([
    { action: 'seerr.requests', filter: 'unknown' },
    { action: 'seerr.requests', skip: -1 },
    { action: 'seerr.requests', skip: 1.5 },
    { action: 'seerr.approve', requestId: 0 },
    { action: 'seerr.approve', requestId: '7' },
  ])('rejects invalid action input %#', async message => {
    await expect(handle({ target: 'background', ...message }, {} as chrome.runtime.MessageSender)).rejects.toThrow('Jellyseerr');
    expect(seen).toHaveLength(0);
  });

  it('rejects unconfigured requests and serializes failures without secrets', async () => {
    config = { seerrBaseUrl: '', seerrApiKey: 'secret-key' };
    await expect(handle({ target: 'background', action: 'seerr.requests' }, {} as chrome.runtime.MessageSender))
      .rejects.toThrow('non configurato');
    config = { seerrBaseUrl: 'https://seer.example', seerrApiKey: 'secret-key' };
    vi.stubGlobal('fetch', vi.fn(async () => new Response('server secret-key details', { status: 500 })));
    const failure = await handle({ target: 'background', action: 'seerr.requests' }, {} as chrome.runtime.MessageSender)
      .catch(serializeError);
    expect(failure).toMatchObject({ message: expect.stringContaining('HTTP 500') });
    expect(JSON.stringify(failure)).not.toMatch(/secret-key|server .* details/i);
  });
});
