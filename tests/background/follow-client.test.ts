import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FollowClient } from '../../src/background/follow-client';

const origin = 'http://127.0.0.1:3210';
const token = 'example-private-token';
const document = {schemaVersion: 1 as const, rootWorkflowId: '0012345'};
function registration(status: 200 | 201) {
  return Response.json({rootWorkflowId: document.rootWorkflowId, created: status === 201,
    followEnabled: true, status: 'waiting_emby', lastError: null}, {status});
}
const contains = vi.fn(async () => true);
const send = vi.fn<(request: Request) => Promise<Response>>();

beforeEach(() => {
  contains.mockReset().mockResolvedValue(true);
  send.mockReset();
  vi.stubGlobal('chrome', {permissions: {contains}});
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('Follow registration transport', () => {
  it('posts the one JSON once to the simple endpoint', async () => {
    send.mockResolvedValue(registration(201));
    const client = new FollowClient(origin, token, send);
    await expect(client.register(document as never)).resolves.toMatchObject({created: true});
    expect(send).toHaveBeenCalledOnce();
    const request = send.mock.calls[0]![0];
    expect(request.url).toBe(origin + '/api/follow/follows');
    expect(request.method).toBe('POST');
    expect(request.headers.get('authorization')).toBe('Bearer ' + token);
    expect(request.headers.has('idempotency-key')).toBe(false);
    expect(await request.json()).toEqual(document);
  });

  it('includes HTTP status, code and safe detail and does not retry on validation errors', async () => {
    send.mockResolvedValue(Response.json({error: 'invalid_registration', detail: `invalid source ${token}`}, {status: 400}));
    const client = new FollowClient(origin, token, send);
    await expect(client.register(document as never)).rejects.toMatchObject({
      code: 'invalid_registration', status: 400,
      message: 'Follow HTTP 400: invalid_registration — invalid source [redacted]',
    });
    expect(send).toHaveBeenCalledOnce();
  });

  it('retries a timeout with the identical body and accepts an existing registration', async () => {
    vi.useFakeTimers();
    send.mockImplementationOnce(request => new Promise((_resolve, reject) => {
      request.signal.addEventListener('abort', () => reject(request.signal.reason), {once: true});
    })).mockResolvedValueOnce(registration(200));
    const pending = new FollowClient(origin, token, send).register(document as never);
    const verified = expect(pending).resolves.toMatchObject({rootWorkflowId: '0012345', created: false});
    await vi.advanceTimersByTimeAsync(10_000);
    await verified;
    expect(send.mock.calls.map(([request]) => request.url)).toEqual(Array(2).fill(origin + '/api/follow/follows'));
    const [original, retried] = await Promise.all(send.mock.calls.map(([request]) => request.text()));
    expect(retried).toBe(original);
    expect(JSON.parse(retried!)).toEqual(document);
  });

  it('reports a registration conflict without retrying', async () => {
    send.mockResolvedValue(Response.json({error: 'registration_conflict'}, {status: 409}));
    await expect(new FollowClient(origin, token, send).register(document as never))
      .rejects.toMatchObject({status: 409, code: 'registration_conflict'});
    expect(send).toHaveBeenCalledOnce();
  });

  it('fails before transport without host permission', async () => {
    contains.mockResolvedValue(false);
    await expect(new FollowClient(origin, token, send).register(document as never))
      .rejects.toMatchObject({code: 'permission_denied'});
    expect(send).not.toHaveBeenCalled();
  });
});
