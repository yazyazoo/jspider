import {readSeasonExclusions,type SeasonKey} from '../domain/season-filter';
import {unlockKey,needsComparisonRead} from './comparison/targets';
import {analyzeComparison} from './comparison/model';
import {ComparisonQueue} from './comparison/queue';
import {renderComparisonPanel} from './comparison/presentation';
import {isOfferSelectable} from './selection';
import {SeasonFilter} from '../ui/season-filter';
import {normalizeDisplay,filterDisplayOffers,type ResolutionFilter} from './display';
import displayConfig from './display.config.json';
import {resultRenderers} from './views/registry';
import {tableSortFields,type TableSortField} from './views/table-sort';
import { readSearchQuery } from './query-form';
import { initializeAmulePanel } from '../amule/panel';
import { hasAmuleAccess, requestAmuleAccess } from '../amule/permissions';
import type { AmuleConnection } from '../amule/contracts';
import { initializeProwlarrPanel } from '../prowlarr/panel';
import { hasProwlarrAccess, requestProwlarrAccess } from '../prowlarr/permissions';
import type { ProwlarrConnection } from '../prowlarr/contracts';
import { initializeTitleValidation } from './title-validation';
import type { TmdbSearchResult } from '../domain/tmdb';
import type { TmdbCandidate } from '../domain/tmdb';
import { loadCandidateEnrichments } from '../sidebar/controller';
import { EmbyPanelController, type EmbySeasonFilesResult } from '../sidebar/emby-status';
import type { EmbyLookupInput, EmbyPresenceResult } from '../domain/emby';
import type { SettingsSummary } from '../background/settings';
import { initializeFollowWebUi } from '../ui/follow-webui';
import { installSearchDiagnostics } from './diagnostics';
import { renderSearchResults } from './results';
import { normalizePresentation } from './presentation';
import presentationConfig from './presentation.config.json';
import config from './config.json';
import type { GlobalOffer, GlobalSearchState } from './contracts';
import { rankGlobalOffers, reconcileGlobalSelection, setOfferSelected, type GlobalSelectionState } from './selection';
import { initializeSeerrDrawer } from '../seerr/drawer';
import { hasSeerrAccess, requestSeerrAccess } from '../seerr/permissions';
import { buildSeerrSearchUrl } from '../seerr/search-link';
import type { SeerrConnection, SeerrRequestFilter, SeerrRequestItem, SeerrRequestPage } from '../seerr/contracts';
import { CollectorUnlockController } from '../sidebar/collector-unlock';
import { normalizeArchiveUrl } from '../domain/archive-links';
import { hasMdAudioTag } from './audio-md';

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
const title = element<HTMLInputElement>('title');
const year = element<HTMLInputElement>('year');
const mediaKind = element<HTMLSelectElement>('media-kind');
const season = element<HTMLInputElement>('season');
const profile = element<HTMLSelectElement>('profile');
const limit = element<HTMLInputElement>('limit');
const identifier = element<HTMLInputElement>('media-id');
const sitesSearchQuery = element<HTMLInputElement>('sites-search-query');
const prowlarrSearchQuery = element<HTMLInputElement>('prowlarr-search-query');
const amuleSearchQuery = element<HTMLInputElement>('amule-search-query');
const hideMdAudio = element<HTMLInputElement>('hide-md-audio');
let sourceImdbId = '';
const start = element<HTMLButtonElement>('start-search');
const cancel = element<HTMLButtonElement>('cancel-search');
const reset = element<HTMLButtonElement>('reset-selection');
const importButton = element<HTMLButtonElement>('import-selected');
const error = element<HTMLParagraphElement>('page-error');
const sites = element<HTMLDivElement>('sites');
const status = element<HTMLElement>('search-status');
const sitesSpoiler = element<HTMLDetailsElement>('sites-results');
const sitesCaption = element<HTMLElement>('sites-query');
const viewControl = element<HTMLSelectElement>('result-view');
const columnControl = element<HTMLSelectElement>('result-columns');
let presentation = normalizePresentation(null);
try { presentation = normalizePresentation(JSON.parse(localStorage.getItem(presentationConfig.storageKey) ?? 'null')); } catch { /* Use the default layout. */ }
viewControl.value = presentation.view;
columnControl.value = String(presentation.columns);
const rendererControl=element<HTMLSelectElement>('result-renderer');
rendererControl.replaceChildren(...Object.entries(resultRenderers).map(([id,renderer])=>{const option=document.createElement('option');option.value=id;option.textContent=renderer.label;return option;}));
const resolutionControls=[...document.querySelectorAll<HTMLInputElement>('[data-resolution]')];
const tableSort=element<HTMLSelectElement>('table-sort-field');
for(const [id,label] of Object.entries(tableSortFields)){const option=document.createElement('option');option.value=id;option.textContent=label;tableSort.append(option);}
let display=normalizeDisplay(null);
try {display=normalizeDisplay(JSON.parse(localStorage.getItem(displayConfig.storageKey)??'null'));}catch{}
function saveDisplay():void {try{localStorage.setItem(displayConfig.storageKey,JSON.stringify(display));}catch{}render();}
function changeSort(field:TableSortField):void {display={...display,sort:{field,direction:display.sort.field===field&&display.sort.direction==='ascending'?'descending':'ascending'}};saveDisplay();}
rendererControl.addEventListener('change',()=>{display={...display,renderer:rendererControl.value as typeof display.renderer};saveDisplay();});
for(const control of resolutionControls)control.addEventListener('change',()=>{display={...display,resolutions:resolutionControls.filter(item=>item.checked).map(item=>item.dataset.resolution as ResolutionFilter)};saveDisplay();});
tableSort.addEventListener('change',()=>changeSort(tableSort.value as TableSortField));
element('table-sort-direction').addEventListener('click',()=>changeSort(display.sort.field));
const provisionalNotice = element<HTMLParagraphElement>('provisional-notice');
let state: GlobalSearchState | null = null;
let initialSeasonExclusions:SeasonKey[]=[];
let selection: GlobalSelectionState | null = null;
let generation = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let starting = false;
let importing = false;
let interrupted = false;
let unlocking: string | null = null;
let unlockErrors: Record<string, string> = {};
let renderedSites = '';
const collectorUnlock = new CollectorUnlockController({
  request: (action, data) => background(action, data),
  redraw() { renderedSites = ''; render(); },
  isActive(identity, offerId) {
    return state?.id === identity && allOffers().some(offer => offer.id === offerId
      && Boolean(offer.variant.collectors?.length));
  },
  hasUsableDirectLinks: variant => (variant.links ?? []).some(link => normalizeArchiveUrl(link) !== null),
  async resolved(identity, offerId, url, links, path) {
    const result = await background<GlobalSearchState>('search.collector.resolve', { id: identity, offerId, url, links, path });
    if (state?.id === identity) state = result;
  },
});
const seasonFilter=new SeasonFilter(element('season-filter'),()=>render());
const comparisonRoot=element('reference-comparison');
const comparisonQueue=new ComparisonQueue({
  run:(id,offerId)=>background<GlobalSearchState|null>('comparison.unlock',{id,offerId}),
  onState(result){state=result;render();},
  onBusy(offerId){
    if(offerId){generation++;clearTimeout(timer);}
    unlocking=offerId;render();if(!offerId)schedulePoll(generation);
  },
  onError(offerId,message){unlockErrors[offerId]=message;},
});
function comparisonState():GlobalSearchState|null{
  if(!state?.comparison)return null;
  return {...state,comparison:{...state.comparison,reference:state.comparison.reference.filter(offerInScope)},sites:scopedSites()};
}
comparisonRoot.querySelector('[data-comparison-use]')!.addEventListener('click',()=>{
  const scoped=comparisonState();if(!scoped||unlocking||importing)return;
  selection={selectedIds:analyzeComparison(scoped).suggestedIds,manuallyAdjusted:true};render();
});
comparisonRoot.querySelector('[data-comparison-originals]')!.addEventListener('click',()=>{
  const scoped=comparisonState();if(!scoped||unlocking||importing)return;
  selection={selectedIds:scoped.comparison!.reference.filter(isOfferSelectable).map(ref=>ref.id),manuallyAdjusted:true};render();
});
comparisonRoot.querySelector('[data-comparison-stop]')!.addEventListener('click',()=>{
  if(!state?.comparison)return;const id=state.id;
  comparisonQueue.stop();state.comparison.stopped=true;render();
  void background<GlobalSearchState>('comparison.stop',{id}).then(result=>{if(state?.id===id&&!unlocking){state=result;render();}}).catch(cause=>showError('Letture fermate in questa pagina. '+String(cause.message??cause)));
});

