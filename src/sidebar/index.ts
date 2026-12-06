import type {GlobalQuery} from '../search/contracts';
import {SeasonFilter} from '../ui/season-filter';
import {selectArchiveLinks} from '../domain/archive-links';
import { initializeSettingsPanel, renderConfigFileLink } from './settings-panel';
import { createMediaIdField } from '../ui/media-id-field';
import { runWorkflowOperation } from '../workflow-runner/client';
import { QuickWorkflowRetry } from './quick-workflow-retry';
import { CollectorUnlockController } from './collector-unlock';
import { renderLinkAvailability } from './link-availability';
import { normalizeInteractiveCollectorUrl } from '../collectors/registry';
import {
  normalizeWorkflowName,
  requireQuickWorkflowPreset,
  requireWorkflowName,
  type WorkflowMetadata,
} from '../domain/taskflow-contract';
import {
  initialCreateModeState,
  lockCreateMode,
  resolveArchivePassword,
  selectCreateMode,
  type CreateModeState,
} from '../domain/create-mode';
import type { PageSnapshot, RecommendationProfile, ReleaseVariant } from '../domain/models';
import { recommendVersions } from '../domain/recommendations';
import type { TmdbCandidate } from '../domain/tmdb';
import { normalizeTaskFlowBaseUrl } from '../domain/taskflow-url';
import {
  autoSearchSnapshot,
  applyCreateModeView,
  clearTmdbView,
  initializeOverlayWidthControl,
  LatestResultGate,
  loadCandidateEnrichments,
  renderUnlockPrompt,
  runSidebarStartup,
} from './controller';
import {
  applyThankReplacements,
  createBitrateLimitState,
  reconcileSelection,
  resolveThanksPresentation,
  shouldSubmitSelectionThanks,
  validateUnlockedSelection,
} from './state';
import {
  openTaskFlowCreate,
  type TaskFlowCreateRuntime,
  type TaskFlowCreateSeed,
  type TaskFlowUiConfiguration,
} from './taskflow-create-bridge';
import { initializeTooltips } from './tooltips';
import { initializeDismissiblePopover } from './popover';
import { renderCandidateCards } from './candidates';
import { applyPhaseValidity, resolvePhaseValidity } from './phase-validation';
import {
  fillSettingsFields,
  assertCompatibleSettingsFields,
  readSettingsFields,
  type SettingsFields,
} from './settings-form';
import type { SettingsSummary } from '../background/settings';
import { tcsFollowOriginPattern } from '../domain/tcs-follow-url';
import { renderResolutionAmbiguity, renderTechnicalSummary } from './technical-summary';
import { initializeFullWebUiToggle, type FullWebUiRuntime } from './full-webui';
import {
  resolvePresetCleanup,
  resolvePresetSelection,
  type CleanupPreset,
} from './preset-cleanup';
import type { EmbyLookupInput, EmbyPresenceResult } from '../domain/emby';
import { EmbyPanelController, type EmbySeasonFilesResult } from './emby-status';
import type { MediaRatings } from '../domain/media-ratings';
import {
  copyText,
  initializeQuickWorkflowLog,
} from './quick-workflow-log';
import type { QuickWorkflowLogDocument } from '../background/quick-workflow-log';
import {
  initializeLogDirectorySettings,
  type LogDirectorySettingsStatus,
} from './log-directory-settings';
import type { LogDirectoryStatus } from '../background/log-directory';
import {
  initializeWebUiVersionCheck,
  type TaskFlowWebUiVersion,
} from './webui-version';
import {
  buildRemoteFollowPreparation,
  followOutboxAction,
  resolveFollowSeasonAvailability,
  sameRemoteFollowChain,
  type FollowAvailability,
  type RemoteFollowPreparation,
} from './follow-season';
import type { FollowCapabilities } from '../background/tcs-follow-client';
import type { FollowDeliveryPath, FollowSourceSelection } from '../domain/tcs-follow-sources';

