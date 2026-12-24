import { describe, expect, it, vi } from 'vitest';
import { KeeplinksSessions } from '../../src/background/keeplinks';

const url = 'https://www.keeplinks.org/p3/a9ps9cd2v242z';
function fixture() {
  const ownerUrl = 'https://oltreilparadiso.fans/film/webdl-1080/123-film.html';
  const tabs = new Map<number, {url: string;active:boolean}>([[1, {url: ownerUrl,active:false}]]);
  let saved = {};
  let unlocked=false;let now=1000;
  const ports = {
    getTab: vi.fn(async (id: number) => { const tab = tabs.get(id); if (!tab) throw new Error('missing'); return tab; }),
    createTab: vi.fn(async (url: string,_owner:number) => { tabs.set(10, {url,active:true}); return 10; }),
    removeTab: vi.fn(async (id: number) => { tabs.delete(id); }),
    focusTab:vi.fn(async(_id:number)=>undefined),
    send: vi.fn(async () => ({ok:true,data:unlocked
      ? {state:'ready',links:['https://filestore.me/abcdefghijkl']}
      : {state:'waiting',message:'Verify'}})),
    load: vi.fn(async () => structuredClone(saved)),
    save: vi.fn(async value => { saved = structuredClone(value); }),
    now:()=>now,
  };
  return {ports, tabs, sessions: new KeeplinksSessions(ports),unlock(){unlocked=true;},expire(){now+=300001;}};
}

describe('Keeplinks session ownership', () => {
  it('creates nothing until prepare and does nothing on an unused cancellation', async () => {
    const {sessions, ports} = fixture();
    expect(ports.createTab).not.toHaveBeenCalled();
    await sessions.run(1, url, 'cancel');
    expect(ports.createTab).not.toHaveBeenCalled();
    expect(ports.send).not.toHaveBeenCalled();
  });

  it('opens the original page visibly and waits for the human without submitting the captcha', async () => {
    const {sessions, ports} = fixture();
    expect(await sessions.run(1,url,'prepare')).toMatchObject({state:'waiting'});
    expect(ports.createTab).toHaveBeenCalledWith(url,1);
    expect(ports.send).not.toHaveBeenCalled();
    expect(await sessions.run(1,url,'check')).toMatchObject({state:'waiting'});
    expect(ports.send).toHaveBeenCalledWith(10,{target:'keeplinks',action:'read'});
    expect(ports.removeTab).not.toHaveBeenCalled();
  });

  it('closes its own tab and returns to the launcher after link extraction', async () => {
    const {sessions, ports,unlock} = fixture();
    await sessions.run(1,url,'prepare');unlock();
    expect(await sessions.run(1,url,'check')).toEqual({
      state:'ready',links:['https://filestore.me/abcdefghijkl'],entryUrl:url,lastUnlockedUrl:url,
    });
    expect(ports.removeTab).toHaveBeenCalledWith(10);
    expect(ports.focusTab).toHaveBeenLastCalledWith(1);
  });

  it('returns to the launcher after capture even when an ad is active, leaving the ad open', async () => {
    const { sessions, ports, tabs, unlock } = fixture();
    await sessions.run(1, url, 'prepare');
    tabs.set(10, { url, active: false });
    tabs.set(11, { url: 'https://ad.example/', active: true });
    unlock();
    expect(await sessions.run(1, url, 'check')).toMatchObject({ state: 'ready' });
    expect(ports.removeTab).toHaveBeenCalledExactlyOnceWith(10);
    expect(tabs.has(11)).toBe(true);
    expect(ports.focusTab).toHaveBeenLastCalledWith(1);
  });

  it('survives a background worker restart via session storage and closes on deselection', async () => {
    const {sessions, ports} = fixture();
    await sessions.run(1,url,'prepare');
    const restarted = new KeeplinksSessions(ports);
    await restarted.run(1,url,'cancel');
    expect(ports.createTab).toHaveBeenCalledTimes(1);
    expect(ports.removeTab).toHaveBeenCalledWith(10);
    await expect(restarted.run(1,url,'check')).rejects.toThrow('scaduta');
  });

  it('refuses unrelated URLs or unsupported owner tabs before opening a container', async () => {
    const {sessions, ports, tabs} = fixture();
    await expect(sessions.run(1,'https://evil.example','prepare')).rejects.toThrow('non valida');
    tabs.set(1,{url:'https://example.com',active:false});
    await expect(sessions.run(1,url,'prepare')).rejects.toThrow('supportato');
    expect(ports.createTab).not.toHaveBeenCalled();
  });

  it('does not read a support tab that navigated to another site', async () => {
    const {sessions, ports, tabs} = fixture();
    await sessions.run(1,url,'prepare');
    tabs.set(10,{url:'https://example.com',active:true});
    await expect(sessions.run(1,url,'check')).rejects.toThrow('cambiato');
    expect(ports.send).not.toHaveBeenCalled();
    expect(ports.removeTab).not.toHaveBeenCalled();
  });
});