function showError(message: string): void {
  error.textContent = message;
  error.hidden = !message;
}

let globalSettings:Promise<SettingsSummary>|null=null;
const loadGlobalSettings=()=>globalSettings??=background<SettingsSummary>('settings.get',{});

const webUiError = element('webui-error');
function reportWebUiError(message: string): void {
  webUiError.textContent = message;
  webUiError.hidden = !message;
}

element('open-taskflow-webui').addEventListener('click', async () => {
  reportWebUiError('');
  try {
    const settings = await background<SettingsSummary>('settings.get', {});
    if (!settings.taskflowBaseUrl) throw new Error('Configura l’URL TaskFlow nelle Impostazioni di JSpider.');
    await chrome.tabs.create({ url: settings.taskflowBaseUrl });
  } catch (reason) {
    reportWebUiError(reason instanceof Error ? reason.message : 'Impossibile aprire la WebUI TaskFlow.');
  }
});

initializeFollowWebUi({
  home: element('search-home'),
  panel: element('follow-full-panel'),
  button: element<HTMLButtonElement>('open-follow-webui'),
  frame: element<HTMLIFrameElement>('follow-webui-frame'),
}, async () => (await background<SettingsSummary>('settings.get', {})).followBaseUrl, reportWebUiError);

const embyPanel=new EmbyPanelController(
  element('global-emby-status'),
  (seriesId,seasonId)=>background<EmbySeasonFilesResult>('emby.season',{seriesId,seasonId}),
);
embyPanel.setStatus({state:'idle'});
let embyRevision=0;
async function checkGlobalEmby(candidate:TmdbCandidate,fallback:boolean):Promise<void>{
  const revision=++embyRevision;
  embyPanel.setStatus({state:'checking'});
  try{
    const settings=await loadGlobalSettings();
    if(revision!==embyRevision)return;
    if(!settings.embyConfigured||!settings.embyBaseUrl){embyPanel.setStatus({state:'unavailable',message:'Emby non configurato in config.local.json.'});return;}
    const url=new URL(settings.embyBaseUrl),originPattern=`${url.protocol}//${url.hostname}/*`;
    if(!await chrome.permissions.request({origins:[originPattern]}))throw new Error('Permesso di collegamento a Emby non concesso.');
    const input:EmbyLookupInput=fallback
      ?{mode:'title',title:candidate.title,...(candidate.year?{year:Number(candidate.year)}:{}),mediaKind:candidate.mediaKind}
      :{mode:'tmdb',tmdbId:candidate.id,mediaKind:candidate.mediaKind};
    const result=await background<EmbyPresenceResult>('emby.check',{input});
    if(revision===embyRevision)embyPanel.setStatus(result);
  }catch(reason){
    if(revision===embyRevision)embyPanel.setStatus({state:'unavailable',message:reason instanceof Error?reason.message:'Controllo Emby non riuscito.'});
  }
}