interface RuntimeResponse<T> { ok: boolean; data?: T; error?: { message?: string; [key: string]: unknown } }
interface WorkflowPreset extends CleanupPreset { name: string; tasks: string[] }
interface Catalog { presets: WorkflowPreset[] }
interface ThanksResponse {
  context: PageSnapshot;
  thanks: {
    thanked: string[];
    already: string[];
    failed: Array<{ error: string }>;
    replacements?: Record<string, string[]>;
  };
}
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => element<HTMLInputElement>(id);
const select = (id: string) => element<HTMLSelectElement>(id);
const mediaId = createMediaIdField({ form: element<HTMLFormElement>('search-form'), title: input('title'), year: input('year'), kind: select('kind'), identifier: input('media-id') });
const collectionId = new URLSearchParams(location.search).get('collection');
let snapshot: PageSnapshot | null = null;
let selectedKeys: string[] = [];
let explicitlyAdjusted = false;
let candidates: TmdbCandidate[] = [];
let candidateRatings = new Map<number, MediaRatings>();
let metadata: WorkflowMetadata | null = null;
let catalog: Catalog | null = null;
let settings: SettingsSummary | null = null;
let createMode: CreateModeState = initialCreateModeState();
let manualPassword: string | null = null;
let logDirectoryStatus: LogDirectoryStatus = {
  configured: false, name: null, permission: 'missing',
};
let followDependencySignature = '';
let followRefreshScheduled = false;
let followCapabilities: FollowCapabilities | null = null;
let followPreparation: RemoteFollowPreparation | null = null;
let followPreparationPending = false;
let followPreparationError: string | null = null;
let followPreparationRevision = 0;
type PendingFollowOutbox = {
  fileName: string;
  document: {
    state: string;
    draft: {workflowId: string; show: {tmdbId: number; season: number}; sources:Array<{sourceId:string}>;selection: {hosts: Array<'filestore.me' | 'terabytez.org'>;versions:Array<{quality:string}>}};
  };
};
type PendingFollowCheckpoint = {
  kind:'checkpoint';checkpointId:string;registrationId:string|null;fileName:string|null;
  workflowId:string|null;state:'preparation_pending'|'manual_action_required';
  chain:null|{tmdbId:number;season:number;hosts:Array<'filestore.me'|'terabytez.org'>;qualities:string[];sourceVersions:Array<{sourceId:string;sourceVariantKey:string}>};
};
type PendingFollowItem = PendingFollowOutbox | PendingFollowCheckpoint;
let pendingFollowOutboxes: PendingFollowItem[] = [];
let followOutboxesLoaded = false;
let followOutboxBusy: string | null = null;
const tmdbResultGate = new LatestResultGate();
const embyResultGate = new LatestResultGate();
const ratingsResultGate = new LatestResultGate();
const followPreparation = new FollowSeasonPreparationController();
type QuickResult = {
  submissionOnly: boolean;
  submission: { outcomes: unknown[] };
  createdWorkflow: { id: string } | null;
  startedWorkflow: { status?: string } | null;
  startError: { message?: string } | null;
  followOutbox?: { fileName: string; document: { state: string } };
  followCheckpoint?: {
    state: 'preparation_pending';
    registrationId: string;
    fileName: string;
    workflowId: string;
  };
};
const quickRetry = new QuickWorkflowRetry<QuickResult>(
  (request, failure) => executeWorkflow('taskflow.quickWorkflow', request, failure),
  () => renderCreateState(),
);
const bitrateLimitState = createBitrateLimitState({
  get: (key) => chrome.storage.local.get(key),
  set: (items) => chrome.storage.local.set(items),
});
const collectorUnlock = new CollectorUnlockController({
  request: (action, data) => background(action, data),
  redraw: () => renderVersions(),
  hasUsableDirectLinks: variant => {const hosts=selectedHosts();return hosts.length>0&&hosts.every(host=>selectArchiveLinks(variant.links,[host]).length>0);},
  isActive: (identity, key) => snapshot?.sourceUrl === identity && selectedKeys.includes(key) && !createMode.locked,
  resolved(identity, key, url, links) {
    if (snapshot?.sourceUrl !== identity || !selectedKeys.includes(key)) return;
    const variant = snapshot.variants.find(variant => variant.key === key);
    if (!variant || !variant.collectors?.some(value => normalizeInteractiveCollectorUrl(value) === url)) return;
    variant.links = [...new Set([...variant.links, ...links])];
    variant.collectors = variant.collectors.filter(value => normalizeInteractiveCollectorUrl(value) !== url);
    variant.linksLoaded = true;
    variant.locked = false;
    if (variant.unsupportedCollectors?.length) variant.linkError = 'Altri contenitori non supportati restano esclusi.';
    else delete variant.linkError;
  },
});
window.addEventListener('pagehide', () => collectorUnlock.synchronize('', new Set()));
const embyPanel = new EmbyPanelController(
  element('emby-status'),
  (seriesId, seasonId) => background<EmbySeasonFilesResult>('emby.season', { seriesId, seasonId }),
);
embyPanel.setStatus({ state: 'idle' });
initializeTooltips(document);
initializeSettingsPanel({
  opener: element<HTMLButtonElement>('settings-button'),
  panel: element('settings-panel'),
  close: element<HTMLButtonElement>('settings-close'),
  background: [document.querySelector<HTMLElement>('body > header')!, document.querySelector<HTMLElement>('body > main')!],
});
initializeWebUiVersionCheck({
  button: element<HTMLButtonElement>('webui-version-check'),
  state: element('webui-version-state'),
}, {
  async loadEmbedded() {
    const response = await fetch(chrome.runtime.getURL('taskflow-ui-version.json'), {
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`metadati incorporati HTTP ${response.status}`);
    return response.json() as Promise<TaskFlowWebUiVersion>;
  },
});
const quickLogButton = element<HTMLButtonElement>('quick-log-button');
const logDirectorySettings = initializeLogDirectorySettings({
  pathInput: input('log-directory-config'),
  state: element('log-directory-state'),
  chooseButton: element<HTMLButtonElement>('log-directory-choose'),
}, {
  async loadStatus() {
    const [directory, summary, stored] = await Promise.all([
      background<LogDirectoryStatus>('taskflow.logDirectory.status')
        .catch(() => ({ configured: false, name: null, permission: 'missing' } as const)),
      background<SettingsSummary>('settings.get'),
      chrome.storage.local.get('jspider.logDirectoryPath'),
    ]);
    logDirectoryStatus = directory;
    return {
      ...directory,
      configuredPath: summary.logDirectoryConfig,
      authorizedPath: typeof stored['jspider.logDirectoryPath'] === 'string'
        ? stored['jspider.logDirectoryPath'] : null,
    } satisfies LogDirectorySettingsStatus;
  },
  async openPicker(path) {
    await chrome.storage.local.set({ 'jspider.logDirectoryDraft': path });
    await chrome.tabs.create({ url: chrome.runtime.getURL('log-directory.html') });
  },
});
initializeDismissiblePopover(
  quickLogButton,
  element('quick-log-panel'),
  document,
);
const quickLog = initializeQuickWorkflowLog({
  state: element('quick-log-state'),
  entries: element('quick-log-entries'),
  copyButton: element<HTMLButtonElement>('quick-log-copy'),
  clearButton: element<HTMLButtonElement>('quick-log-clear'),
}, {
  load: () => background<QuickWorkflowLogDocument | null>('taskflow.quickWorkflowLog.get'),
  async clear() { await background('taskflow.quickWorkflowLog.clear'); },
  async copy(value) {
    if (!copyText(value)) window.prompt('Copia il log JSON Quick Workflow', value);
  },
});
const refreshQuickLog = () => void quickLog.refresh().catch((reason) => {
  element('quick-log-state').textContent = reason instanceof Error
    ? reason.message : 'Log Quick Workflow non disponibile.';
});
quickLogButton.addEventListener('click', refreshQuickLog);
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes['jspider.configFileRevision']) {
    void loadSettingsSummary().catch((reason) => status(reason.message, true));
  }
  if (areaName === 'local' && changes['jspider.quickWorkflowLog']) refreshQuickLog();
  if (areaName === 'local'
    && (changes['jspider.logDirectoryName'] || changes['jspider.logDirectoryPath']
      || changes['jspider.logDirectoryRevision'])) {
    void logDirectorySettings.refresh().then(renderCreateState);
  }
});
initializeFullWebUiToggle({
  home: element('home-view'),
  panel: element('taskflow-full-panel'),
  button: element<HTMLButtonElement>('open-taskflow-webui'),
  status: element('status'),
}, {
  loadConfiguration: taskFlowConfiguration,
  createUi: async () => {
    await customElements.whenDefined('taskflow-ui');
    return document.createElement('taskflow-ui') as FullWebUiRuntime;
  },
});

async function background<T>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  const response = await chrome.runtime.sendMessage({ target: 'background', action, ...data }) as RuntimeResponse<T>;
  if (!response.ok) {
    const error = new Error(response.error?.message ?? 'Operazione non riuscita.');
    Object.assign(error, response.error);
    throw error;
  }
  return response.data as T;
}

function executeWorkflow<T>(action: string, data: Record<string, unknown>, retryOf?: unknown): Promise<T> {
  return runWorkflowOperation<T>(settings?.protectedExecution !== false, action, data, background<T>, retryOf);
}

async function page<T>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  return background<T>('page.forward', { request: { action, data: { ...data, ...(collectionId ? { collectionId } : {}) } } });
}

function status(message: string, error = false): void {
  const node = element<HTMLParagraphElement>('status');
  node.textContent = message;
  node.classList.toggle('error', error);
}

function settingsFields(): SettingsFields {
  return {
    tcsFollowBaseUrl: input('tcs-follow-url'),
    tcsFollowCollaborator: input('tcs-follow-collaborator'),
    taskflowBaseUrl: input('taskflow-url'),
    taskflowToken: input('taskflow-token'),
    tmdbCredential: input('tmdb-token'),
    omdbApiKey: input('omdb-api-key'),
    mdblistApiKey: input('mdblist-api-key'),
    amuleBaseUrl: input('amule-url'),
    amulePassword: input('amule-password'),
    prowlarrBaseUrl: input('prowlarr-url'),
    prowlarrApiKey: input('prowlarr-api-key'),
  };
}

const seasonFilter=new SeasonFilter(element('season-filter'),()=>renderVersions());
function scopedVariants(): ReleaseVariant[] {
  const variants=snapshot?.variants??[];
  seasonFilter.update(snapshot?collectionId??snapshot.siteId+':'+snapshot.sourceUrl:'',variants,createMode.locked);
  return seasonFilter.filter(variants);
}
function selectedVariants(): ReleaseVariant[] {
  const selected = new Set(selectedKeys);
  return scopedVariants().filter((variant) => selected.has(variant.key));
}

