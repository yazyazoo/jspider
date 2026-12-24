import { isCollectorOwnerUrl } from './sidepanel';
import config from '../collectors/keeplinks/config.json';
import { normalizeKeeplinksUrl, type KeeplinksAgentResult,
  type KeeplinksResult } from '../collectors/keeplinks/protocol';

interface Session { tabId: number; ownerUrl: string; url: string; createdAt: number; unavailableSince?: number }
interface Ports {
  getTab(id: number): Promise<{ url?: string | undefined }>;
  createTab(url: string, ownerId: number): Promise<number>;
  removeTab(id: number): Promise<void>;
  focusTab(id: number): Promise<void>;
  send(id: number, message: Record<string, unknown>): Promise<unknown>;
  load(): Promise<Record<string, Session>>;
  save(value: Record<string, Session>): Promise<void>;
  now(): number;
}

const storageKey = 'jspider.keeplinksSessions';
export function browserKeeplinksPorts(): Ports {
  return {
    getTab: async id => { const tab = await chrome.tabs.get(id); return { url: tab.pendingUrl || tab.url }; },
    createTab: async (url, openerTabId) => {
      const tab = await chrome.tabs.create({ url, active: true, openerTabId });
      if (tab.id === undefined) throw new Error('Scheda Keeplinks non creata.');
      return tab.id;
    },
    removeTab: id => chrome.tabs.remove(id),
    focusTab: async id => {
      const tab = await chrome.tabs.update(id, { active: true });
      if (tab) await chrome.windows.update(tab.windowId, { focused: true });
    },
    send: (id, message) => chrome.tabs.sendMessage(id, message),
    load: async () => ((await chrome.storage.session.get(storageKey))[storageKey] ?? {}) as Record<string, Session>,
    save: value => chrome.storage.session.set({ [storageKey]: value }),
    now: Date.now,
  };
}

export class KeeplinksSessions {
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private readonly ports: Ports) {}

  run(ownerId: number | undefined, value: unknown, action: 'prepare' | 'check' | 'focus' | 'cancel'): Promise<KeeplinksResult | null> {
    const work = this.pending.catch(() => undefined).then(() => this.execute(ownerId, value, action));
    this.pending = work;
    return work;
  }

  private async execute(ownerId: number | undefined, value: unknown, action: 'prepare' | 'check' | 'focus' | 'cancel'): Promise<KeeplinksResult | null> {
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
    if (!owner.url || !isCollectorOwnerUrl(owner.url)) throw new Error('Apri JSpider su un articolo supportato.');
    if (session && session.ownerUrl !== owner.url) { await close(); session = undefined; }
    if (!session) {
      if (action !== 'prepare') throw new Error('Sessione Keeplinks scaduta: premi Sblocca per ricominciare.');
      session = { tabId: await this.ports.createTab(url, ownerId as number), ownerUrl: owner.url, url, createdAt: this.ports.now() };
      sessions[key] = session;
      await this.ports.save(sessions);
    }
    const tab = await this.ports.getTab(session.tabId).catch(() => null);
    if (!tab || normalizeKeeplinksUrl(tab.url) !== url) {
      await close();
      throw new Error('La scheda Keeplinks è stata chiusa o ha cambiato pagina.');
    }
    if (this.ports.now() - session.createdAt > config.sessionTimeoutMs) {
      await close();
      throw new Error('Verifica Keeplinks scaduta: premi Sblocca per ricominciare.');
    }
    if (action === 'focus' || action === 'prepare') {
      await this.ports.focusTab(session.tabId);
      return { state: 'waiting', message: 'Completa la verifica nella scheda Keeplinks. I link verranno recuperati automaticamente.' };
    }
    const response = await this.ports.send(session.tabId, { target: 'keeplinks', action: 'read' }).catch(() => null) as {
      ok?: boolean; data?: KeeplinksAgentResult; error?: { message?: string };
    } | null;
    if (!response) {
      session.unavailableSince ??= this.ports.now();
      await this.ports.save(sessions);
      if (this.ports.now() - session.unavailableSince > config.readyTimeoutMs) {
        throw new Error('Keeplinks non risponde. Ricarica JSpider e riprova lo sblocco.');
      }
      return { state: 'waiting', message: 'Attendo il caricamento della verifica Keeplinks…' };
    }
    if (session.unavailableSince !== undefined) {
      delete session.unavailableSince;
      await this.ports.save(sessions);
    }
    if (!response.ok || !response.data) throw new Error(response.error?.message ?? 'Lettura Keeplinks non riuscita.');
    if (response.data.state === 'ready') {
      const ready = { ...response.data, entryUrl: url, lastUnlockedUrl: tab.url ?? url };
      await close();
      await this.ports.focusTab(ownerId as number).catch(() => undefined);
      return ready;
    }
    return response.data;
  }
}
