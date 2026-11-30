import type { GlobalSearchState } from './contracts';

export function diagnosticSnapshot(root: Document, url: string, state: GlobalSearchState | null) {
  const copy = root.documentElement.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('script,input[type="password"]').forEach(node => node.remove());
  const actualInputs = [...root.querySelectorAll<HTMLInputElement>('input:not([type="password"])')];
  const clonedInputs = [...copy.querySelectorAll<HTMLInputElement>('input')];
  actualInputs.forEach((input, index) => {
    const clone = clonedInputs[index];
    if (!clone) return;
    clone.setAttribute('value', input.value);
    clone.toggleAttribute('checked', input.checked);
  });
  root.querySelectorAll<HTMLSelectElement>('select').forEach((select, index) => {
    const clone = copy.querySelectorAll('select')[index];
    if (clone) [...clone.options].forEach(option => option.toggleAttribute('selected', option.value === select.value));
  });
  return { url, title: root.title, source: 'extension-dom', html: '<!doctype html>\n' + copy.outerHTML,
    search: state ? { id: state.id, query: state.query, done: state.done, sites: state.sites.map(site => ({
      siteId: site.siteId, siteName: site.siteName, status: site.status, message: site.message ?? '', offers: site.offers.length,
    })) } : null };
}

export function installSearchDiagnostics(getState: () => GlobalSearchState | null, api = chrome, root = document): void {
  if (!api.runtime.onMessageExternal) return;
  api.runtime.onMessageExternal.addListener((message, sender, reply) => {
    if (message?.action !== 'jspider.search.read') return undefined;
    void (async () => {
      const url = new URL(root.location.href);
      if (url.protocol !== 'chrome-extension:' || url.hostname !== api.runtime.id || url.pathname !== '/search.html') throw new Error('diagnostic_page_not_allowed');
      if (!sender.id || !/^[a-p]{32}$/.test(sender.id)) throw new Error('bridge_not_authorized');
      const response = await fetch(api.runtime.getURL('config.local.json'), { cache: 'no-store' });
      if (!response.ok) throw new Error('bridge_not_authorized');
      const config = await response.json() as Record<string, unknown>;
      if (config.diagnosticBridgeExtensionId !== sender.id) throw new Error('bridge_not_authorized');
      const tab = await api.tabs.getCurrent();
      if (!tab?.id || tab.id !== message.tabId) return;
      reply({ ok: true, data: diagnosticSnapshot(root, url.href, getState()) });
    })().catch(() => reply({ ok: false, error: { message: 'global_search_read_not_authorized_or_available' } }));
    return true;
  });
}