function selectedHosts(): Array<'filestore.me' | 'terabytez.org'> {
  return [
    ...(input('filestore').checked ? ['filestore.me' as const] : []),
    ...(input('terabytez').checked ? ['terabytez.org' as const] : []),
  ];
}

function followAvailability(): FollowAvailability {
  const availability = resolveFollowSeasonAvailability({
    metadata,
    variants: selectedVariants(),
    hosts: selectedHosts(),
    createMode: createMode.selected,
    autodownload: input('autodownload').checked,
    logStatus: logDirectoryStatus,
    tcsConfigured: settings?.tcsFollowConfigured === true,
  });
  if (!availability.available) return availability;
  if (!followCapabilities) {
    return {available:false,reason:'Verifica delle capabilities TCS Follow in corso o non riuscita.'};
  }
  if (!followOutboxesLoaded) {
    return {available:false,reason:'Caricamento delle outbox TCS Follow in corso.'};
  }
  return availability;
}

function currentFollowSignature(): string {
  return JSON.stringify({
    sourceUrl: snapshot?.sourceUrl,
    metadata,
    variants: selectedVariants().map((variant) => ({
      key: variant.key, season: variant.season, links: variant.links,
      resolution: variant.technical.resolution,
    })),
    hosts: selectedHosts(),
    createMode: createMode.selected,
    autodownload: input('autodownload').checked,
    logDirectoryStatus,
    tcsConfigured: settings?.tcsFollowConfigured,
    capabilities: followCapabilities,
    followOutboxesLoaded,
    pending: pendingFollowOutboxes.map(item=>'document' in item
      ?[item.fileName,item.document.state]
      :[item.fileName,item.registrationId,item.state]),
    title: input('title').value,
  });
}

function invalidateFollowPreparation(): void {
  followPreparationRevision += 1;
  followPreparation = null;
  followPreparationPending = false;
  followPreparationError = null;
}

function pendingMatchesRemoteFollow(
  item: PendingFollowItem,
  chain: {tmdbId:number;season:number;hosts:readonly ('filestore.me'|'terabytez.org')[];qualities:string[];sourceVersions:Array<{sourceId:string;sourceVariantKey:string}>},
): boolean {
  if ('document' in item) return sameRemoteFollowChain(item.document, chain);
  if (!item.chain) return false;
  return sameRemoteFollowChain({draft:{
    show:{tmdbId:item.chain.tmdbId,season:item.chain.season},
    selection:{hosts:item.chain.hosts,versions:item.chain.sourceVersions.map((version,index)=>({
      ...version,quality:item.chain!.qualities[index]??'',
    }))},
  }},chain);
}

function syncFollowDependencies(): void {
  const signature = currentFollowSignature();
  if (signature === followDependencySignature) return;
  followDependencySignature = signature;
  invalidateFollowPreparation();
  if (!input('follow-season').checked || !followAvailability().available || followRefreshScheduled) return;
  followRefreshScheduled = true;
  queueMicrotask(() => {
    followRefreshScheduled = false;
    void refreshFollowPreparation().catch(() => undefined);
  });
}

function renderFollowSeasonState(): { blocking: boolean } {
  const checkbox = input('follow-season');
  const availability = followAvailability();
  checkbox.disabled = createMode.locked || (!availability.available && !checkbox.checked);
  let text = 'Disattivato.';
  let blocking = false;
  let tone: 'idle'|'active'|'error' = 'idle';
  if (!availability.available) {
    text = availability.reason; blocking = checkbox.checked; tone = 'error';
  } else if (checkbox.checked && followPreparationPending) {
    text = 'Verifica provenienza e capabilities TCS Follow…'; blocking = true; tone = 'active';
  } else if (checkbox.checked && followPreparationError) {
    text = followPreparationError; blocking = true; tone = 'error';
  } else if (checkbox.checked && !followPreparation) {
    text = 'Provenienza TCS Follow da verificare.'; blocking = true;
  } else if (checkbox.checked) {
    text = `Follow remoto S${availability.season} pronto: il primo run invierà tutti i link selezionati.`;
    tone = 'active';
  }
  const container = checkbox.closest<HTMLElement>('.follow-season-control');
  if(container)container.hidden=createMode.selected!=='quick';
  container?.classList.toggle('active', checkbox.checked && tone === 'active');
  container?.classList.toggle('error', checkbox.checked && tone === 'error');
  element('follow-season-state').textContent = !checkbox.checked && !availability.available
    ? availability.reason : text;
  return { blocking: checkbox.checked && blocking };
}

async function followSourceSelections(variants: ReleaseVariant[]): Promise<FollowSourceSelection[]> {
  if (!snapshot) throw new Error('Scheda articolo non disponibile.');
  const resolvedPaths = Object.fromEntries(variants.flatMap(variant => {
    const submittedLinks = selectArchiveLinks(variant.links, selectedHosts());
    const path = collectorUnlock.resolvedDeliveryPath(snapshot!.sourceUrl, variant.key, submittedLinks);
    return path ? [[variant.key,path] as const] : [];
  }));
  if (collectionId) return background<FollowSourceSelection[]>('taskflow.follow.sources', {
    collectionId, variants, resolvedPaths,
  });
  return variants.map(variant => {
    const resolution = variant.technical.resolution;
    if (resolution !== 1080 && resolution !== 2160) throw new Error('Qualità Follow non valida.');
    const deliveryPath = resolvedPaths[variant.key] ?? (() => {
      const articleUrl = snapshot!.sourceUrl;
      if (!selectedHosts().every(host => selectArchiveLinks(variant.links,[host]).length > 0)) {
        throw new Error('Percorso di consegna Follow non risolto.');
      }
      return {type:'direct' as const,entryUrl:articleUrl,lastUnlockedUrl:articleUrl};
    })();
    return {
      key:variant.key,siteId:snapshot!.siteId,articleUrl:snapshot!.sourceUrl,
      sourceVariantKey:variant.key,quality:`${resolution}p` as '1080p'|'2160p',deliveryPath,
    };
  });
}

async function refreshFollowCapabilities(): Promise<void> {
  followCapabilities = null;
  if (!settings?.tcsFollowConfigured) return;
  followCapabilities = await background<FollowCapabilities>('taskflow.follow.capabilities');
}

