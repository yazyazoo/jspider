import type { GlobalSearchState } from './contracts';
import { installPageDiagnostics, sanitizeDiagnosticHtml } from '../diagnostics/page';

export function diagnosticSnapshot(root: Document, url: string, state: GlobalSearchState | null) {
  return { url, title: root.title, source: 'extension-dom', html: sanitizeDiagnosticHtml(root),
    search: state ? { id: state.id, query: state.query, done: state.done, sites: state.sites.map(site => ({
      siteId: site.siteId, siteName: site.siteName, status: site.status, message: site.message ?? '', offers: site.offers.length,
    })) } : null };
}

export function installSearchDiagnostics(getState: () => GlobalSearchState | null, api = chrome, root = document): void {
  installPageDiagnostics({
    path: '/search.html',
    actions: ['jspider.page.read', 'jspider.search.read'],
    snapshot: url => diagnosticSnapshot(root, url, getState()),
    error: 'global_search_read_not_authorized_or_available',
  }, api, root);
}
