import { expect, it, vi } from 'vitest';
import { hasSeerrAccess, requestSeerrAccess } from '../../src/seerr/permissions';

it.each(['https://seer.example', 'https://seer.example/'])('requests only the configured Jellyseerr origin: %s', async base => {
  const permissions = { contains: vi.fn(async () => true), request: vi.fn(async () => true) };
  const pending = requestSeerrAccess(base, permissions as never);
  expect(permissions.request).toHaveBeenCalledWith({ origins: ['https://seer.example/*'] });
  await expect(pending).resolves.toBe(true);
  await expect(hasSeerrAccess(base, permissions as never)).resolves.toBe(true);
});

it('allows local HTTP but rejects remote HTTP before requesting access', () => {
  const permissions = { contains: vi.fn(), request: vi.fn() };
  expect(() => requestSeerrAccess('http://remote.example', permissions as never)).toThrow('URL base');
  expect(permissions.request).not.toHaveBeenCalled();
  requestSeerrAccess('http://localhost:5055', permissions as never);
  expect(permissions.request).toHaveBeenCalledWith({ origins: ['http://localhost/*'] });
});