async function refreshFollowPreparation(): Promise<RemoteFollowPreparation | null> {
  if (!followCapabilities && settings?.tcsFollowConfigured) await refreshFollowCapabilities();
  const availability = followAvailability();
  if (!availability.available) {
    invalidateFollowPreparation();
    renderCreateState();
    return null;
  }
  const revision = ++followPreparationRevision;
  followPreparationPending = true; followPreparation = null; followPreparationError = null;
  renderCreateState();
  try {
    await refreshFollowCapabilities();
    const validatedMetadata=metadata?.mode==='validated'?metadata:null;
    if (!followCapabilities || !validatedMetadata) throw new Error('Capabilities TCS Follow non disponibili.');
    const variants=selectedVariants();
    const result=await buildRemoteFollowPreparation({
      registrationId:crypto.randomUUID(),metadata:validatedMetadata,title:candidates.find(candidate=>candidate.id===validatedMetadata.id)?.title??input('title').value.trim(),
      season:availability.season,variants,hosts:selectedHosts(),
      selections:await followSourceSelections(variants),capabilities:followCapabilities,
    });
    const chain={
      tmdbId:result.show.tmdbId,season:result.show.season,hosts:result.selection.hosts,
      qualities:result.selection.versions.map(version=>version.quality),
      sourceVersions:result.selection.versions.map(version=>({
        sourceId:version.sourceId,sourceVariantKey:version.sourceVariantKey,
      })),
    };
    if(pendingFollowOutboxes.some(item=>pendingMatchesRemoteFollow(item,chain)))throw new Error('Esiste già un’outbox incompleta per questa catena Follow.');
    if(revision!==followPreparationRevision)return null;
    followPreparation=result;return result;
  } catch(reason) {
    if(revision===followPreparationRevision)followPreparationError=reason instanceof Error?reason.message:'Preparazione TCS Follow non riuscita.';
    throw reason;
  } finally {
    if(revision===followPreparationRevision)followPreparationPending=false;
    renderCreateState();
  }
}

function renderFollowOutboxes(): void {
  const container=element('follow-outboxes');
  container.replaceChildren();
  container.hidden=pendingFollowOutboxes.length===0;
  for(const item of pendingFollowOutboxes){
    if(!('document' in item)){
      const row=document.createElement('article');row.className='follow-outbox';row.dataset.followCheckpoint=item.checkpointId;
      const summary=document.createElement('p');
      summary.textContent=item.state==='preparation_pending'
        ?`${item.fileName} · workflow ${item.workflowId} · preparazione_incompleta`
        :'Checkpoint Follow non valido · intervento manuale richiesto';
      row.append(summary);
      if(item.state==='preparation_pending'&&item.registrationId&&item.fileName){
        const button=document.createElement('button');button.type='button';button.className='secondary';
        button.textContent='Riprova preparazione Follow';
        button.setAttribute('aria-label',`${button.textContent}: ${item.fileName} · ${item.registrationId}`);
        button.disabled=followOutboxBusy!==null;
        button.addEventListener('click',()=>{
          if(followOutboxBusy)return;
          followOutboxBusy=item.registrationId!;renderFollowOutboxes();
          void background('taskflow.follow.retryPreparation',{fileName:item.fileName,registrationId:item.registrationId})
            .then(()=>refreshFollowOutboxes())
            .catch(()=>status('Recupero preparazione TCS Follow non riuscito.',true))
            .finally(()=>{followOutboxBusy=null;renderFollowOutboxes();});
        });
        row.append(button);
      }else{
        const note=document.createElement('p');note.className='muted small';
        note.textContent='Il checkpoint non è utilizzabile automaticamente.';row.append(note);
      }
      container.append(row);continue;
    }
    const row=document.createElement('article');row.className='follow-outbox';row.dataset.followOutbox=item.fileName;
    const summary=document.createElement('p');
    summary.textContent=`${item.fileName} · workflow ${item.document.draft.workflowId} · ${item.document.state}`;
    row.append(summary);
    const action=followOutboxAction(item.document.state);
    if(action){
      const button=document.createElement('button');button.type='button';button.className='secondary';
      button.textContent=action==='retryStart'?'Riprova Start':'Riprova registrazione TCS';
      button.setAttribute('aria-label',`${button.textContent}: ${item.fileName}`);
      button.disabled=followOutboxBusy!==null;
      button.addEventListener('click',()=>{
        if(followOutboxBusy)return;
        followOutboxBusy=item.fileName;renderFollowOutboxes();
        const backgroundAction=action==='retryStart'?'taskflow.follow.retryStart':'taskflow.follow.retryRegistration';
        void background(backgroundAction,{fileName:item.fileName})
          .then(()=>refreshFollowOutboxes())
          .catch(()=>status('Operazione outbox TCS Follow non riuscita.',true))
          .finally(()=>{followOutboxBusy=null;renderFollowOutboxes();});
      });
      row.append(button);
    }else{
      const note=document.createElement('p');note.className='muted small';
      note.textContent='Conflitto di registrazione: è richiesto un intervento manuale.';row.append(note);
    }
    container.append(row);
  }
}

async function refreshFollowOutboxes(): Promise<void> {
  const outboxes=await background<PendingFollowItem[]>('taskflow.follow.pending');
  pendingFollowOutboxes=outboxes;
  followOutboxesLoaded=true;
  renderFollowOutboxes();
  renderCreateState();
}

function recommendation() {
  return recommendVersions(
    scopedVariants(),
    select('profile').value as RecommendationProfile,
    input('limit').value === '' ? null : Number(input('limit').value),
  );
}

function renderVersions(): void {
  const variants=scopedVariants();
  const container = element<HTMLDivElement>('versions');
  container.replaceChildren();
  const thanksPresentation = resolveThanksPresentation(snapshot?.thanksMode);
  const selectionThanksButton = element<HTMLButtonElement>('thank-selected');
  selectionThanksButton.textContent = thanksPresentation.selectionLabel;
  const selectionThanksContainer = selectionThanksButton.closest<HTMLElement>('.button-info');
  if (selectionThanksContainer) selectionThanksContainer.hidden = !thanksPresentation.showSelection;
  if (thanksPresentation.showUnlock) {
    collectorUnlock.synchronize('', new Set());
    selectedKeys = [];
    explicitlyAdjusted = false;
    const unlockButton = renderUnlockPrompt(document, container, () => {
      unlockButton.disabled = true;
      void unlockVersionContainer().catch((reason) => {
        status(reason instanceof Error ? reason.message : 'Ringraziamento non riuscito.', true);
        if (unlockButton.isConnected) unlockButton.disabled = false;
      });
    });
    element('recommendation-notes').textContent = '';
    selectionThanksButton.disabled = true;
    element('filestore-count').textContent = '';
    element('terabytez-count').textContent = '';
    syncPasswordField();
    renderCreateState();
    return;
  }
  const proposal = recommendation();
  selectedKeys = reconcileSelection(
    selectedKeys, explicitlyAdjusted, variants.map((variant) => variant.key), proposal.keys,
  );
  const selected = new Set(selectedKeys);
  collectorUnlock.synchronize(snapshot?.sourceUrl ?? '', selected);
  for (const variant of variants) {
    const card = document.createElement('article');
    card.className = 'version-card';
    const label = document.createElement('label');
    label.className = 'version-choice';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = selected.has(variant.key);
    checkbox.addEventListener('change', () => {
      explicitlyAdjusted = true;
      selectedKeys = checkbox.checked
        ? [...new Set([...selectedKeys, variant.key])]
        : selectedKeys.filter((key) => key !== variant.key);
      renderVersions();
    });
    const title = document.createElement('strong');
    title.textContent = variant.packageName;
    label.append(checkbox, title);
    const technical = renderTechnicalSummary(document, variant.technical);
    const ambiguity = renderResolutionAmbiguity(document, variant.packageName, variant.technical);
    const reason = document.createElement('p');
    reason.className = 'version-reason small';
    reason.textContent = proposal.reasons[variant.key] ?? 'Scelta manuale.';
    if (variant.locked) reason.textContent += ' Ringrazia l’articolo per sbloccare i link.';
    if (variant.linkError) reason.textContent += ` ${variant.linkError}`;
    card.append(label, technical);
    if (collectionId && variant.articleUrl) {
      const origin = document.createElement('a');
      origin.href = variant.articleUrl; origin.target = '_blank'; origin.rel = 'noopener noreferrer';
      origin.textContent = 'Articolo sorgente · ' + new URL(variant.articleUrl).hostname;
      card.append(origin);
    }
    if (ambiguity) card.append(ambiguity);
    card.append(reason);
    const availability = renderLinkAvailability(document, variant.links);
    if (availability) card.append(availability);
    collectorUnlock.render(card, snapshot?.sourceUrl ?? '', variant, selected.has(variant.key));
    container.append(card);
  }
  element('recommendation-notes').textContent = !variants.length && snapshot?.variants.length ? 'Nessuna versione nelle stagioni selezionate.' : proposal.notes.join(' ');
  selectionThanksButton.disabled = (!snapshot?.supportsThanks && snapshot?.thanksMode !== 'validate-selection') || !selectedKeys.length;
  const links = selectedVariants().flatMap((variant) => variant.links);
  element('filestore-count').textContent = `· ${links.filter((link) => new URL(link).hostname === 'filestore.me').length}`;
  element('terabytez-count').textContent = `· ${links.filter((link) => new URL(link).hostname === 'terabytez.org').length}`;
  syncPasswordField();
  renderCreateState();
}

