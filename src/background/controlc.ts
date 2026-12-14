import { isSupportedOverlayUrl } from './sidepanel';
import { normalizeControlcUrl, type ControlcResult } from '../collectors/controlc/protocol';

interface Ports {
  getTab(id: number): Promise<{url?: string | undefined}>;
  createTab(url: string): Promise<number>;
  removeTab(id: number): Promise<void>;
  send(id: number, message: Record<string, unknown>): Promise<unknown>;
  wait(): Promise<void>;
}

export function browserControlcPorts(): Ports {
  return {
    getTab: id => chrome.tabs.get(id),
    createTab: async url => {
      const tab = await chrome.tabs.create({url, active: false});
      if (tab.id === undefined) throw new Error('Scheda ControlC non creata.');
      return tab.id;
    },
    removeTab: id => chrome.tabs.remove(id),
    send: (id, message) => chrome.tabs.sendMessage(id, message),
    wait: () => new Promise(resolve => setTimeout(resolve, 200)),
  };
}

export class ControlcSessions {
  private readonly tabs = new Map<string, number>();
  constructor(private readonly ports: Ports) {}

  async run(ownerId: number | undefined, value: unknown, action: 'prepare' | 'cancel'): Promise<ControlcResult | null> {
    const url = normalizeControlcUrl(value);
    if (!Number.isInteger(ownerId) || !url) throw new Error('Richiesta ControlC non valida.');
    const key = ownerId + ':' + url;
    if (action === 'cancel') {
      const tabId = this.tabs.get(key);
      if (tabId !== undefined) await this.ports.removeTab(tabId).catch(() => undefined);
      this.tabs.delete(key);
      return null;
    }
    const owner = await this.ports.getTab(ownerId as number);
    if (!owner.url || !isSupportedOverlayUrl(owner.url)) throw new Error('Apri JSpider su un articolo supportato.');
    const tabId = await this.ports.createTab(url);
    this.tabs.set(key, tabId);
    try {
      for (let attempt = 0; attempt < 60; attempt++) {
        if (this.tabs.get(key) !== tabId) return null;
        const response = await this.ports.send(tabId, {target: 'controlc', action: 'read'}).catch(() => null) as {
          ok?: boolean;
          data?: {state: 'ready'; links: string[]};
          error?: {message?: string};
        } | null;
        if (!response) { await this.ports.wait(); continue; }
        if (!response.ok || !response.data) throw new Error(response.error?.message ?? 'Lettura ControlC non riuscita.');
        return {...response.data, entryUrl: url, lastUnlockedUrl: url};
      }
      throw new Error('ControlC non risponde. Riprova la lettura.');
    } finally {
      if (this.tabs.get(key) === tabId) {
        this.tabs.delete(key);
        await this.ports.removeTab(tabId).catch(() => undefined);
      }
    }
  }
}
