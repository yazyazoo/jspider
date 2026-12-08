import { installPageDiagnostics, sanitizeDiagnosticHtml } from '../diagnostics/page';

const texts = (root: Document, selector: string): string[] => [...new Set(
  [...root.querySelectorAll<HTMLElement>(selector)]
    .filter(element => !element.hidden && element.getAttribute('aria-hidden') !== 'true')
    .map(element => (element.textContent ?? '').replace(/\s+/g, ' ').trim())
    .filter(Boolean),
)];

export function sidebarDiagnosticSnapshot(root: Document, url: string) {
  return {
    url,
    title: root.title,
    source: 'extension-dom',
    page: 'sidebar',
    html: sanitizeDiagnosticHtml(root),
    statuses: texts(root, '[role="status"],[role="alert"],#status,#page-error,.collector-error'),
    collectors: texts(root, '.collector-unlock'),
  };
}

export function installSidebarDiagnostics(api = chrome, root = document): void {
  installPageDiagnostics({
    path: '/sidebar.html',
    actions: ['jspider.page.read'],
    snapshot: url => sidebarDiagnosticSnapshot(root, url),
    error: 'sidebar_read_not_authorized_or_available',
  }, api, root);
}