const titleValidation = initializeTitleValidation(document, {
 lookup: input => background<TmdbSearchResult>('tmdb.search', {input}),
 enrich: async candidates => {
  const settings=await loadGlobalSettings();
  return loadCandidateEnrichments(candidates,settings.mdblistConfigured,
    input=>background('mdblist.lookup',{input}),input=>background('justwatch.lookup',{input}),
    settings.omdbConfigured,imdbId=>background('omdb.awards',{imdbId}));
 },
 sourceImdbId: () => sourceImdbId,
 accepted:(candidate,fallback)=>{void checkGlobalEmby(candidate,fallback);},
 invalidated:()=>{embyRevision++;embyPanel.setStatus({state:'idle'});},
 changed: () => render(),
});
const readQuery = async () => readSearchQuery(document, titleValidation.identity());
const prowlarrPanel = initializeProwlarrPanel(document, {
  readQuery,
  hideMdAudio: () => hideMdAudio.checked,
  loadConnection: () => background<ProwlarrConnection>('settings.get', {}),
  hasAccess: hasProwlarrAccess,
  requestAccess: requestProwlarrAccess,
});

const amulePanel = initializeAmulePanel(document, {
  readQuery,
  hideMdAudio: () => hideMdAudio.checked,
  loadConnection: () => background<AmuleConnection>('settings.get', {}),
  hasAccess: hasAmuleAccess,
  requestAccess: requestAmuleAccess,
});
hideMdAudio.addEventListener('change', () => {
  render();
  prowlarrPanel.refresh();
  amulePanel.refreshAudioFilter();
});

