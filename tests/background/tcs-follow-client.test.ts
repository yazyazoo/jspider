import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TcsFollowClient } from '../../src/background/tcs-follow-client';
import { normalizeTcsFollowBaseUrl, tcsFollowOriginPattern } from '../../src/domain/tcs-follow-url';
import { handle } from '../../src/background/application';
import * as settings from '../../src/background/settings';

const origin = 'https://tcs.example:8443';
const token = 'example-private-token';
const id = 'a4de193b-580e-4888-9dfe-390c1fa6699b';
const request = { workflowId: 'root-1', registrationId: id, schemaVersion: 2 };
const contains = vi.fn(async () => true);
const send = vi.fn<(request: Request) => Promise<Response>>();
const client = () => new TcsFollowClient(origin, token, send);
beforeEach(() => {
  contains.mockReset().mockResolvedValue(true);
  send.mockReset();
  vi.stubGlobal('chrome', { permissions: { contains } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('TCS Follow transport', () => {
  it.each(['https://*/', 'https://*.example.test/', 'https://%2A.example.test/'])(
    'rejects the wildcard origin %s before it becomes a host permission', url => {
      expect(() => tcsFollowOriginPattern(url)).toThrow('HTTPS');
    });
  it('accepts a secure origin or explicit loopback and rejects credentials, paths and parameters', () => {
    expect(normalizeTcsFollowBaseUrl('  HTTPS://TCS.EXAMPLE/  ')).toBe('https://tcs.example');
    for (const host of ['localhost', '127.0.0.1', '[::1]']) {
      expect(normalizeTcsFollowBaseUrl(`http://${host}:8080/`)).toBe(`http://${host}:8080`);
    }
    for (const url of ['http://tcs.example', 'https://tcs.example/follow-api/v1', 'https://x/?', 'https://x/#',
      'https://user:example-private-token@tcs.example', 'file:///tmp/test', 'example-private-token']) {
      expect(() => normalizeTcsFollowBaseUrl(url)).toThrow('HTTPS');
    }
  });

  it('fails before sending when token or permission is missing', async () => {
    expect(() => new TcsFollowClient(origin, ' ')).toThrow('missing_token');
    contains.mockResolvedValue(false);
    await expect(client().capabilities()).rejects.toMatchObject({code: 'permission_denied'});
    expect(contains).toHaveBeenCalledWith({ origins: ['https://tcs.example/*'] });
    expect(send).not.toHaveBeenCalled();
  });

  it('checks supported site and delivery pairs afresh and refuses malformed data', async () => {
    const api = client();
    const capabilities = {sites: [{siteId: 'titanhd', deliveryTypes: ['direct']}]};
    send.mockImplementation(async () => Response.json(capabilities));
    expect(await api.supports('titanhd', 'direct')).toBe(true);
    expect(await api.supports('titanhd', 'filecrypt')).toBe(false);
    capabilities.sites = [];
    expect(await api.supports('titanhd', 'direct')).toBe(false);
    send.mockResolvedValue(Response.json({sites: 'invalid'}));
    await expect(api.capabilities()).rejects.toMatchObject({code: 'invalid_response'});
    const [outbound] = send.mock.calls[0]!;
    expect(outbound.url).toBe(origin + '/follow-api/v1/capabilities');
    expect(outbound.headers.get('authorization')).toBe('Bearer ' + token);
    expect(outbound.redirect).toBe('error');
    expect(outbound.credentials).toBe('omit');
    expect(outbound.cache).toBe('no-store');
  });

  it('replays the exact registration ID and only accepts a matching root', async () => {
    const api = client();
    for (const status of [201, 200]) {
      const body = {rootWorkflowId: 'root-1', created: status === 201, followEnabled: status === 201};
      send.mockResolvedValueOnce(Response.json({...body, debug: token}, {status}));
      expect(await api.register(request, id)).toEqual(body);
    }
    for (const [outbound] of send.mock.calls) {
      expect(outbound.url).toBe(origin + '/follow-api/v1/follows');
      expect(outbound.headers.get('idempotency-key')).toBe(id);
      expect(outbound.method).toBe('POST');
      expect(await outbound.json()).toEqual(request);
    }
    send.mockResolvedValue(Response.json({rootWorkflowId: 'other', created: false, followEnabled: true}));
    await expect(api.register(request, id)).rejects.toMatchObject({code: 'invalid_response'});
    await expect(api.register(request, 'invalid')).rejects.toMatchObject({code: 'invalid_request'});
    expect(send).toHaveBeenCalledTimes(3);
  });

  it.each([[400, 'invalid_request'], [401, 'unauthorized'], [409, 'registration_conflict'],
    [413, 'payload_too_large'], [429, 'rate_limited'], [503, 'unavailable']] as const)(
    'classifies HTTP %i with a fixed, safe error', async (status, code) => {
      send.mockResolvedValue(Response.json({error: token}, {status}));
      await expect(client().register(request, id)).rejects.toMatchObject({code, status, message: code});
    });

  it('distinguishes an unconfigured service from temporary unavailability and sanitizes network errors', async () => {
    send.mockResolvedValueOnce(Response.json({error: 'follow_api_not_configured'}, {status: 503}));
    await expect(client().capabilities()).rejects.toMatchObject({code: 'follow_api_not_configured'});
    send.mockRejectedValue(new Error('Bearer ' + token));
    await expect(client().capabilities()).rejects.toMatchObject({code: 'network_error', message: 'network_error'});
  });

  it('limits request bytes before transport and bounds success and error streams without trusting length', async () => {
    await expect(client().register({...request, title: 'é'.repeat(131072)}, id))
      .rejects.toMatchObject({code: 'payload_too_large'});
    expect(send).not.toHaveBeenCalled();
    for (const status of [200, 503]) {
      send.mockResolvedValueOnce(new Response('é'.repeat(131073), {status, headers: {'content-length': '1'}}));
      await expect(client().capabilities()).rejects.toMatchObject({code: 'response_too_large'});
    }
  });

  it('aborts a stalled request and reports only a timeout code', async () => {
    vi.useFakeTimers();
    send.mockImplementation(req => new Promise((_resolve, reject) =>
      req.signal.addEventListener('abort', () => reject(new Error(token)))));
    const pending = expect(client().capabilities()).rejects.toMatchObject({code: 'timeout'});
    await vi.runAllTimersAsync();
    await pending;
    expect(send.mock.calls[0]![0].signal.aborted).toBe(true);
  });

  it('exposes fresh capabilities through the background action without returning remote extras', async () => {
    const getSettings = vi.spyOn(settings, 'loadSettings').mockResolvedValue({
      tcsFollowBaseUrl: origin, tcsFollowToken: token,
    } as Awaited<ReturnType<typeof settings.loadSettings>>);
    vi.stubGlobal('fetch', send);
    send.mockResolvedValue(Response.json({sites: [{siteId: 'titanhd', deliveryTypes: ['direct'], secret: token}]}));
    try {
      expect(await handle({target: 'background', action: 'taskflow.follow.capabilities'}, {})).toEqual({
        sites: [{siteId: 'titanhd', deliveryTypes: ['direct']}],
      });
    } finally { getSettings.mockRestore(); }
  });
});
