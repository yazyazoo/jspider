import { describe, expect, it, vi } from 'vitest';
import { KeeplinksSessions } from '../../src/background/keeplinks';

const url = 'https://www.keeplinks.org/p3/a9ps9cd2v242z';
function fixture() {
  const ownerUrl = 'https://oltreilparadiso.fans/film/webdl-1080/123-film.html';
  const tabs = new Map<number, {url: string}>([[1, {url: ownerUrl}]]);
  let saved = {};
  const ports = {
    getTab: vi.fn(async (id: number) => { const tab = tabs.get(id); if (!tab) throw new Error('missing'); return tab; }),
    createTab: vi.fn(async (url: string) => { tabs.set(10, {url}); return 10; }),
    removeTab: vi.fn(async (id: number) => { tabs.delete(id); }),
    send: vi.fn(async (_id: number, message: Record<string, unknown>) => message.action === 'ping'
      ? {ok: true} : {ok: true, data: message.action === 'submit'
        ? {state:'ready', links:['https://filestore.me/abcdefghijkl']}
        : {state:'captcha', image:'data:image/png;base64,YQ==', message:'Code'}}),
    load: vi.fn(async () => structuredClone(saved)),
    save: vi.fn(async value => { saved = structuredClone(value); }),
    wait: vi.fn(async () => undefined),
  };
  return {ports, tabs, sessions: new KeeplinksSessions(ports)};
}

describe('Keeplinks session ownership', () => {
  it('creates nothing until prepare and does nothing on an unused cancellation', async () => {
    const {sessions, ports} = fixture();
    expect(ports.createTab).not.toHaveBeenCalled();
    await sessions.run(1, url, 'cancel');
    expect(ports.createTab).not.toHaveBeenCalled();
    expect(ports.send).not.toHaveBeenCalled();
  });

  it('keeps the same owned tab during the challenge and closes it after link extraction', async () => {
    const {sessions, ports} = fixture();
    expect(await sessions.run(1,url,'prepare')).toMatchObject({state:'captcha'});
    expect(ports.removeTab).not.toHaveBeenCalled();
    expect(await sessions.run(1,url,'submit','code')).toEqual({
      state:'ready',links:['https://filestore.me/abcdefghijkl'],entryUrl:url,lastUnlockedUrl:url,
    });
    expect(ports.createTab).toHaveBeenCalledTimes(1);
    expect(ports.removeTab).toHaveBeenCalledWith(10);
  });

  it('survives a background worker restart via session storage and closes on deselection', async () => {
    const {sessions, ports} = fixture();
    await sessions.run(1,url,'prepare');
    const restarted = new KeeplinksSessions(ports);
    await restarted.run(1,url,'refresh');
    expect(ports.createTab).toHaveBeenCalledTimes(1);
    await restarted.run(1,url,'cancel');
    expect(ports.removeTab).toHaveBeenCalledWith(10);
    await expect(restarted.run(1,url,'submit','x')).rejects.toThrow('scaduta');
  });

  it('refuses unrelated URLs or unsupported owner tabs before opening a container', async () => {
    const {sessions, ports, tabs} = fixture();
    await expect(sessions.run(1,'https://evil.example','prepare')).rejects.toThrow('non valida');
    tabs.set(1,{url:'https://example.com'});
    await expect(sessions.run(1,url,'prepare')).rejects.toThrow('supportato');
    expect(ports.createTab).not.toHaveBeenCalled();
  });

  it('does not submit to a support tab that navigated to another site', async () => {
    const {sessions, ports, tabs} = fixture();
    await sessions.run(1,url,'prepare');
    tabs.set(10,{url:'https://example.com'});
    await expect(sessions.run(1,url,'submit','secret')).rejects.toThrow('scaduta');
    expect(ports.send.mock.calls.some(call => call[1].action === 'submit')).toBe(false);
    expect(ports.removeTab).not.toHaveBeenCalled();
  });
});