const seerrDrawer = initializeSeerrDrawer(document, {
  connection: () => background<SeerrConnection>('seerr.connection', {}),
  hasAccess: hasSeerrAccess,
  requestAccess: requestSeerrAccess,
  list: (filter: SeerrRequestFilter, skip: number) => background<SeerrRequestPage>('seerr.requests', { filter, skip }),
  approve: async (requestId: number) => { await background<{ approved: true }>('seerr.approve', { requestId }); },
  openItem: (url: string) => { window.open(url, '_blank', 'noopener,noreferrer'); },
  openSearch: (item: SeerrRequestItem) => { location.href = buildSeerrSearchUrl(location.href, item); },
});

let engineIdentityKey = '';
function prefillEngineQueries(): void {
  const identity = titleValidation.identity();
  if (!identity) { engineIdentityKey = ''; return; }
  const key = JSON.stringify([identity.title, identity.year, identity.mediaKind, identity.tmdbId, identity.imdbId]);
  if (key === engineIdentityKey) return;
  const value = [identity.title, identity.year].filter(Boolean).join(' ');
  sitesSearchQuery.value = value;
  prowlarrSearchQuery.value = value;
  amuleSearchQuery.value = value;
  engineIdentityKey = key;
}

function allOffers(): GlobalOffer[] { return state?.sites.flatMap(site => site.offers) ?? []; }
function offerInScope(offer: GlobalOffer): boolean {
  if (!seasonFilter.allows(offer.variant)) return false;
  const query = state?.query;
  if (!hideMdAudio.checked || !query) return true;
  return ![offer.variant.packageName, offer.snapshot.title].some(label => hasMdAudioTag(label, query.title));
}
function scopedOffers(): GlobalOffer[] { return allOffers().filter(offerInScope); }
function scopedSites() { return state?.sites.map(site => ({ ...site, offers: site.offers.filter(offerInScope) })) ?? []; }

