import config from './action-menu.config.json';
import { isSupportedOverlayUrl } from './sidepanel';
import { loadSettings } from './settings';
import { DEFAULT_FOLLOW_WEBUI_URL } from '../domain/follow-url';

export function installActionSearchMenu(
  api = chrome,
  readFollowSettings: () => Promise<{ followBaseUrl: string }> = loadSettings,
): void {
  if (!api.contextMenus) return;
  const add = (properties: chrome.contextMenus.CreateProperties) => {
    api.contextMenus.create(properties, () => { void api.runtime.lastError; });
  };
  const create = async () => {
    await api.contextMenus.removeAll();
    const stored = await api.storage.local.get(config.widthStorageKey);
    const storedWidth = Number(stored[config.widthStorageKey]);
    const selected = config.widths.includes(storedWidth) ? storedWidth : null;
    add({ id: config.id, title: config.title, contexts: ['action'] });
    add({ id: 'jspider-action-separator', type: 'separator', contexts: ['action'] });
    add({ id: config.logId, title: 'Log JSON', contexts: ['action'] });
    add({ id: config.settingsId, title: 'Impostazioni', contexts: ['action'] });
    add({ id: config.followId, title: 'Apri WebUI Follow', contexts: ['action'] });
    add({ id: config.widthId, title: 'Larghezza pagina', contexts: ['action'] });
    for (const width of config.widths) add({
      id: `${config.widthId}-${width}`,
      parentId: config.widthId,
      title: `${width} px`,
      type: 'radio',
      checked: width === selected,
      contexts: ['action'],
    });
  };
  api.runtime.onInstalled.addListener(() => { void create(); });
  api.runtime.onStartup.addListener(() => { void create(); });
  api.contextMenus.onClicked.addListener((info, tab) => {
    const id = String(info.menuItemId);
    if (id === config.id) {
      void api.tabs.create({ url: api.runtime.getURL(config.page) })
        .catch(error => console.error('Apertura Ricerca globale non riuscita:', error));
      return;
    }
    if (id === config.followId) {
      void readFollowSettings()
        .then(({ followBaseUrl }) => api.tabs.create({ url: followBaseUrl || DEFAULT_FOLLOW_WEBUI_URL }))
        .catch(error => console.error('Apertura WebUI Follow non riuscita:', error));
      return;
    }
    if (id === config.settingsId && (!tab?.url || !isSupportedOverlayUrl(tab.url))) {
      void api.tabs.create({ url: api.runtime.getURL('sidebar.html?view=settings') })
        .catch(error => console.error('Apertura impostazioni JSpider non riuscita:', error));
      return;
    }
    if (tab?.id === undefined || !tab.url || !isSupportedOverlayUrl(tab.url)) return;
    let request: Record<string, unknown> | null = null;
    if (id === config.logId) request = { view: 'log' };
    else if (id === config.settingsId) request = { view: 'settings' };
    else if (id.startsWith(`${config.widthId}-`)) {
      const width = Number(id.slice(config.widthId.length + 1));
      if (config.widths.includes(width)) request = { width };
    }
    if (!request) return;
    void api.tabs.sendMessage(tab.id, { target: 'content', action: 'overlay.open', ...request })
      .catch(error => console.error('Apertura JSpider non riuscita:', error));
  });
}