async function unlockVersionContainer(): Promise<void> {
  const placeholder = snapshot?.variants.find((variant) => variant.locked);
  if (!placeholder) throw new Error('Contenitore delle versioni non disponibile. Aggiorna la pagina.');
  status('Ringraziamento e caricamento delle versioni…');
  const result = await page<ThanksResponse>('thank', { variantKeys: [placeholder.key] });
  if (result.thanks.failed.length) {
    throw new Error(result.thanks.failed.map((failure) => failure.error).join('; '));
  }
  snapshot = result.context;
  selectedKeys = [];
  explicitlyAdjusted = false;
  renderVersions();
  status(`${snapshot.variants.length} versioni caricate e analizzate.`);
}

function renderCandidates(): void {
  const results = element<HTMLDivElement>('results');
  renderCandidateCards(
    results,
    candidates,
    metadata?.mode === 'validated' ? metadata.id : null,
    {
      validate(candidate) {
        metadata = { mode: 'validated', id: candidate.id, mediaKind: candidate.mediaKind };
        element('validation-state').textContent = `Validato: ${candidate.title} · TMDB ${candidate.id}`;
        renderCandidates(); renderCreateState();
        void checkEmby({ mode: 'tmdb', tmdbId: candidate.id, mediaKind: candidate.mediaKind });
      },
      fallback(candidate) {
        metadata = {
          mode: 'fallback',
          title: candidate.title,
          year: candidate.year,
          mediaKind: candidate.mediaKind,
        };
        element('validation-state').textContent = `Fallback confermato manualmente: ${candidate.title} (${candidate.year}).`;
        renderCandidates(); renderCreateState();
        void checkEmby({
          mode: 'title',
          title: candidate.title,
          ...(candidate.year ? { year: Number(candidate.year) } : {}),
          mediaKind: candidate.mediaKind,
        });
      },
    },
    candidateRatings,
  );
}

async function enrichCandidateRatings(current: readonly TmdbCandidate[]): Promise<void> {
  const result = await ratingsResultGate.run(() => loadCandidateEnrichments(
    current,
    Boolean(settings?.mdblistConfigured),
    (lookupInput) => background('mdblist.lookup', { input: lookupInput }),
    (lookupInput) => background('justwatch.lookup', { input: lookupInput }),
    Boolean(settings?.omdbConfigured),
    (imdbId) => background('omdb.awards', { imdbId }),
  ));
  if (!result) return;
  candidateRatings = result;
  renderCandidates();
}

async function checkEmby(input: EmbyLookupInput): Promise<void> {
  embyResultGate.invalidate();
  if (!settings?.embyConfigured || !settings.embyBaseUrl) {
    embyPanel.setStatus({
      state: 'unavailable', message: 'Emby non configurato in config.local.json.',
    });
    return;
  }
  embyPanel.setStatus({ state: 'checking' });
  try {
    const result = await embyResultGate.run(async () => {
      const url = new URL(settings!.embyBaseUrl);
      const originPattern = `${url.protocol}//${url.hostname}/*`;
      const permission = chrome.permissions.request({ origins: [originPattern] });
      if (!await permission) throw new Error('Permesso di collegamento a Emby non concesso.');
      return background<EmbyPresenceResult>('emby.check', { input });
    });
    if (result) embyPanel.setStatus(result);
  } catch (reason) {
    embyPanel.setStatus({
      state: 'unavailable',
      message: reason instanceof Error ? reason.message : 'Controllo Emby non riuscito.',
    });
  }
}

function applyTmdbResult(result: { method: string; candidates: TmdbCandidate[] }): void {
  ratingsResultGate.invalidate();
  candidates = result.candidates;
  candidateRatings = new Map();
  metadata = null;
  renderCandidates();
  renderCreateState();
  element('search-status').textContent = candidates.length
    ? result.method === 'imdb'
      ? 'Corrispondenza tramite IMDb trovata · conferma manualmente il titolo.'
      : `${candidates.length} candidati trovati · valida manualmente.`
    : 'Nessun candidato trovato. Modifica titolo o anno e ripeti la ricerca.';
  void enrichCandidateRatings(candidates).catch(() => undefined);
}

function clearTmdbSelection(): void {
  embyResultGate.invalidate();
  ratingsResultGate.invalidate();
  metadata = null;
  candidates = [];
  candidateRatings = new Map();
  clearTmdbView({
    results: element('results'),
    validation: element('validation-state'),
  });
  embyPanel.setStatus({ state: 'idle' });
  renderCreateState();
}

function renderCatalog(): void {
  const preset = select('workflow-preset');
  const previous = preset.value;
  preset.replaceChildren(new Option('Seleziona un preset TaskFlow', ''));
  for (const item of catalog?.presets ?? []) preset.append(new Option(`${item.name} (${item.code})`, item.code));
  preset.value = resolvePresetSelection(previous, catalog?.presets ?? []);
  const selectedPreset = catalog?.presets.find((item) => item.code === preset.value);
  input('cleanup').checked = resolvePresetCleanup(preset.value, catalog?.presets ?? []);
  element('preset-summary').textContent = selectedPreset
    ? `Ereditato dal server: ${selectedPreset.tasks.join(' → ')}`
    : 'Seleziona un preset TaskFlow per usare Quick Workflow.';
  renderCreateState();
}

function syncPasswordField(): void {
  const resolution = resolveArchivePassword(selectedVariants(), manualPassword);
  input('rar-password').value = resolution.value;
  element('rar-password-state').textContent = resolution.conflict
    ? 'Le versioni selezionate hanno password diverse: inserisci manualmente quella da usare.'
    : resolution.source === 'detected'
      ? 'Password rilevata dalle versioni selezionate.'
      : resolution.source === 'manual'
        ? 'Password impostata manualmente.'
        : '';
  element('rar-password-state').classList.toggle('error-text', resolution.conflict);
}

