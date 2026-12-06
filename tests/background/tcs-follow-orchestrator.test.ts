import { describe, expect, it, vi } from 'vitest';
import { registerFollow } from '../../src/background/tcs-follow-orchestrator';

const document = {schemaVersion: 1 as const, rootWorkflowId: '4469927'};

describe('simple TCS Follow sender', () => {
  it('sends the registration exactly once and returns the TCS record', async () => {
    const client = {register: vi.fn(async () => ({rootWorkflowId: '4469927', created: true,
      followEnabled: true, status: 'active', lastError: null}))};
    await expect(registerFollow(document as never, client)).resolves.toMatchObject({created: true});
    expect(client.register).toHaveBeenCalledOnce();
    expect(client.register).toHaveBeenCalledWith(document);
  });

  it('surfaces the first error without retrying or persisting anything', async () => {
    const error = new Error('TCS Follow HTTP 400: tcs_show_not_found — season missing');
    const client = {register: vi.fn(async () => { throw error; })};
    await expect(registerFollow(document as never, client)).rejects.toBe(error);
    expect(client.register).toHaveBeenCalledOnce();
  });
});
