import { candidateImdbId, createMediaIdField } from '../ui/media-id-field';
import type { TmdbSearchResult } from '../domain/tmdb';
import { installSearchDiagnostics } from './diagnostics';
import type { RecommendationProfile } from '../domain/models';
import { renderSearchResults } from './results';
import { normalizePresentation } from './presentation';
import presentationConfig from './presentation.config.json';
import config from './config.json';
import type { GlobalOffer, GlobalQuery, GlobalSearchState } from './contracts';
import { rankGlobalOffers, reconcileGlobalSelection, setOfferSelected, type GlobalSelectionState } from './selection';

interface RuntimeResponse<T> { ok: boolean; data?: T; error?: { message?: string } }

async function background<T>(action: string, data: Record<string, unknown>): Promise<T> {
  const response = await chrome.runtime.sendMessage({ target: 'background', action, ...data }) as RuntimeResponse<T>;
  if (!response?.ok || response.data === undefined) throw new Error(response?.error?.message || 'Il servizio di ricerca non ha risposto.');
  return response.data;
}

const element = <T extends HTMLElement>(id: string) => {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Elemento mancante: ${id}`);
  return result as T;
};
const form = element<HTMLFormElement>('search-form');
const title = element<HTMLInputElement>('title');
const year = element<HTMLInputElement>('year');
const mediaKind = element<HTMLSelectElement>('media-kind');
const season = element<HTMLInputElement>('season');
const profile = element<HTMLSelectElement>('profile');
const limit = element<HTMLInputElement>('limit');
const identifier = element<HTMLInputElement>('media-id');
const mediaId = createMediaIdField({ form, title, year, kind: mediaKind, identifier });
let sourceImdbId = '';
const start = element<HTMLButtonElement>('start-search');
const cancel = element<HTMLButtonElement>('cancel-search');
const reset = element<HTMLButtonElement>('reset-selection');
const importButton = element<HTMLButtonElement>('import-selected');
const error = element<HTMLParagraphElement>('page-error');
const sites = element<HTMLDivElement>('sites');
const status = element<HTMLParagraphElement>('search-status');
const viewControl = element<HTMLSelectElement>('result-view');
const columnControl = element<HTMLSelectElement>('result-columns');
let presentation = normalizePresentation(null);
try { presentation = normalizePresentation(JSON.parse(localStorage.getItem(presentationConfig.storageKey) ?? 'null')); } catch { /* Use the default layout. */ }
viewControl.value = presentation.view;
columnControl.value = String(presentation.columns);
const provisionalNotice = element<HTMLParagraphElement>('provisional-notice');
let state: GlobalSearchState | null = null;
let selection: GlobalSelectionState | null = null;
let generation = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let starting = false;
let importing = false;
let interrupted = false;
let unlocking: string | null = null;
let unlockErrors: Record<string, string> = {};
let renderedSites = '';

function showError(message: string): void {
  error.textContent = message;
  error.hidden = !message;
}

function queryFromForm(): GlobalQuery {
  return {
    title: title.value.trim(), year: year.value.trim(), mediaKind: mediaKind.value === 'tv' ? 'tv' : 'movie',
    profile: profile.value as RecommendationProfile, limitMbps: Number(limit.value) || 0,
    ...(season.value !== '' ? { season: Number(season.value) } : {}),
    ...(sourceImdbId ? { imdbId: sourceImdbId } : {}),
  };
}

function allOffers(): GlobalOffer[] { return state?.sites.flatMap(site => site.offers) ?? []; }

function render(): void {
  const offers = allOffers();
  const ranking = state ? rankGlobalOffers(offers, state.query) : null;
  if (ranking) selection = reconcileGlobalSelection(selection, offers, ranking);
  const selected = new Set(selection?.selectedIds ?? []);
  start.disabled = starting || importing || Boolean(unlocking);
  cancel.disabled = !state || state.done || interrupted || importing || Boolean(unlocking);
  reset.disabled = !ranking || !selection?.manuallyAdjusted || importing;
  importButton.disabled = !selected.size || importing || starting || Boolean(unlocking);
  importButton.textContent = importing ? 'Importazione in corso…' : 'Importa nella raccolta';
  element('selection-count').textContent = `${selected.size} ${selected.size === 1 ? 'versione selezionata' : 'versioni selezionate'}`;
  element('selection-mode').textContent = selection?.manuallyAdjusted
    ? 'Scelta manuale conservata anche quando arrivano nuovi risultati.'
    : 'Le proposte globali vengono aggiornate con i risultati disponibili.';
  provisionalNotice.hidden = !offers.some(offer => offer.host === 'locked' || offer.identityUncertain);
  const notes = element('ranking-notes');
  notes.textContent = offers.length && offers.every(offer => offer.metadataLocked)
    ? 'Carica le versioni dagli articoli per ottenere le proposte automatiche.'
    : ranking?.global.notes.length ? 'Proposte automatiche: ' + ranking.global.notes.join(' ') : '';
  notes.hidden = !notes.textContent;
  if (state) {
    const finished = state.sites.filter(site => !['queued', 'searching', 'analyzing'].includes(site.status)).length;
    const failures = state.sites.filter(site => ['error', 'authentication-required'].includes(site.status)).length;
    const waiting = offers.filter(offer => offer.metadataLocked).length;
    const progress = `${finished}/${state.sites.length} siti · ${offers.length - waiting} versioni${waiting ? ` · ${waiting} ${waiting === 1 ? 'articolo da leggere' : 'articoli da leggere'}` : ''}${failures ? ` · ${failures} siti da verificare` : ''}`;
    status.textContent = `${interrupted ? 'Ricerca interrotta' : state.done ? 'Ricerca terminata' : 'Ricerca in corso'}: ${state.query.title} · ${progress}`;
    element('results-title').textContent = `Risultati per ${state.query.title}`;
  }
  const visibleSites = state?.sites.filter(site => !(site.offers.length === 0 && ['empty', 'complete'].includes(site.status) && !site.truncated && !site.message)) ?? [];
  element('empty-results').hidden = !state?.done || interrupted || visibleSites.length > 0;
  const signature = JSON.stringify([visibleSites, selection, ranking, presentation, importing, unlocking, unlockErrors]);
  if (signature === renderedSites) return;
  renderedSites = signature;
  if (ranking) renderSearchResults(document, sites, {
    sites: state?.sites ?? [], ranking, selected, presentation, importing, unlocking, unlockErrors, onUnlock: unlockArticle,
    onToggle(id, checked) { selection = setOfferSelected(selection ?? { selectedIds: [], manuallyAdjusted: false }, allOffers(), id, checked); render(); },
  });
  else sites.replaceChildren();
}

async function unlockArticle(offerId: string): Promise<void> {
  if (!state || unlocking || importing || starting) return;
  const id = state.id;
  const token = ++generation;
  clearTimeout(timer);
  unlocking = offerId;
  delete unlockErrors[offerId];
  render();
  try {
    const result = await background<GlobalSearchState>('search.unlock', { id, offerId });
    if (token !== generation || state?.id !== id) return;
    state = result;
    selection = null;
  } catch (cause) {
    if (token !== generation) return;
    unlockErrors[offerId] = cause instanceof Error ? cause.message : String(cause);
  } finally {
    if (token === generation) {
      unlocking = null;
      render();
      schedulePoll(token);
    }
  }
}

function schedulePoll(token: number): void {
  clearTimeout(timer);
  if (!state || state.done || interrupted || token !== generation) return;
  const id = state.id;
  timer = setTimeout(async () => {
    try {
      const result = await background<GlobalSearchState>('search.get', { id });
      if (token !== generation || state?.id !== id) return;
      state = result;
      showError('');
      render();
    } catch (cause) {
      if (token !== generation) return;
      showError(`${cause instanceof Error ? cause.message : String(cause)} Nuovo tentativo automatico in corso.`);
    }
    schedulePoll(token);
  }, config.pollIntervalMs);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  mediaId.sync();
  const explicit = Boolean(identifier.value.trim());
  if (importing || unlocking || (!explicit && (!form.reportValidity() || !title.value.trim()))) return;
  const oldId = state && !state.done ? state.id : null;
  const token = ++generation;
  const lookupSignature = JSON.stringify([identifier.value, title.value, year.value, mediaKind.value]);
  clearTimeout(timer);
  state = null;
  selection = null;
  unlockErrors = {};
  interrupted = false;
  starting = true;
  showError('');
  render();
  status.textContent = explicit ? 'Risoluzione ID IMDb / TMDB…' : `Avvio ricerca: ${title.value.trim()}…`;
  if (oldId) void background('search.cancel', { id: oldId }).catch(() => undefined);
  try {
    let imdbId = '';
    if (explicit) {
      const input = mediaId.read('title');
      const resolved = await background<TmdbSearchResult>('tmdb.search', { input });
      if (token !== generation) return;
      if (lookupSignature !== JSON.stringify([identifier.value, title.value, year.value, mediaKind.value])) {
        throw new Error('Dati modificati durante la ricerca dell’ID: avvia di nuovo la ricerca.');
      }
      if (resolved.candidates.length !== 1) throw new Error('L’ID non identifica un solo film o serie.');
      const candidate = resolved.candidates[0]!;
      sourceImdbId = '';
      mediaId.apply(candidate);
      imdbId = candidateImdbId(candidate);
    }
    if (!form.reportValidity() || !title.value.trim()) {
      starting = false;
      status.textContent = 'Verifica i campi della ricerca.';
      render();
      return;
    }
    const query = { ...queryFromForm(), ...(imdbId ? { imdbId } : {}) };
    status.textContent = `Avvio ricerca: ${query.title}…`;
    const result = await background<GlobalSearchState>('search.start', { query });
    if (token !== generation) {
      void background('search.cancel', { id: result.id }).catch(() => undefined);
      return;
    }
    state = result;
    starting = false;
    render();
    schedulePoll(token);
  } catch (cause) {
    if (token !== generation) return;
    starting = false;
    showError(cause instanceof Error ? cause.message : String(cause));
    status.textContent = 'Impossibile avviare la ricerca.';
    render();
  }
});

cancel.addEventListener('click', async () => {
  if (!state || unlocking) return;
  const id = state.id;
  const token = ++generation;
  clearTimeout(timer);
  interrupted = true;
  render();
  try {
    const result = await background<GlobalSearchState>('search.cancel', { id });
    if (token !== generation) return;
    if (result?.id === id) state = result;
    showError('');
    render();
  } catch (cause) {
    if (token === generation) showError(`Interruzione non confermata: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
});

