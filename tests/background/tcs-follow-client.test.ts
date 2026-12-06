import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TcsFollowClient } from '../../src/background/tcs-follow-client';

const origin = 'https://tcs.example:8443';
const token = 'example-private-token';
const document = {schemaVersion: 1 as const, rootWorkflowId: 'root-1'};
const contains = vi.fn(async () => true);
const send = vi.fn<(request: Request) => Promise<Response>>();

beforeEach(() => {
  contains.mockReset().mockResolvedValue(true);
  send.mockReset();
  vi.stubGlobal('chrome', {permissions: {contains}});
});
afterEach(() => vi.unstubAllGlobals());

describe('TCS Follow one-shot transport', () => {
  it('posts the one JSON once to the simple endpoint', async () => {
    send.mockResolvedValue(Response.json({rootWorkflowId: 'root-1', created: true,
      followEnabled: true, status: 'active', lastError: null}, {status: 201}));
    const client = new TcsFollowClient(origin, token, send);
    await expect(client.register(document as never)).resolves.toMatchObject({created: true});
    expect(send).toHaveBeenCalledOnce();
    const request = send.mock.calls[0]![0];
    expect(request.url).toBe(origin + '/api/follow/follows');
    expect(request.method).toBe('POST');
    expect(request.headers.get('authorization')).toBe('Bearer ' + token);
    expect(request.headers.has('idempotency-key')).toBe(false);
    expect(await request.json()).toEqual(document);
  });

  it('includes HTTP status, TCS code and detail and does not retry', async () => {
    send.mockResolvedValue(Response.json({error: 'tcs_show_not_found', detail: 'season 1 is absent'}, {status: 400}));
    const client = new TcsFollowClient(origin, token, send);
    await expect(client.register(document as never)).rejects.toMatchObject({
      code: 'tcs_show_not_found', status: 400,
      message: 'TCS Follow HTTP 400: tcs_show_not_found — season 1 is absent',
    });
    expect(send).toHaveBeenCalledOnce();
  });

  it('fails before transport without host permission', async () => {
    contains.mockResolvedValue(false);
    await expect(new TcsFollowClient(origin, token, send).register(document as never))
      .rejects.toMatchObject({code: 'permission_denied'});
    expect(send).not.toHaveBeenCalled();
  });
});
