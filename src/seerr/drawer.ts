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

const WIDTH_STORAGE_KEY = 'jspider.seerrDrawerWidth';
const DEFAULT_WIDTH = 430;
const MIN_WIDTH = 320;
const MAX_WIDTH = 720;
const OPEN_HANDLE_TOP = 18;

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
  let loaded = false;
  let generation = 0;
  let items: SeerrRequestItem[] = [];
  let total = 0;
  let nextOffset = 0;
  let drawerWidth = DEFAULT_WIDTH;
  try {
    const stored = Number(root.defaultView?.localStorage.getItem(WIDTH_STORAGE_KEY));
    if (Number.isFinite(stored) && stored >= MIN_WIDTH && stored <= MAX_WIDTH) drawerWidth = Math.round(stored);
  } catch { /* The drawer still works when local storage is unavailable. */ }
  let dragStartX: number | null = null;
  let dragStartWidth = drawerWidth;
  let dragged = false;
  let dragShield: HTMLDivElement | null = null;
  const approving = new Set<number>();
  const approvalErrors = new Map<number, string>();

  const currentFilter = () => filter.value as SeerrRequestFilter;
  const showError = (text: string) => { error.textContent = text; error.hidden = false; };
  const clearError = () => { error.textContent = ''; error.hidden = true; };
  const visibleWidth = () => Math.min(drawerWidth, root.defaultView?.innerWidth || drawerWidth);
  const positionDrawer = (open: boolean) => {
    const width = visibleWidth();
    drawer.style.width = `${width}px`;
    handle.style.top = open ? `${OPEN_HANDLE_TOP}px` : '0px';
    handle.style.right = open ? `${width}px` : '0px';
    handle.style.cursor = open ? 'ew-resize' : 'pointer';
  };
  const persistWidth = () => {
    try { root.defaultView?.localStorage.setItem(WIDTH_STORAGE_KEY, String(drawerWidth)); }
    catch { /* Resizing remains available for the current page. */ }
  };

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
      loaded = true;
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
      if (connection?.configured && access) {
        if (loaded) render(); else await load(0, false);
        return;
      }
      connection ??= await ports.connection();
      if (!connection.configured || !connection.baseUrl) {
        showError('Configura URL e API key di Seer nelle impostazioni.'); render(); return;
      }
      access = await ports.hasAccess(connection.baseUrl);
      if (access) { if (loaded) render(); else await load(0, false); }
      else { status.textContent = 'Autorizza il collegamento a Seer.'; render(); }
    } catch (cause) {
      showError(message(cause, 'Configurazione Seer non disponibile.')); render();
    }
  }

  const openDrawer = () => {
    if (!drawer.hidden) return;
    drawer.hidden = false; handle.setAttribute('aria-expanded', 'true'); close.focus();
    positionDrawer(true);
    void prepareAndLoad();
  };
  const closeDrawer = () => { drawer.hidden = true; handle.setAttribute('aria-expanded', 'false'); positionDrawer(false); handle.focus(); };
  const toggleDrawer = () => { if (drawer.hidden) openDrawer(); else closeDrawer(); };
  const changeFilter = () => { items = []; total = 0; nextOffset = 0; loaded = false; approvalErrors.clear(); void load(0, false); };
  const refreshList = () => { items = []; total = 0; nextOffset = 0; loaded = false; approvalErrors.clear(); void load(0, false); };
  const loadMore = () => { void load(nextOffset, true); };
  const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !drawer.hidden) closeDrawer(); };

  const finishDrag = (persist: boolean) => {
    if (dragStartX === null) return;
    dragShield?.removeEventListener('mousemove', dragMove);
    dragShield?.removeEventListener('mouseup', dragEnd);
    dragShield?.remove(); dragShield = null;
    root.defaultView?.removeEventListener('blur', dragBlur);
    dragStartX = null;
    if (persist && dragged) persistWidth();
  };
  const dragMove = (event: MouseEvent) => {
    if (dragStartX === null || drawer.hidden) return;
    if ((event.buttons & 1) === 0) { finishDrag(true); return; }
    const delta = dragStartX - event.clientX;
    if (Math.abs(delta) > 2) dragged = true;
    drawerWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(dragStartWidth + delta)));
    positionDrawer(true);
  };
  const dragEnd = () => {
    const activate = !dragged;
    finishDrag(true);
    if (activate) closeDrawer();
  };
  const dragBlur = () => finishDrag(true);
  const startDrag = (event: MouseEvent) => {
    if (event.button !== 0 || drawer.hidden) return;
    event.preventDefault();
    dragStartX = event.clientX; dragStartWidth = drawerWidth; dragged = false;
    dragShield?.remove(); dragShield = node(root, 'div', 'seerr-drag-shield');
    dragShield.addEventListener('mousemove', dragMove); dragShield.addEventListener('mouseup', dragEnd);
    root.body.append(dragShield); root.defaultView?.addEventListener('blur', dragBlur);
  };

  handle.addEventListener('click', toggleDrawer); handle.addEventListener('mousedown', startDrag); close.addEventListener('click', closeDrawer);
  authorize.addEventListener('click', grantAndLoad);
  filter.addEventListener('change', changeFilter); refresh.addEventListener('click', refreshList);
  more.addEventListener('click', loadMore); root.addEventListener('keydown', escape);
  positionDrawer(false);

  return { dispose() {
    disposed = true; generation++; finishDrag(false);
    handle.removeEventListener('click', toggleDrawer); handle.removeEventListener('mousedown', startDrag); close.removeEventListener('click', closeDrawer);
    authorize.removeEventListener('click', grantAndLoad);
    filter.removeEventListener('change', changeFilter); refresh.removeEventListener('click', refreshList);
    more.removeEventListener('click', loadMore); root.removeEventListener('keydown', escape);
    handle.remove(); drawer.remove();
  } };
}