function render(): void {
  prefillEngineQueries();
  rendererControl.value=display.renderer;const renderer=resultRenderers[display.renderer]!;viewControl.disabled=!renderer.grouping;
  for(const control of resolutionControls)control.checked=display.resolutions.includes(control.dataset.resolution as ResolutionFilter);
  element('table-sorting').hidden=!renderer.sorting;tableSort.value=display.sort.field;element('table-sort-direction').textContent=display.sort.direction==='ascending'?'↑':'↓';
  columnControl.disabled = !renderer.grouping || presentation.view === 'resolution';
  columnControl.value = String(presentation.view === 'resolution' ? 2 : presentation.columns);
  const all = allOffers();
  seasonFilter.update(state?.id ?? '', all.map(offer => offer.variant), importing || Boolean(unlocking));
  const filteredSites = scopedSites();
  const offers = filteredSites.flatMap(site => site.offers);
  const scopedComparison=comparisonState();
  const comparison=scopedComparison?analyzeComparison(scopedComparison):null;
  const ranking = state ? rankGlobalOffers(offers, state.query) : null;
  if(ranking&&comparison)ranking.global={...ranking.global,keys:comparison.suggestedIds};
  reset.hidden=Boolean(comparison);
  renderComparisonPanel(comparisonRoot,state,comparison,Boolean(unlocking)||importing);
  if (ranking) selection = reconcileGlobalSelection(selection, offers, ranking);
  const selected = new Set(selection?.selectedIds ?? []);
  const collectorOffers = new Set(offers.filter(offer => offer.variant.collectors?.length).map(offer => offer.id));
  collectorUnlock.synchronize(state?.id ?? '', collectorOffers);
  element<HTMLFieldSetElement>('search-controls').disabled = !titleValidation.valid;
  element('engine-results').inert = !titleValidation.valid;
  element('engines-state').textContent = titleValidation.valid ? 'Titolo convalidato. Avvia il motore desiderato con il suo pulsante.' : 'Convalida il titolo nella fase 1 per abilitare le ricerche.';
  start.disabled = !titleValidation.valid || starting || importing || Boolean(unlocking);
  cancel.disabled = !state || state.done || interrupted || importing || Boolean(unlocking);
  reset.disabled = !ranking || !selection?.manuallyAdjusted || importing;
  importButton.disabled = !titleValidation.valid || !selected.size || importing || starting || Boolean(unlocking);
  importButton.textContent = importing ? 'Importazione in corso…' : 'Importa nella raccolta';
  const visibleIds=new Set(filterDisplayOffers(offers,display).map(offer=>offer.id));
  const hidden=[...selected].filter(id=>!visibleIds.has(id)).length;
  element('selection-count').textContent = `${selected.size} ${selected.size === 1 ? 'versione selezionata' : 'versioni selezionate'}${hidden?' · '+hidden+' nascoste dai filtri':''}`;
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
    status.textContent = `${interrupted ? 'Ricerca interrotta' : state.done ? 'Ricerca terminata' : 'Ricerca in corso'} · ${progress}`;
    element('results-title').textContent = `Risultati per ${state.query.searchText ?? state.query.title}`;
    sitesCaption.textContent = (state.query.searchText ?? state.query.title) + (state.query.season !== undefined ? ` · S${String(state.query.season).padStart(2, '0')}` : '');
  }
  const persistedErrors=Object.fromEntries(offers.flatMap(offer=>{
    const attempt=state?.comparison?.attempts[unlockKey(offer)];
    return attempt?.status==='failed'&&state&&needsComparisonRead(state,offer)?[[offer.id,attempt.error??'Lettura non riuscita.']]:[];
  }));
  const displayedErrors={...persistedErrors,...unlockErrors};
  const visibleSites = filteredSites.filter(site => !(site.offers.length === 0 && ['empty', 'complete'].includes(site.status) && !site.truncated && !site.message));
  element('empty-results').hidden = !state?.done || interrupted || visibleSites.length > 0;
  const allFiltered = Boolean(state?.done && all.length && !offers.length);
  const noSeasons = allFiltered && !all.some(offer => seasonFilter.allows(offer.variant));
  element('empty-results').textContent = noSeasons ? 'Nessuna versione nelle stagioni selezionate.'
    : allFiltered ? 'Nessuna versione con i filtri attivi.' : 'Nessuna versione trovata per questa ricerca.';
  if (allFiltered) element('empty-results').hidden = false;
  const signature = JSON.stringify([comparison, filteredSites, visibleSites, selection, ranking, presentation, display, importing, unlocking, displayedErrors]);
  if (signature === renderedSites){if(!unlocking&&!starting&&!importing)comparisonQueue.update(titleValidation.valid?scopedComparison:null);return;}
  renderedSites = signature;
  if (ranking) renderSearchResults(document, sites, {
    ...(comparison?{comparisonMarks:comparison.marks}:{}),
    identity:state?.id, sites: filteredSites, statusSites: state?.sites??[], ranking, selected, presentation, display, onSort:changeSort, importing, unlocking, unlockErrors:displayedErrors, onUnlock: unlockArticle,
    renderCollectors(container, offer) {
      collectorUnlock.render(container, state?.id ?? '', { ...offer.variant, key: offer.id }, true);
    },
    onToggle(id, checked) { selection = setOfferSelected(selection ?? { selectedIds: [], manuallyAdjusted: false }, scopedOffers(), id, checked); render(); },
  });
  else sites.replaceChildren();
  if(!unlocking&&!starting&&!importing)comparisonQueue.update(titleValidation.valid?scopedComparison:null);
}

