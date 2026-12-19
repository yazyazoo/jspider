import type {
  SeerrConnection,
  SeerrRequestFilter,
  SeerrRequestItem,
  SeerrRequestPage,
} from './contracts';
import { SEERR_REQUEST_FILTERS } from './contracts';

export interface SeerrDrawerPorts {
  connection(): Promise<SeerrConnection>;
  hasAccess(baseUrl: string): Promise<boolean>;
  requestAccess(baseUrl: string): Promise<boolean>;
  list(filter: SeerrRequestFilter, skip: number): Promise<SeerrRequestPage>;
  approve(requestId: number): Promise<void>;
  openItem(url: string): void;
  openSearch(item: SeerrRequestItem): void;
}

const FILTER_LABELS: Record<SeerrRequestFilter, string> = {
  all: 'Tutte',
  approved: 'Approvate',
  available: 'Disponibili',
  pending: 'Da approvare',
  processing: 'In elaborazione',
  unavailable: 'Non disponibili',
  failed: 'Fallite',
  deleted: 'Eliminate',
};

function node<K extends keyof HTMLElementTagNameMap>(
  document: Document,
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  return element;
}

function message(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

export function initializeSeerrDrawer(root: Document, ports: SeerrDrawerPorts): { dispose(): void } {
  const handle = node(root, 'button', 'seerr-handle');
  handle.type = 'button';
  handle.textContent = 'Seer';
  handle.setAttribute('aria-expanded', 'false');
  handle.setAttribute('aria-controls', 'seerr-drawer');

  const drawer = node(root, 'aside', 'seerr-drawer');
  drawer.id = 'seerr-drawer';
  drawer.hidden = true;
  drawer.setAttribute('aria-label', 'Richieste Seer');

  const header = node(root, 'header', 'seerr-header');
  const title = node(root, 'h2'); title.textContent = 'Richieste Seer';
  const close = node(root, 'button', 'seerr-close');
  close.type = 'button'; close.textContent = '×'; close.title = 'Chiudi'; close.setAttribute('aria-label', 'Chiudi Seer');
  header.append(title, close);

  const controls = node(root, 'div', 'seerr-controls');
  const filterLabel = node(root, 'label'); filterLabel.textContent = 'Stato richiesta';
  const filter = node(root, 'select', 'seerr-filter');
  filter.setAttribute('aria-label', 'Stato richiesta');
  for (const value of SEERR_REQUEST_FILTERS) {
    const option = node(root, 'option'); option.value = value; option.textContent = FILTER_LABELS[value];
    filter.append(option);
  }
  filter.value = 'pending';
  filterLabel.append(filter);
  const refresh = node(root, 'button', 'seerr-refresh');
  refresh.type = 'button'; refresh.textContent = 'Aggiorna';
  const authorize = node(root, 'button', 'seerr-authorize');
  authorize.type = 'button'; authorize.textContent = 'Autorizza Seer'; authorize.hidden = true;
  controls.append(filterLabel, refresh, authorize);

  const status = node(root, 'p', 'seerr-status'); status.textContent = 'Preparazione…';
  const error = node(root, 'p', 'seerr-error'); error.hidden = true;
  const cards = node(root, 'div', 'seerr-cards');
  const more = node(root, 'button', 'seerr-more');
  more.type = 'button'; more.textContent = 'Carica altre'; more.hidden = true;
  drawer.append(header, controls, status, error, cards, more);
  root.body.append(handle, drawer);

  let connection: SeerrConnection | undefined;
  let access = false;
  let disposed = false;
  let loading = false;
  let generation = 0;
  let items: SeerrRequestItem[] = [];
  let total = 0;
  let nextOffset = 0;
  const approving = new Set<number>();
  const approvalErrors = new Map<number, string>();

  const currentFilter = () => filter.value as SeerrRequestFilter;
  const showError = (text: string) => { error.textContent = text; error.hidden = false; };
  const clearError = () => { error.textContent = ''; error.hidden = true; };

  function render(): void {
    cards.replaceChildren();
    for (const item of items) {
      const card = node(root, 'article', 'seerr-card');
      card.dataset.seerrRequestId = String(item.requestId);
      const itemLink = node(root, 'a', 'seerr-poster');
      itemLink.href = item.itemUrl; itemLink.target = '_blank'; itemLink.rel = 'noopener noreferrer';
      itemLink.setAttribute('aria-label', `Apri ${item.title} in Seer`);
      if (item.posterUrl) {
        const poster = node(root, 'img'); poster.src = item.posterUrl; poster.alt = '';
        itemLink.append(poster);
      }
      const content = node(root, 'div', 'seerr-card-content');
      const heading = node(root, 'a', 'seerr-title');
      heading.href = item.itemUrl; heading.target = '_blank'; heading.rel = 'noopener noreferrer';
      heading.textContent = item.year ? `${item.title} (${item.year})` : item.title;
      const state = node(root, 'p', 'seerr-state'); state.textContent = item.status;
      const actions = node(root, 'div', 'seerr-actions');
      if (item.canApprove) {
        const approve = node(root, 'button', 'seerr-approve'); approve.type = 'button';
        approve.textContent = approving.has(item.requestId) ? 'Approvazione…' : 'Approva richiesta';
        approve.disabled = approving.has(item.requestId);
        approve.addEventListener('click', () => { void approveRequest(item); });
        actions.append(approve);
      }
      const search = node(root, 'button', 'seerr-search'); search.type = 'button';
      search.textContent = 'Carica nella ricerca';
      search.addEventListener('click', () => ports.openSearch(item));
      actions.append(search);
      const cardError = node(root, 'p', 'seerr-card-error');
      const failure = approvalErrors.get(item.requestId);
      cardError.hidden = !failure; cardError.textContent = failure ?? '';
      const open = (event: Event) => { event.preventDefault(); ports.openItem(item.itemUrl); };
      itemLink.addEventListener('click', open); heading.addEventListener('click', open);
      content.append(heading, state, actions, cardError);
      card.append(itemLink, content); cards.append(card);
    }
    status.textContent = loading
      ? 'Caricamento richieste…'
      : items.length ? `${items.length} di ${total} richieste` : 'Nessuna richiesta per questo filtro.';
    filter.disabled = loading; refresh.disabled = loading;
    authorize.hidden = access || !connection?.configured;
    authorize.disabled = loading;
    more.hidden = loading || !items.length || items.length >= total;
    more.disabled = loading;
  }

  async function load(skip: number, append: boolean): Promise<void> {
    if (loading || !access) return;
    const token = ++generation; loading = true; clearError(); render();
    try {
      const page = await ports.list(currentFilter(), skip);
      if (disposed || token !== generation) return;
      const merged = append ? [...items, ...page.items] : page.items;
      items = [...new Map(merged.map(item => [item.requestId, item])).values()];
      total = page.total;
      nextOffset = page.offset + page.limit;
    } catch (cause) {
      if (token === generation) showError(message(cause, 'Lettura richieste Seer non riuscita.'));
    } finally {
      if (token === generation) { loading = false; render(); }
    }
  }

  async function approveRequest(item: SeerrRequestItem): Promise<void> {
    if (approving.has(item.requestId)) return;
    approving.add(item.requestId); approvalErrors.delete(item.requestId); render();
    try {
      await ports.approve(item.requestId);
      if (!disposed) await load(0, false);
    } catch (cause) {
      approvalErrors.set(item.requestId, message(cause, 'Approvazione non riuscita.'));
    } finally {
      approving.delete(item.requestId);
      if (!disposed) render();
    }
  }

  function grantAndLoad(): void {
    if (!connection?.configured || !connection.baseUrl) {
      showError('Configura URL e API key di Seer nelle impostazioni.'); return;
    }
    if (access) { void load(0, false); return; }
    clearError(); status.textContent = 'Autorizzazione Seer…';
    let permission: Promise<boolean>;
    try { permission = ports.requestAccess(connection.baseUrl); }
    catch (cause) { showError(message(cause, 'Permesso Seer non concesso.')); return; }
    void permission.then(granted => {
      if (disposed) return;
      if (!granted) { showError('Permesso di collegamento a Seer non concesso. Riprova dalla maniglia Seer.'); return; }
      access = true; void load(0, false);
    }).catch(cause => showError(message(cause, 'Permesso Seer non concesso.')));
  }

  async function prepareAndLoad(): Promise<void> {
    clearError(); status.textContent = 'Preparazione Seer…';
    try {
      connection ??= await ports.connection();
      if (!connection.configured || !connection.baseUrl) {
        showError('Configura URL e API key di Seer nelle impostazioni.'); render(); return;
      }
      access = await ports.hasAccess(connection.baseUrl);
      if (access) await load(0, false);
      else { status.textContent = 'Autorizza il collegamento a Seer.'; render(); }
    } catch (cause) {
      showError(message(cause, 'Configurazione Seer non disponibile.')); render();
    }
  }

  const openDrawer = () => {
    if (!drawer.hidden) {
      if (!access) grantAndLoad();
      return;
    }
    drawer.hidden = false; handle.setAttribute('aria-expanded', 'true'); close.focus();
    void prepareAndLoad();
  };
  const closeDrawer = () => { drawer.hidden = true; handle.setAttribute('aria-expanded', 'false'); handle.focus(); };
  const changeFilter = () => { items = []; total = 0; nextOffset = 0; approvalErrors.clear(); void load(0, false); };
  const refreshList = () => { items = []; total = 0; nextOffset = 0; approvalErrors.clear(); void load(0, false); };
  const loadMore = () => { void load(nextOffset, true); };
  const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !drawer.hidden) closeDrawer(); };

  handle.addEventListener('click', openDrawer); close.addEventListener('click', closeDrawer);
  authorize.addEventListener('click', grantAndLoad);
  filter.addEventListener('change', changeFilter); refresh.addEventListener('click', refreshList);
  more.addEventListener('click', loadMore); root.addEventListener('keydown', escape);

  return { dispose() {
    disposed = true; generation++;
    handle.removeEventListener('click', openDrawer); close.removeEventListener('click', closeDrawer);
    authorize.removeEventListener('click', grantAndLoad);
    filter.removeEventListener('change', changeFilter); refresh.removeEventListener('click', refreshList);
    more.removeEventListener('click', loadMore); root.removeEventListener('keydown', escape);
    handle.remove(); drawer.remove();
  } };
}