for (const control of [viewControl, columnControl]) control.addEventListener('change', () => {
  presentation = normalizePresentation({ view: viewControl.value, columns: Number(columnControl.value) });
  try { localStorage.setItem(presentationConfig.storageKey, JSON.stringify(presentation)); } catch { /* Layout remains usable when browser persistence is unavailable. */ }
  render();
});
reset.addEventListener('click', () => { selection = null; render(); });
importButton.addEventListener('click', async () => {
  if (!state || !selection?.selectedIds.length || importing || unlocking) return;
  const id = state.id;
  const offerIds = [...selection.selectedIds];
  const token = ++generation;
  clearTimeout(timer);
  importing = true;
  showError('');
  render();
  try {
    const result = await background<{ url: string }>('search.import', { id, offerIds });
    const destination = new URL(result.url, location.href);
    const allowed = new URL(chrome.runtime.getURL('sidebar.html'));
    if (destination.protocol !== allowed.protocol || destination.host !== allowed.host || destination.pathname !== allowed.pathname || !destination.searchParams.get('collection')) throw new Error('Destinazione della raccolta non valida.');
    location.href = destination.href;
  } catch (cause) {
    showError(cause instanceof Error ? cause.message : String(cause));
    importing = false;
    schedulePoll(token);
    render();
  }
});

