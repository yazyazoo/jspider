import { describe, expect, it, vi } from 'vitest';
import { PublicCollectorSessions } from '../../src/background/public-collector';

const url = 'https://controlc.com/ipv9jl71';
const ownerUrl = 'https://hditaliabits.online/595750-i-due-volti-di-gennaio.html';

function fixture(response: unknown = {
  ok: true,
  data: {state: 'ready', links: ['https://filestore.me/k103lqid5ic0/movie.part01.rar']},
}) {
  const ports = {
    getTab: vi.fn(async (id: number) => id === 1 ? {url: ownerUrl} : {url}),
    createTab: vi.fn(async () => 10),
    removeTab: vi.fn(async () => undefined),
    send: vi.fn(async () => response),
    wait: vi.fn(async () => undefined),
  };
  return {ports, sessions: new PublicCollectorSessions(ports)};
}

describe('ControlC support tab', () => {
  it('reads the public paste once and closes its support tab', async () => {
    const {ports, sessions} = fixture();
    await expect(sessions.run(1, url, 'prepare', 'controlc')).resolves.toEqual({
      state: 'ready',
      links: ['https://filestore.me/k103lqid5ic0/movie.part01.rar'],
      entryUrl: url,
      lastUnlockedUrl: url,
    });
    expect(ports.createTab).toHaveBeenCalledWith(url);
    expect(ports.send).toHaveBeenCalledWith(10, {target: 'controlc', action: 'read'});
    expect(ports.removeTab).toHaveBeenCalledWith(10);
  });

  it('reads KeepShield in the same kind of support tab and sends only a read request', async () => {
    const { ports, sessions } = fixture();
    const landing = 'https://www.keepshield.org/safe/1da28516';
    await expect(sessions.run(1, landing, 'prepare', 'keepshield')).resolves.toMatchObject({
      state: 'ready', entryUrl: landing, lastUnlockedUrl: landing,
    });
    expect(ports.createTab).toHaveBeenCalledExactlyOnceWith(landing);
    expect(ports.send).toHaveBeenCalledExactlyOnceWith(10, { target: 'keepshield', action: 'read' });
    expect(ports.removeTab).toHaveBeenCalledExactlyOnceWith(10);
  });

  it('rejects foreign URLs before opening a tab and closes its tab after a page error', async () => {
    const invalid = fixture();
    await expect(invalid.sessions.run(1, 'https://evil.example/paste', 'prepare', 'controlc')).rejects.toThrow('non valida');
    expect(invalid.ports.createTab).not.toHaveBeenCalled();

    const failed = fixture({ok: false, error: {message: 'Pagina ControlC non riconosciuta.'}});
    await expect(failed.sessions.run(1, url, 'prepare', 'controlc')).rejects.toThrow('Pagina ControlC non riconosciuta.');
    expect(failed.ports.removeTab).toHaveBeenCalledWith(10);
  });
});
