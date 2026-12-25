import { createProwlarrDownloads } from './downloads';
import { buildProwlarrQuery } from './query';
import { initializeProwlarrSorting, sortProwlarrResults } from './sorting';
import { ProwlarrClient } from './client';
import type { ProwlarrConnection, ProwlarrQuery, ProwlarrRelease } from './contracts';
import { filterProwlarrResults, renderProwlarrResults } from './results';
import { hasMdAudioTag } from '../search/audio-md';
interface PanelPorts {
  readQuery(): Promise<ProwlarrQuery>;
  hideMdAudio?(): boolean;
  loadConnection(): Promise<ProwlarrConnection>;
  hasAccess(baseUrl: string): Promise<boolean>;
  requestAccess(baseUrl: string): Promise<boolean>;
  search?(connection: ProwlarrConnection, query: ProwlarrQuery, signal: AbortSignal): Promise<ProwlarrRelease[]>;
}
interface SearchContext { token: number; signal: AbortSignal; query: ProwlarrQuery; connection: ProwlarrConnection; client: ProwlarrClient }
export function initializeProwlarrPanel(root: Document, ports: PanelPorts): { refresh(): void; dispose(): void } {
  const element = <T extends HTMLElement>(id: string) => root.getElementById(id) as T;
  const button = element<HTMLButtonElement>('search-prowlarr'), cancel = element<HTMLButtonElement>('cancel-prowlarr');
  const idButton = element<HTMLButtonElement>('search-prowlarr-id');
  const queryInput = element<HTMLInputElement>('prowlarr-search-query'), idType = element<HTMLSelectElement>('prowlarr-id-type'), italian = element<HTMLInputElement>('prowlarr-ita');
  const grant = element<HTMLButtonElement>('prowlarr-authorize');
  const details = element<HTMLDetailsElement>('prowlarr-results'), filter = element<HTMLInputElement>('prowlarr-filter'), clear = element<HTMLButtonElement>('prowlarr-clear-filter');
  const status = element('prowlarr-status'), caption = element('prowlarr-query'), error = element('prowlarr-error'), empty = element('prowlarr-empty');
  const body = element('prowlarr-rows'), table = element('prowlarr-table'), count = element('prowlarr-count');
  let rows: ProwlarrRelease[] = [], loading = false, completed = false, generation = 0, controller: AbortController | undefined;
  let searchTitle = '';
  let pendingAccess: SearchContext | undefined;
  const downloads = createProwlarrDownloads(() => render());
  const sorting = initializeProwlarrSorting(root, () => render());
  function render(): void {
    const releases = ports.hideMdAudio?.() ? rows.filter(row => !hasMdAudioTag(row.title, searchTitle)) : rows;
    const visible = sortProwlarrResults(filterProwlarrResults(releases, filter.value), sorting.order);
    renderProwlarrResults(body, visible, downloads.render);
    count.textContent = visible.length + ' / ' + rows.length;
    filter.disabled = !completed; clear.disabled = !filter.value; button.disabled = loading; idButton.disabled = loading; queryInput.disabled = loading; idType.disabled = loading; italian.disabled = loading; cancel.disabled = !loading;
    grant.hidden = !pendingAccess;
    table.hidden = !rows.length; empty.hidden = !completed || Boolean(visible.length);
    empty.textContent = rows.length ? 'Nessun risultato corrisponde al filtro.' : 'Nessun risultato Prowlarr.';
    if (completed) status.textContent = 'Completata · ' + rows.length + ' risultati' + (visible.length !== rows.length ? ' · ' + visible.length + ' visibili' : '');
  }
  function fail(cause: unknown, token: number): void {
    if (token !== generation) return;
    error.textContent = cause instanceof Error ? cause.message : 'Ricerca Prowlarr non riuscita.';
    error.hidden = false; status.textContent = 'Ricerca non riuscita';
  }
  function finish(token: number): void {
    if (token === generation && !pendingAccess) { loading = false; render(); }
  }
  async function search(context: SearchContext): Promise<void> {
    if (context.token !== generation) return;
    status.textContent = 'Ricerca in corso sugli indexer…';
    const { connection, query, signal, client } = context;
    const found = await (ports.search ? ports.search(connection, query, signal) : client.search(query, signal));
    if (context.token !== generation) return;
    downloads.configure(connection.prowlarrBaseUrl, { send: reference => client.grab(reference), file: path => client.downloadFile(path) });
    searchTitle = query.title; rows = found; completed = true;
  }
  async function run(mode: 'text' | 'imdb' | 'tmdb'): Promise<void> {
    if (loading) return;
    const token = ++generation;
    controller = new AbortController(); const signal = controller.signal;
    loading = true; completed = false; rows = []; downloads.clear(); filter.value = ''; pendingAccess = undefined;
    sorting.reset();
    error.hidden = true; details.open = true; caption.textContent = ''; status.textContent = 'Preparazione ricerca…'; render();
    try {
      const [metadata, connection] = await Promise.all([ports.readQuery(), ports.loadConnection()]);
      if (token !== generation) return;
      const manual = queryInput.value.trim();
      const query: ProwlarrQuery = { ...metadata, mode, ...(mode === 'text' && manual ? { queryText: manual } : {}), ...(italian.checked ? { italianOnly: true } : {}) };
      caption.textContent = buildProwlarrQuery(query).query;
      const context = { token, signal, query, connection, client: new ProwlarrClient(connection.prowlarrBaseUrl, connection.prowlarrApiKey) };
      const allowed = await ports.hasAccess(connection.prowlarrBaseUrl);
      if (token !== generation) return;
      if (!allowed) {
        pendingAccess = context;
        status.textContent = 'Autorizzazione richiesta · premi Autorizza e cerca';
        render(); return;
      }
      await search(context);
    } catch (cause) { fail(cause, token); }
    finally { finish(token); }
  }
  const authorize = () => {
    const context = pendingAccess;
    if (!context) return;
    // Request immediately in this click, after the connection/query have already been loaded.
    let permission: Promise<boolean>;
    try { permission = ports.requestAccess(context.connection.prowlarrBaseUrl); }
    catch (cause) { pendingAccess = undefined; fail(cause, context.token); finish(context.token); return; }
    pendingAccess = undefined; render();
    void (async () => {
      try {
        if (!await permission) throw new Error('Permesso di collegamento a Prowlarr non concesso.');
        await search(context);
      } catch (cause) { fail(cause, context.token); }
      finally { finish(context.token); }
    })();
  };
  const start = () => { void run('text'); };
  const startId = () => { void run(idType.value === 'tmdb' ? 'tmdb' : 'imdb'); };
  const cancelSearch = () => { generation++; controller?.abort(); pendingAccess = undefined; loading = false; status.textContent = 'Ricerca interrotta'; render(); };
  const filterResults = () => render();
  const clearFilter = () => { filter.value = ''; render(); filter.focus(); };
  idButton.addEventListener('click', startId);
  button.addEventListener('click', start); cancel.addEventListener('click', cancelSearch); grant.addEventListener('click', authorize);
  filter.addEventListener('input', filterResults); clear.addEventListener('click', clearFilter); render();
  return { refresh: render, dispose() {
    generation++; controller?.abort(); pendingAccess = undefined; sorting.dispose();
    idButton.removeEventListener('click', startId);
    button.removeEventListener('click', start); cancel.removeEventListener('click', cancelSearch); grant.removeEventListener('click', authorize);
    filter.removeEventListener('input', filterResults); clear.removeEventListener('click', clearFilter);
  } };
}