const params = new URLSearchParams(location.search);
title.value = params.get('title') ?? '';
year.value = params.get('year') ?? '';
mediaKind.value = params.get('mediaKind') === 'tv' ? 'tv' : 'movie';
const initialSeason = params.get('season');
if (initialSeason !== null && /^\d+$/.test(initialSeason)) season.value = initialSeason;
const initialProfile = params.get('profile');
if (initialProfile && ['4k1080', '1080dual', 'manual'].includes(initialProfile)) profile.value = initialProfile;
const initialLimit = Number(params.get('limitMbps'));
if (Number.isFinite(initialLimit) && initialLimit >= 0) limit.value = String(initialLimit);
identifier.value = params.get('identifier') ?? params.get('imdbId') ?? '';
sourceImdbId = /^tt\d{5,12}$/.test(params.get('sourceImdbId') ?? '') ? params.get('sourceImdbId')! : '';
const seededImdb = params.has('identifier') ? '' : identifier.value;
for (const field of [title, year, mediaKind]) field.addEventListener('input', () => {
  sourceImdbId = '';
  if (seededImdb && identifier.value === seededImdb) { identifier.value = ''; mediaId.sync(); }
});
mediaId.sync();
window.addEventListener('pagehide', () => { generation++; clearTimeout(timer); });
installSearchDiagnostics(() => state);
render();
if (title.value.trim() || identifier.value.trim()) form.requestSubmit();