function workflowPassword(): string {
  const resolution = resolveArchivePassword(selectedVariants(), manualPassword);
  if (resolution.conflict) throw new Error('Scegli manualmente la password RAR da usare.');
  return resolution.value;
}

function renderCreateState(): void {
  element('quick-workflow-retry').hidden = !quickRetry.available;
  input('quick-workflow-resume').disabled = quickRetry.busy;
  element('compare-sites-control').hidden=Boolean(collectionId);
  input('compare-sites').disabled=createMode.locked||!snapshot||!selectedVariants().length;
  if(snapshot)seasonFilter.update(collectionId??snapshot.siteId+':'+snapshot.sourceUrl,snapshot.variants,createMode.locked);
  applyCreateModeView(createMode, {
    quickPanel: element('quick-panel'),
    taskflowPanel: element('taskflow-panel'),
    quickChoice: input('mode-quick'),
    taskflowChoice: input('mode-taskflow'),
  });
  const autodownload = input('autodownload').checked;
  const workflowNameValid = Boolean(normalizeWorkflowName(input('workflow-name').value));
  let passwordConflict = true;
  try {
    passwordConflict = resolveArchivePassword(selectedVariants(), manualPassword).conflict;
  } catch {
    passwordConflict = true;
  }
  const validity = resolvePhaseValidity({
    metadataValid: metadata !== null,
    variants: selectedVariants(),
    hosts: selectedHosts(),
    passwordConflict,
    taskflowConfigured: Boolean(settings?.taskflowConfigured),
    workflowNameValid,
    quickPresetRequired: createMode.selected === 'quick' && autodownload,
    quickPresetSelected: Boolean(select('workflow-preset').value),
  });
  applyPhaseValidity(validity, {
    phase1: element('phase-1'),
    phase2: element('phase-2'),
    phase3: element('phase-3'),
  });
  syncFollowDependencies();
  const followState = renderFollowSeasonState();
  select('workflow-preset').disabled = createMode.locked || !autodownload;
  input('cleanup').disabled = createMode.locked || !autodownload;
  input('quick-workflow').disabled = createMode.locked || !snapshot || !validity.phase3
    || followState.blocking || collectorUnlock.busy();
  input('load-packages').disabled = createMode.locked || !snapshot || !validity.phase3 || collectorUnlock.busy();
}

async function readSnapshot(action = 'snapshot'): Promise<void> {
  tmdbResultGate.invalidate();
  status('Lettura della scheda e delle versioni…');
  const fresh = await page<PageSnapshot>(action);
  const previousIdentity = snapshot ? `${snapshot.siteId}:${snapshot.sourceUrl}` : '';
  const initialCollection = collectionId && snapshot === null;
  snapshot = fresh;
  if (collectionId) {
    if (initialCollection) selectedKeys = fresh.variants.map(variant => variant.key);
    explicitlyAdjusted = true;
    input('filestore').checked = false; input('filestore').disabled = true;
    input('terabytez').checked = true; input('terabytez').disabled = true;
  }
  clearTmdbSelection();
  if (previousIdentity && previousIdentity !== `${fresh.siteId}:${fresh.sourceUrl}`) {
    selectedKeys = []; explicitlyAdjusted = false; manualPassword = null;
    createMode = initialCreateModeState();
    quickRetry.clear();
    element('taskflow-create-slot').replaceChildren();
    element('taskflow-create-state').textContent = '';
  }
  element('source-name').textContent = fresh.siteName.toUpperCase();
  element('source').textContent = `${fresh.title}${fresh.year ? ` (${fresh.year})` : ''} · ${fresh.variants.length} versioni`;
  input('title').value = fresh.title; input('year').value = fresh.year; select('kind').value = fresh.mediaKind;
  input('media-id').value = '';
  mediaId.sync();
  if (!input('workflow-name').value) input('workflow-name').value = normalizeWorkflowName(`${fresh.title}_${fresh.year}`);
  element('thanks-hint').textContent = fresh.thanksHint ?? 'Le versioni già sbloccate vengono saltate.';
  renderVersions();
  status(fresh.warnings?.length ? fresh.warnings.join(' ') : 'Scheda aggiornata.', Boolean(fresh.warnings?.length));
  if (settings?.tmdbConfigured) element('search-status').textContent = 'Ricerca TMDB tramite IMDb in corso…';
  try {
    const result = await tmdbResultGate.run(() => autoSearchSnapshot(
      fresh,
      Boolean(settings?.tmdbConfigured),
      (input) => background('tmdb.search', { input }),
    ));
    if (result) applyTmdbResult(result);
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : 'Ricerca TMDB non riuscita.';
    element('search-status').textContent = `Ricerca automatica non riuscita: ${message}`;
  }
}

function settingsFeedback(message: string, error = false): void {
  element('settings-state').textContent = message;
  element('settings-state').classList.toggle('error', error);
}

function applySettingsSummary(summary: SettingsSummary): void {
  fillSettingsFields({
    ...summary,
    tcsFollowBaseUrl: summary.tcsFollowBaseUrl ?? '',
    tcsFollowCollaborator: summary.tcsFollowCollaborator ?? '',
  }, settingsFields());
  const followToken = input('tcs-follow-token');
  followToken.value = '';
  followToken.placeholder = summary.tcsFollowConfigured ? 'Token salvato · digita per sostituire' : '';
  settings = summary;
  input('protected-execution').checked = settings.protectedExecution;
  input('emby-url').value = settings.embyBaseUrl;
  input('emby-token').value = settings.embyToken;
  renderConfigFileLink(settings.configFileLinked);
  input('log-directory-config').value = settings.logDirectoryConfig;
  settingsFeedback(settings.configFileLinked
    ? 'Le modifiche vengono salvate in config.local.json e sincronizzate con il browser.'
    : 'Collega config.local.json per poter salvare le modifiche.');
  renderCreateState();
}

async function loadSettingsSummary(): Promise<void> {
  applySettingsSummary(await background<SettingsSummary>('settings.get'));
  try { await refreshFollowCapabilities(); }
  catch { followCapabilities = null; }
  renderCreateState();
}

async function loadCatalog(): Promise<void> {
  if (settings?.taskflowConfigured) {
    try { catalog = await background<Catalog>('taskflow.catalog'); renderCatalog(); }
    catch (reason) { element('preset-summary').textContent = reason instanceof Error ? reason.message : 'Catalogo TaskFlow non disponibile.'; }
  }
}

async function taskFlowConfiguration(): Promise<TaskFlowUiConfiguration> {
  const auth = await background<{ token: string; baseUrl: string }>('settings.taskflowToken');
  return {
    apiUrl: auth.baseUrl,
    getAccessToken: async () => (await background<{ token: string }>('settings.taskflowToken')).token,
    theme: 'dark',
  };
}

async function initializeOverlayWidth(): Promise<void> {
  await initializeOverlayWidthControl(location.href, {
    container: element('overlay-width-control'),
    select: select('overlay-width'),
  }, () => page('overlay.status'));
}