async function unlockArticle(offerId: string): Promise<void> {
  if (!titleValidation.valid || !state || unlocking || importing || starting) return;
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
  if (!state || (state.done && !Object.values(state.comparison?.attempts??{}).some(attempt=>attempt.status==='running')) || interrupted || unlocking || token !== generation) return;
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

start.addEventListener('click', async () => {
  if (!titleValidation.valid || importing || unlocking || starting) return;
  let query:ReturnType<typeof readSearchQuery>;
  try { query=readSearchQuery(document,titleValidation.identity()); }
  catch(cause){sitesSpoiler.open=true;showError(cause instanceof Error?cause.message:String(cause));return;}
  const oldId = state && (!state.done||state.comparison) ? state.id : null;
  comparisonQueue.dispose();
  const inheritedExclusions=initialSeasonExclusions;initialSeasonExclusions=[];
  const destination=new URL(location.href);
  if(destination.searchParams.has('comparison')||state){
    destination.searchParams.delete('comparison');destination.searchParams.delete('seasonExclusions');
    history.replaceState(null,'',destination.pathname+destination.search);
  }
  const token = ++generation;
  clearTimeout(timer);
  state = null; selection = null; unlockErrors = {}; interrupted = false; starting = true;
  sitesSpoiler.open = true;
  sitesCaption.textContent = query.searchText ?? query.title;
  showError(''); render();
  status.textContent = identifier.value.trim() ? 'Risoluzione ID IMDb / TMDB…' : 'Avvio ricerca…';
  if (oldId) void background('search.cancel', { id: oldId }).catch(() => undefined);
  try {
    if (token !== generation) return;
    sitesCaption.textContent = query.searchText ?? query.title;
    const result = await background<GlobalSearchState>('search.start', { query });
    if (token !== generation) {
      void background('search.cancel', { id: result.id }).catch(() => undefined);
      return;
    }
    seasonFilter.restore(result.id,inheritedExclusions);
    state = result; starting = false; render(); schedulePoll(token);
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
  presentation = normalizePresentation({ view: viewControl.value, columns: presentation.view === 'resolution' ? presentation.columns : Number(columnControl.value) });
  try { localStorage.setItem(presentationConfig.storageKey, JSON.stringify(presentation)); } catch { /* Layout remains usable when browser persistence is unavailable. */ }
  render();
});
reset.addEventListener('click', () => { selection = null; render(); });
importButton.addEventListener('click', async () => {
  if (!titleValidation.valid || !state || !selection?.selectedIds.length || importing || unlocking) return;
  const id = state.id;
  const allowed=new Set(scopedOffers().map(offer=>offer.id));
  const offerIds = selection.selectedIds.filter(id=>allowed.has(id));
  if(!offerIds.length)return;
  const token = ++generation;
  clearTimeout(timer);
  comparisonQueue.stop();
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
let validSeasonSeed=true;
try{initialSeasonExclusions=readSeasonExclusions(JSON.parse(params.get('seasonExclusions')??'[]'));}
catch{validSeasonSeed=false;showError('Filtro stagioni nel collegamento non valido. Riapri la ricerca dalla sidebar oppure avviane una nuova.');}
title.value = params.get('title') ?? '';
year.value = params.get('year') ?? '';
mediaKind.value = params.get('mediaKind') === 'tv' ? 'tv' : 'movie';
season.value = '';
const initialProfile = params.get('profile');
if (initialProfile && ['4k1080', 'manual'].includes(initialProfile)) profile.value = initialProfile;
const initialLimit = Number(params.get('limitMbps'));
if (Number.isFinite(initialLimit) && initialLimit >= 0) limit.value = String(initialLimit);
identifier.value = params.get('identifier') ?? params.get('imdbId') ?? '';
sourceImdbId = /^tt\d{5,12}$/.test(params.get('sourceImdbId') ?? '') ? params.get('sourceImdbId')! : '';
for (const field of [title, year, mediaKind, identifier]) field.addEventListener('input', () => {
  sourceImdbId = '';
});
titleValidation.sync();
const seededTmdbId = Number(params.get('tmdbId'));
const seededTitle = title.value.trim();
const seededYear = year.value.trim();
const seededKind = params.get('mediaKind');
if (params.has('tmdbId') && seededTitle && seededTitle.length <= 200
  && (!seededYear || /^\d{4}$/.test(seededYear))
  && (seededKind === 'movie' || seededKind === 'tv')
  && Number.isSafeInteger(seededTmdbId) && seededTmdbId > 0) {
  void titleValidation.resolveTmdbReference({ title: seededTitle, year: seededYear, mediaKind: seededKind, tmdbId: seededTmdbId });
}
window.addEventListener('pagehide', () => { collectorUnlock.synchronize('',new Set()); comparisonQueue.dispose(); generation++; clearTimeout(timer); titleValidation.dispose(); prowlarrPanel.dispose(); amulePanel.dispose(); seerrDrawer.dispose(); });
installSearchDiagnostics(() => state);
render();
const comparisonId=params.get('comparison');
if(!validSeasonSeed){starting=false;}else if(comparisonId){
 const token=++generation;starting=true;render();status.textContent='Caricamento del confronto dalla sidebar…';
 void background<GlobalSearchState|null>('search.get',{id:comparisonId}).then(result=>{
  if(token!==generation)return;
  if(!result?.comparison)throw new Error('Confronto scaduto: riaprilo dalla sidebar.');
  seasonFilter.restore(result.id,initialSeasonExclusions);initialSeasonExclusions=[];
  state=result;starting=false;const query=result.query;
  title.value=query.title;year.value=query.year;mediaKind.value=query.mediaKind;profile.value=query.profile;limit.value=String(query.limitMbps);sourceImdbId=query.imdbId??'';titleValidation.acceptReference(query);
  selection={selectedIds:result.comparison.reference.filter(isOfferSelectable).map(ref=>ref.id),manuallyAdjusted:true};sitesSpoiler.open=true;
  render();schedulePoll(generation);
 }).catch(cause=>{if(token!==generation)return;starting=false;showError(cause.message);render();});
}
