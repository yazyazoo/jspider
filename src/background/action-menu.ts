import config from './action-menu.config.json';

export function installActionSearchMenu(api = chrome): void {
  if (!api.contextMenus) return;
  const create = () => api.contextMenus.create({ id: config.id, title: config.title, contexts: ['action'] }, () => {
    // Existing menu entries survive service worker restarts.
    void api.runtime.lastError;
  });
  api.runtime.onInstalled.addListener(create);
  api.runtime.onStartup.addListener(create);
  api.contextMenus.onClicked.addListener(info => {
    if (info.menuItemId !== config.id) return;
    void api.tabs.create({ url: api.runtime.getURL(config.page) }).catch(error => console.error('Apertura Ricerca globale non riuscita:', error));
  });
}
