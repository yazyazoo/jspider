import { isSupportedOverlayUrl } from './sidepanel';
import { normalizeKeeplinksUrl, type KeeplinksAction, type KeeplinksAgentResult,
  type KeeplinksResult } from '../collectors/keeplinks/protocol';

interface Session { tabId: number; ownerUrl: string; url: string }
interface Ports {
  getTab(id: number): Promise<{ url?: string | undefined }>;
  createTab(url: string): Promise<number>;
  removeTab(id: number): Promise<void>;
  send(id: number, message: Record<string, unknown>): Promise<unknown>;
  load(): Promise<Record<string, Session>>;
  save(value: Record<string, Session>): Promise<void>;
  wait(): Promise<void>;
}

const storageKey = 'jspider.keeplinksSessions';
export function browserKeeplinksPorts(): Ports {
  return {
    getTab: id => chrome.tabs.get(id),
    createTab: async url => {
      const tab = await chrome.tabs.create({ url, active: false });
      if (tab.id === undefined) throw new Error('Scheda Keeplinks non creata.');
      return tab.id;
    },
    removeTab: id => chrome.tabs.remove(id),
    send: (id, message) => chrome.tabs.sendMessage(id, message),
    load: async () => ((await chrome.storage.session.get(storageKey))[storageKey] ?? {}) as Record<string, Session>,
    save: value => chrome.storage.session.set({ [storageKey]: value }),
    wait: () => new Promise(resolve => setTimeout(resolve, 200)),
  };
}

export class KeeplinksSessions {
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private readonly ports: Ports) {}

  run(ownerId: number | undefined, value: unknown, action: KeeplinksAction | 'cancel', code?: string): Promise<KeeplinksResult | null> {
    const work = this.pending.catch(() => undefined).then(() => this.execute(ownerId, value, action, code));
    this.pending = work;
    return work;
  }

  private async execute(ownerId: number | undefined, value: unknown, action: KeeplinksAction | 'cancel', code?: string): Promise<KeeplinksResult | null> {
    const url = normalizeKeeplinksUrl(value);
    if (!Number.isInteger(ownerId) || !url) throw new Error('Richiesta Keeplinks non valida.');
    const sessions = await this.ports.load();
    const key = String(ownerId) + ':' + url;
    let session = sessions[key];
    const close = async () => {
      if (session) {
        const tab = await this.ports.getTab(session.tabId).catch(() => null);
        if (tab?.url && normalizeKeeplinksUrl(tab.url) === session.url) {
          await this.ports.removeTab(session.tabId).catch(() => undefined);
        }
        delete sessions[key];
        await this.ports.save(sessions);
      }
    };
    if (action === 'cancel') { await close(); return null; }
    const owner = await this.ports.getTab(ownerId as number);
    if (!owner.url || !isSupportedOverlayUrl(owner.url)) throw new Error('Apri JSpider su un articolo supportato.');
    if (session && (session.ownerUrl !== owner.url
      || normalizeKeeplinksUrl((await this.ports.getTab(session.tabId).catch(() => null))?.url) !== url)) {
      await close(); session = undefined;
    }
    if (!session) {
      if (action !== 'prepare') throw new Error('Sessione Keeplinks scaduta: premi Sblocca per ricominciare.');
      session = { tabId: await this.ports.createTab(url), ownerUrl: owner.url, url };
      sessions[key] = session;
      await this.ports.save(sessions);
      let available = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        if (await this.ports.send(session.tabId, { target: 'keeplinks', action: 'ping' })
          .then(result => Boolean((result as { ok?: boolean })?.ok)).catch(() => false)) { available = true; break; }
        await this.ports.wait();
      }
      if (!available) { await close(); throw new Error('Keeplinks non risponde: controlla eventuali verifiche nella scheda di appoggio.'); }
    }
    const response = await this.ports.send(session.tabId, { target: 'keeplinks', action, code }) as {
      ok?: boolean; data?: KeeplinksAgentResult; error?: { message?: string };
    };
    if (!response?.ok || !response.data) throw new Error(response?.error?.message ?? 'Sblocco Keeplinks non riuscito.');
    if (response.data.state === 'ready') {
      const ready = { ...response.data, entryUrl: url, lastUnlockedUrl: url };
      await close();
      return ready;
    }
    return response.data;
  }
}