element('global-search').addEventListener('click', () => {
  const sameTitle = snapshot && input('title').value.trim() === snapshot.title.trim()
    && input('year').value.trim() === snapshot.year && select('kind').value === snapshot.mediaKind;
  const params = new URLSearchParams({ title: input('title').value, year: input('year').value, mediaKind: select('kind').value, profile: select('profile').value, limitMbps: input('limit').value || '0', identifier: input('media-id').value, sourceImdbId: sameTitle ? snapshot?.imdbId ?? '' : '' });
  const exclusions=seasonFilter.getExclusions();if(exclusions.length)params.set('seasonExclusions',JSON.stringify(exclusions));
  void chrome.tabs.create({ url: chrome.runtime.getURL('search.html?' + params.toString()) });
});
element('compare-sites').addEventListener('click',()=>{
  if(!snapshot||createMode.locked||collectionId)return;
  const button=input('compare-sites');button.disabled=true;
  const sameTitle=input('title').value.trim()===snapshot.title.trim()&&input('year').value.trim()===snapshot.year&&select('kind').value===snapshot.mediaKind;
  const validated=metadata?.mode==='validated'?metadata:null;
  const candidate=validated?candidates.find(candidate=>candidate.id===validated.id&&candidate.mediaKind===validated.mediaKind):undefined;
  const imdbId=candidate?.imdbUrl.match(/\/title\/(tt\d+)/)?.[1]||(sameTitle?snapshot.imdbId:'');
  const query:GlobalQuery={title:input('title').value.trim(),year:input('year').value.trim(),mediaKind:select('kind').value as GlobalQuery['mediaKind'],profile:select('profile').value as GlobalQuery['profile'],limitMbps:Number(input('limit').value)||0,...(imdbId?{imdbId}:{})};
  void background('comparison.open',{query,snapshot,keys:selectedVariants().map(variant=>variant.key),seasonExclusions:seasonFilter.getExclusions()})
    .catch(reason=>status(reason.message,true)).finally(renderCreateState);
});
element('refresh').addEventListener('click', () => void readSnapshot('refresh').catch((reason) => status(reason.message, true)));
select('profile').addEventListener('change', () => { explicitlyAdjusted = false; renderVersions(); });
input('limit').addEventListener('input', () => {
  explicitlyAdjusted = false;
  renderVersions();
  void bitrateLimitState.save(input('limit').value).catch((reason) => {
    console.warn('JSpider: limite bitrate non salvato.', reason);
  });
});
for (const id of ['filestore', 'terabytez']) input(id).addEventListener('input', () => {
  invalidateFollowPreparation();
  renderVersions();
});
input('workflow-name').addEventListener('input', renderCreateState);
input('autodownload').addEventListener('change', renderCreateState);
input('follow-season').addEventListener('change', () => {
  invalidateFollowPreparation();
  renderCreateState();
  if (input('follow-season').checked && followAvailability().available) {
    void refreshFollowPreparation().catch(() => undefined);
  }
});
select('workflow-preset').addEventListener('change', renderCatalog);
input('rar-password').addEventListener('input', () => {
  manualPassword = input('rar-password').value;
  syncPasswordField();
  renderCreateState();
});
for (const [id, mode] of [['mode-quick', 'quick'], ['mode-taskflow', 'taskflow']] as const) {
  input(id).addEventListener('change', () => {
    createMode = selectCreateMode(createMode, mode);
    renderCreateState();
  });
}
select('overlay-width').addEventListener('change', () => {
  void page<{ open: boolean; width: number }>('overlay.resize', {
    width: Number(select('overlay-width').value),
  }).then((result) => { select('overlay-width').value = String(result.width); })
    .catch((reason) => status(reason instanceof Error ? reason.message : 'Larghezza non aggiornata.', true));
});
for (const id of ['title', 'year', 'kind', 'media-id']) element<HTMLInputElement | HTMLSelectElement>(id)
  .addEventListener('input', () => {
    mediaId.sync();
    tmdbResultGate.invalidate();
    clearTmdbSelection();
  });

async function searchMetadata(mode: 'auto' | 'title'): Promise<void> {
  const sameTitle = snapshot && input('title').value.trim() === snapshot.title.trim()
    && input('year').value.trim() === snapshot.year && select('kind').value === snapshot.mediaKind;
  const request = mediaId.read(mode, sameTitle ? snapshot?.imdbId ?? '' : '');
  if (!request.identifier && !element<HTMLFormElement>('search-form').reportValidity()) return;
  clearTmdbSelection();
  element('search-status').textContent = request.identifier ? 'Ricerca dell’ID in corso…' : 'Ricerca TMDB in corso…';
  const result = await tmdbResultGate.run(() =>
    background<{ method: string; candidates: TmdbCandidate[] }>('tmdb.search', { input: request }));
  if (!result) return;
  if (request.identifier && result.candidates.length === 1) mediaId.apply(result.candidates[0]!);
  applyTmdbResult(result);
}

function showMetadataError(reason: unknown): void {
  const message = reason instanceof Error ? reason.message : String(reason);
  element('search-status').textContent = message;
  status(message, true);
}

element<HTMLFormElement>('search-form').addEventListener('submit', event => {
  event.preventDefault();
  void searchMetadata('title').catch(showMetadataError);
});
element('imdb-search').addEventListener('click', () => {
  void searchMetadata('auto').catch(showMetadataError);
});

element('thank-selected').addEventListener('click', () => {
  void (async () => {
    if (!shouldSubmitSelectionThanks(snapshot?.thanksMode)) {
      const validationError = validateUnlockedSelection(selectedVariants());
      if (validationError) throw new Error(validationError);
      status(`${selectedKeys.length} versioni selezionate confermate.`);
      return;
    }
    status('Ringraziamento e rilettura dei link…');
    const result = await page<ThanksResponse>('thank', { variantKeys: selectedKeys });
    snapshot = result.context;
    selectedKeys = applyThankReplacements(selectedKeys, result.thanks.replacements ?? {}, snapshot.variants.map((variant) => variant.key));
    explicitlyAdjusted = true; renderVersions();
    status(`Ringraziate: ${result.thanks.thanked.length} · già sbloccate: ${result.thanks.already.length} · errori: ${result.thanks.failed.length}`, Boolean(result.thanks.failed.length));
  })().catch((reason) => status(reason.message, true));
});

element('link-config').addEventListener('click', () => {
  void chrome.tabs.create({ url: chrome.runtime.getURL('settings-file.html') });
});
element('settings-button').addEventListener('click', () => {
  void loadSettingsSummary().catch(reason => settingsFeedback(reason.message, true));
});

