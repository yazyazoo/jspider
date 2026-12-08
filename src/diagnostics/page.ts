export interface PageDiagnosticsOptions<T> {
  path: '/search.html' | '/sidebar.html';
  actions: readonly string[];
  snapshot(url: string): T;
  error: string;
}

const sensitiveControl = (element: Element): boolean => {
  if (element.closest('[data-secret]')) return true;
  if (element instanceof HTMLInputElement && element.type === 'password') return true;
  const identity = ['id', 'name', 'autocomplete', 'placeholder', 'aria-label']
    .map(name => element.getAttribute(name) ?? '').join(' ');
  return /(?:password|passphrase|token|secret|credential|api[-_ ]?key|authorization|bearer)/i.test(identity);
};

export function sanitizeDiagnosticHtml(root: Document): string {
  const copy = root.documentElement.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('script').forEach(node => node.remove());
  const actual = [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input,textarea,select')];
  const cloned = [...copy.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input,textarea,select')];
  actual.forEach((control, index) => {
    const clone = cloned[index];
    if (!clone) return;
    if (sensitiveControl(control)) { clone.remove(); return; }
    if (control instanceof HTMLInputElement && clone instanceof HTMLInputElement) {
      clone.setAttribute('value', control.value);
      clone.toggleAttribute('checked', control.checked);
    } else if (control instanceof HTMLTextAreaElement && clone instanceof HTMLTextAreaElement) {
      clone.textContent = control.value;
    } else if (control instanceof HTMLSelectElement && clone instanceof HTMLSelectElement) {
      [...clone.options].forEach(option => option.toggleAttribute('selected', option.value === control.value));
    }
  });
  copy.querySelectorAll('[data-secret]').forEach(node => node.remove());
  return '<!doctype html>\n' + copy.outerHTML;
}

export function installPageDiagnostics<T>(
  options: PageDiagnosticsOptions<T>, api = chrome, root = document,
): void {
  if (!api.runtime.onMessageExternal) return;
  api.runtime.onMessageExternal.addListener((message, sender, reply) => {
    if (!options.actions.includes(String(message?.action ?? ''))) return undefined;
    void (async () => {
      const url = new URL(root.location.href);
      if (url.protocol !== 'chrome-extension:' || url.hostname !== api.runtime.id || url.pathname !== options.path) {
        throw new Error('diagnostic_page_not_allowed');
      }
      if (!sender.id || !/^[a-p]{32}$/.test(sender.id)) throw new Error('bridge_not_authorized');
      const response = await fetch(api.runtime.getURL('config.local.json'), { cache: 'no-store' });
      if (!response.ok) throw new Error('bridge_not_authorized');
      const config = await response.json() as Record<string, unknown>;
      if (config.diagnosticBridgeExtensionId !== sender.id) throw new Error('bridge_not_authorized');
      const tab = await api.tabs.getCurrent();
      if (!tab?.id || tab.id !== message.tabId) return null;
      return options.snapshot(url.href);
    })().then(
      data => { if (data !== null) reply({ ok: true, data }); },
      () => reply({ ok: false, error: { message: options.error } }),
    );
    return true;
  });
}