element<HTMLFormElement>('settings-form').addEventListener('submit', event => {
  event.preventDefault();
  const save = element<HTMLButtonElement>('settings-save');
  if (save.disabled) return;
  save.disabled = true;
  save.textContent = 'Salvataggio…';
  settingsFeedback('Salvataggio in config.local.json…');
  void (async () => {
    assertCompatibleSettingsFields(settings, settingsFields());
    const visibleSettings = readSettingsFields(settingsFields());
    const baseUrl = normalizeTaskFlowBaseUrl(visibleSettings.taskflowBaseUrl.trim());
    const url = new URL(baseUrl);
    const originPattern = `${url.protocol}//${url.hostname}/*`;
    const origins = visibleSettings.taskflowToken.trim() ? [originPattern] : [];
    const followToken = input('tcs-follow-token').value.trim();
    const followUrl = visibleSettings.tcsFollowBaseUrl.trim();
    const followUrlChanged = followUrl !== (settings?.tcsFollowBaseUrl ?? '').trim();
    if (followUrl && (followToken || (followUrlChanged && settings?.tcsFollowConfigured))) {
      origins.push(tcsFollowOriginPattern(followUrl));
    }
    if (origins.length && !await chrome.permissions.request({origins: [...new Set(origins)]})) {
      throw new Error('Permesso di collegamento al servizio non concesso.');
    }
    const patch: Record<string, unknown> = {
      ...(followToken ? {tcsFollowToken: followToken} : {}),
      ...visibleSettings, taskflowBaseUrl: baseUrl,
      protectedExecution: input('protected-execution').checked,
      embyBaseUrl: input('emby-url').value,
      embyToken: input('emby-token').value,
      _logDirectory: input('log-directory-config').value,
    };
    applySettingsSummary(await background<SettingsSummary>('settings.save', { settings: patch }));
    invalidateFollowPreparation();
    try { await refreshFollowCapabilities(); }
    catch { followCapabilities = null; }
    renderCreateState();
    settingsFeedback('Impostazioni salvate in config.local.json e sincronizzate con il browser.');
    void loadCatalog().catch(() => undefined);
    void logDirectorySettings.refresh().catch(() => undefined);
  })().catch(reason => settingsFeedback(reason instanceof Error ? reason.message : String(reason), true))
    .finally(() => { save.disabled = false; save.textContent = 'Salva impostazioni'; });
});
function reportSubmissionError(reason: Error & {
  analysis?: { failures?: Array<{ inputName: string; error?: string }> };
}): void {
  const detail = reason.analysis?.failures
    ?.map((failure) => `${failure.inputName}: ${failure.error ?? 'errore'}`).join('; ');
  status(`${reason.message}${detail ? ` ${detail}` : ''}`, true);
}

function reportQuickResult(result: QuickResult): void {
  if (result.submissionOnly) {
    status(`Submission completata: ${result.submission.outcomes.length} pacchetti lasciati nel LinkGrabber.`);
    return;
  }
  if (!result.createdWorkflow) throw new Error('TaskFlow non ha restituito il workflow creato.');
  if (result.startError) {
    status(result.followCheckpoint
      ? `Workflow ${result.createdWorkflow.id} creato. Preparazione Follow incompleta: usa Riprova preparazione Follow.`
      : result.followOutbox
        ? `Workflow ${result.createdWorkflow.id} creato, ma Start non riuscito. Usa Riprova Start nell’outbox Follow.`
        : `Workflow ${result.createdWorkflow.id} creato, ma Start non riuscito: ${result.startError.message ?? 'errore'}. Aprilo nella WebUI e riprova soltanto Start, senza reinviare i package.`, true);
  } else {
    status(`Workflow ${result.createdWorkflow.id} creato e avviato · stato ${result.startedWorkflow?.status ?? 'accettato'}.`);
  }
  if (result.followOutbox || result.followCheckpoint) void refreshFollowOutboxes();
}

element('quick-workflow-resume').addEventListener('click', () => {
  if (!quickRetry.available || quickRetry.busy) return;
  status('Ripresa della Submission originale in corso…');
  void quickRetry.resume().then(reportQuickResult).catch(reportSubmissionError);
});

element('quick-workflow').addEventListener('click', () => {
  void (async () => {
    if (createMode.selected !== 'quick' || createMode.locked) return;
    const autodownload = input('autodownload').checked;
    if (autodownload && !metadata) throw new Error('Valida un candidato TMDB o conferma il fallback.');
    const sourceUrl = snapshot?.sourceUrl;
    if (!sourceUrl) throw new Error('Leggi la scheda articolo prima di Quick Workflow.');
    const variants = selectedVariants();
    const hosts = selectedHosts();
    let remoteFollow: RemoteFollowPreparation | undefined;
    if (input('follow-season').checked) {
      const prepared = await refreshFollowPreparation();
      if (!prepared) throw new Error('La provenienza TCS Follow è cambiata: riprova Quick Workflow.');
      remoteFollow = prepared;
    }
    const preset = autodownload
      ? requireQuickWorkflowPreset(select('workflow-preset').value)
      : select('workflow-preset').value;
    const workflow = autodownload ? {
      workflowName: requireWorkflowName(input('workflow-name').value),
      metadata: metadata!,
      password: workflowPassword(),
      cleanupOnSuccess: input('cleanup').checked,
      preset,
    } : undefined;
    createMode = lockCreateMode(createMode);
    renderCreateState();
    status(autodownload
      ? 'Quick Workflow: Submission → Create → Start in corso. Non ripetere l’invio.'
      : 'Submission al LinkGrabber in corso. Non ripetere l’invio.');
    const result = await quickRetry.start({
      variants, hosts, autodownload, sourceUrl,
      ...(collectionId ? { collectionId } : {}),
      ...(remoteFollow ? { remoteFollow } : {}),
      ...(workflow ? { workflow } : {}),
    });
    reportQuickResult(result);
  })().catch((reason) => reportSubmissionError(reason));
});

element('load-packages').addEventListener('click', () => {
  void (async () => {
    if (createMode.selected !== 'taskflow' || createMode.locked) return;
    if (!metadata) throw new Error('Valida un candidato TMDB o conferma il fallback.');
    const variants = selectedVariants();
    const hosts = selectedHosts();
    const workflowName = requireWorkflowName(input('workflow-name').value);
    const password = workflowPassword();
    createMode = lockCreateMode(createMode);
    renderCreateState();
    status('Caricamento package su JD in corso. Non ripetere l’invio.');
    const submission = await executeWorkflow<{
      taskflowIds: string[];
      outcomes: unknown[];
    }>('taskflow.loadPackages', {
      variants, hosts,
      ...(collectionId ? { collectionId } : {}),
    });
    await customElements.whenDefined('taskflow-ui');
    const ui = document.createElement('taskflow-ui') as unknown as TaskFlowCreateRuntime & HTMLElement;
    element('taskflow-create-slot').replaceChildren(ui);
    const tmdb: TaskFlowCreateSeed['tmdb'] = metadata.mode === 'validated'
      ? { tmdb_id: metadata.id }
      : { title: metadata.title, year: Number(metadata.year) };
    await openTaskFlowCreate(ui, {
      packageIds: submission.taskflowIds,
      workflowName,
      mediaKind: metadata.mediaKind,
      tmdb,
      password,
    }, await taskFlowConfiguration());
    element('taskflow-create-state').textContent = `${submission.outcomes.length} package caricati su JD. Completa il workflow nella WebUI.`;
    status('Package caricati su JD. La WebUI Create è pronta.');
  })().catch((reason) => reportSubmissionError(reason));
});

void (async () => {
  input('limit').value = await bitrateLimitState.load().catch(() => '');
  await runSidebarStartup({
    loadSettings: loadSettingsSummary,
    initializeOverlayWidth,
    loadCatalog,
    refreshOptionalStatus: async () => {
      await logDirectorySettings.refresh();
      if(logDirectoryStatus.configured)await refreshFollowOutboxes().catch(()=>undefined);
      renderCreateState();
    },
    readSnapshot,
  });
})().catch((reason) => status(reason instanceof Error ? reason.message : 'Avvio JSpider non riuscito.', true));

