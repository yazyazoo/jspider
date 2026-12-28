import {handleComparison} from '../search/comparison/background';
import { unlockSearchArticle } from '../search/article-unlock';
import { receiveSearchProgress } from '../search/browser-transport';
import { startGlobalSearch, getGlobalSearch, cancelGlobalSearch } from '../search/background';
import { collectionFollowSelections, getCollection, importSearchSelection, handleCollectionPage, validateCollectionSubmission } from '../search/collection-background';
import { collectionSources } from '../search/collection';
import { createFollowRunLog, knownSubmittedEpisodeNumbers, type FollowLogSelection,
  type FollowLogVariant, type FollowRunLog } from '../domain/follow-run-log';
import { requireArticleSourceUrl } from '../domain/workflow-source';
import {
  buildSubmissionBatch,
  requireQuickWorkflowPreset,
  type SubmissionVariant,
} from '../domain/taskflow-contract';
import {
  loadTaskFlowPackages,
  runQuickWorkflow,
  SubmissionBatchError,
  type WorkflowRecord,
} from '../domain/taskflow-pipeline';
import { searchTmdb, type TmdbSearchInput } from '../domain/tmdb';
import { loadEmbySettings, loadSettings, settingsSummary, updateSettings } from './settings';
import { forwardPageMessage } from './page-bridge';
import { KeeplinksSessions, browserKeeplinksPorts } from './keeplinks';
import { FilecryptSessions, browserFilecryptPorts } from './filecrypt';
import { PublicCollectorSessions, browserPublicCollectorPorts } from './public-collector';
import { collectorLabels } from '../collectors/registry';
import { TaskFlowClient, taskFlowWorkflowStarted } from './taskflow-client';
import { FollowClient } from './follow-client';
import { registerFollow } from './tcs-follow-orchestrator';
import { buildTcsFollowRegistration, type TcsFollowRegistrationDraft } from '../domain/tcs-follow-registration';
import { TmdbClient } from './tmdb-client';
import { TmdbGenreCatalog, withTmdbGenres } from './tmdb-genres';
import { EmbyClient } from './emby-client';
import type { EmbyLookupInput } from '../domain/emby';
import type { MdbListLookupInput } from '../domain/media-ratings';
import { MdbListClient } from './mdblist-client';
import { JustWatchClient, type JustWatchLookupInput } from './justwatch-client';
import { OmdbClient } from './omdb-client';
import { SeerrClient } from '../seerr/client';
import { SEERR_REQUEST_FILTERS, type SeerrRequestFilter } from '../seerr/contracts';
import {
  handleQuickWorkflowLogAction,
  QuickWorkflowLogStore,
  type QuickWorkflowLogStorage,
} from './quick-workflow-log';
import {
  LogDirectoryRepository,
  QuickWorkflowFileWriter,
} from './log-directory';
import {
  normalizeFollowHosts,
  type FollowSeasonLogContext,
} from '../domain/follow-season';
import type { ReleaseVariant } from '../domain/models';
import type { ArchiveHost } from '../domain/archive-links';
import { SubmissionRetryTracker } from '../domain/submission-retry';
import type { FollowDeliveryPath } from '../domain/tcs-follow-sources';
import { resolveSearchCollector } from '../search/background';

type Message = { target?: string; action?: string; [key: string]: unknown };

const tmdbGenres = new TmdbGenreCatalog();

let keeplinks: KeeplinksSessions | undefined;
let filecrypt: FilecryptSessions | undefined;
let publicCollectors: PublicCollectorSessions | undefined;
const logDirectory = new LogDirectoryRepository();
const quickWorkflowLog = new QuickWorkflowLogStore({
  get: (key) => chrome.storage.local.get(key),
  set: (items) => chrome.storage.local.set(items),
  remove: (key) => chrome.storage.local.remove(key),
} satisfies QuickWorkflowLogStorage, undefined, undefined, new QuickWorkflowFileWriter(logDirectory));

export function serializeError(reason: unknown): Record<string, unknown> {
  const serialized: Record<string, unknown> = {
    name: reason instanceof Error ? reason.name : 'Error',
    message: reason instanceof Error ? reason.message : 'Operazione non riuscita.',
  };
  if (reason !== null && typeof reason === 'object') {
    const record = reason as Record<string, unknown>;
    for (const key of ['status', 'code', 'details', 'quickWorkflowPhase', 'retrySubmission']) {
      if (record[key] !== undefined) serialized[key] = record[key];
    }
  }
  if (reason instanceof SubmissionBatchError) serialized.analysis = reason.analysis;
  return serialized;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

interface RemoteFollowPreparation {
  draft: TcsFollowRegistrationDraft;
  context: FollowSeasonLogContext;
}

function followStartTimestamp(workflow: WorkflowRecord): string | undefined {
  return [workflow.started_at, workflow.startedAt].find((value): value is string =>
    typeof value === 'string' && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) && Number.isFinite(Date.parse(value)));
}

function requireRemoteFollow(
  value: unknown,
  sourceUrl: string,
  variants: unknown,
  hosts: unknown,
): RemoteFollowPreparation | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value) || !Array.isArray(variants) || !Array.isArray(hosts)) {
    throw new Error('Dati Follow remoto non validi.');
  }
  const selectedHosts = normalizeFollowHosts(hosts as ArchiveHost[]);
  if (!selectedHosts.length || selectedHosts.length !== hosts.length) {
    throw new Error('Host Follow remoto non validi.');
  }
  const submission = buildSubmissionBatch(variants as SubmissionVariant[], selectedHosts, true);
  const draft: TcsFollowRegistrationDraft = {
    sources: value.sources as never,
    selection: value.selection as never,
    submittedLinks: submission.packages.flatMap(entry => entry.links),
    show: value.show as never,
  };
  buildTcsFollowRegistration({
    draft, workflowId: 'pending-workflow', startedAt: new Date().toISOString(),
  });
  if (draft.show.season <= 0) throw new Error('Follow remoto esclude gli speciali.');
  const selectionHosts = normalizeFollowHosts(draft.selection.hosts as ArchiveHost[]);
  if (selectionHosts.length !== selectedHosts.length
    || selectionHosts.some((host, index) => host !== selectedHosts[index])) {
    throw new Error('Gli host Follow non corrispondono al Quick Workflow.');
  }
  const packages = new Map((variants as SubmissionVariant[])
    .map(variant => [variant.key, variant.packageName.trim()]));
  if (draft.selection.versions.length !== packages.size
    || new Set(packages.values()).size !== packages.size
    || draft.selection.versions.some(version =>
      packages.get(version.key) !== version.packageName)) {
    throw new Error('Le versioni Follow non corrispondono al Quick Workflow.');
  }
  const qualities = new Set(draft.selection.versions.map(version => version.quality));
  const sourceVersions = new Set(draft.sources.flatMap(source => source.versions
    .map(version => `${source.sourceId}:${version.sourceVariantKey}`)));
  if (qualities.size !== draft.selection.versions.length
    || draft.selection.versions.some(version =>
      !sourceVersions.has(`${version.sourceId}:${version.sourceVariantKey}`))
    || (variants as Array<SubmissionVariant & { season?: number }>).some(variant =>
      variant.season !== draft.show.season)) {
    throw new Error('Provenienza o qualità Follow non coerente.');
  }
  return {
    draft,
    context: {
      mediaKind: 'tv', tmdbId: draft.show.tmdbId,
      season: draft.show.season, hosts: selectedHosts,
      title: draft.show.title, sourceUrl,
    },
  };
}

export async function handle(message: Message, sender: chrome.runtime.MessageSender): Promise<unknown> {
  if (message.target !== 'background') throw new Error('Destinazione messaggio non valida.');
  if (message.action?.startsWith('comparison.')) return handleComparison(message,sender);
  if (message.action === 'search.progress') return receiveSearchProgress(message.requestId, sender.tab?.id);
  if (message.action === 'search.start') return startGlobalSearch(message.query);
  if (message.action === 'search.get') return getGlobalSearch(String(message.id ?? ''));
  if (message.action === 'search.cancel') return cancelGlobalSearch(String(message.id ?? ''));
  if (message.action === 'search.unlock') return unlockSearchArticle(String(message.id ?? ''), String(message.offerId ?? ''));
  if (message.action === 'search.collector.resolve') {
    return resolveSearchCollector(String(message.id ?? ''), String(message.offerId ?? ''), message.url, message.links,
      message.path as FollowDeliveryPath);
  }
  if (message.action === 'search.import') return importSearchSelection(String(message.id ?? ''), Array.isArray(message.offerIds) ? message.offerIds as string[] : []);
  if (message.action?.startsWith('filecrypt.')) {
    const action = message.action.slice('filecrypt.'.length);
    if (action !== 'prepare' && action !== 'check' && action !== 'focus' && action !== 'cancel') {
      throw new Error('Azione Filecrypt non valida.');
    }
    filecrypt ??= new FilecryptSessions(browserFilecryptPorts());
    return filecrypt.run(sender.tab?.id, message.url, action);
  }
  if (message.action?.startsWith('keeplinks.')) {
    const action = message.action.slice('keeplinks.'.length);
    if (action !== 'prepare' && action !== 'check' && action !== 'focus' && action !== 'cancel') {
      throw new Error('Azione Keeplinks non valida.');
    }
    keeplinks ??= new KeeplinksSessions(browserKeeplinksPorts());
    return keeplinks.run(sender.tab?.id, message.url, action);
  }
  const publicCollector = message.action?.startsWith('controlc.') ? 'controlc'
    : message.action?.startsWith('keepshield.') ? 'keepshield' : null;
  if (publicCollector) {
    const action = message.action?.slice(publicCollector.length + 1);
    if (action !== 'prepare' && action !== 'cancel') throw new Error(`Azione ${collectorLabels[publicCollector]} non valida.`);
    publicCollectors ??= new PublicCollectorSessions(browserPublicCollectorPorts());
    return publicCollectors.run(sender.tab?.id, message.url, action, publicCollector);
  }
  if (message.action === 'page.forward') {
    const request = message.request && typeof message.request === 'object'
      ? message.request as { action: string; data?: Record<string, unknown> }
      : { action: '' };
    const collectionId = request.data?.collectionId;
    if (typeof collectionId === 'string') return handleCollectionPage(collectionId, request.action, Array.isArray(request.data?.variantKeys) ? request.data.variantKeys as string[] : []);
    return forwardPageMessage(
      sender.tab?.id,
      request,
      (tabId, pageMessage) => chrome.tabs.sendMessage(tabId, pageMessage),
    );
  }
  if (message.action === 'taskflow.quickWorkflowLog.get'
    || message.action === 'taskflow.quickWorkflowLog.clear') {
    return handleQuickWorkflowLogAction(message.action, quickWorkflowLog);
  }
  if (message.action === 'taskflow.logDirectory.status') return logDirectory.status();
  if (message.action === 'taskflow.follow.sources') {
    if (typeof message.collectionId !== 'string' || !Array.isArray(message.variants)
      || !isRecord(message.resolvedPaths)) throw new Error('Provenienza globale Follow non valida.');
    const resolved = new Map<string, FollowDeliveryPath>();
    for (const [key, value] of Object.entries(message.resolvedPaths)) {
      if (isRecord(value) && ['direct','lficrypt','controlc'].includes(String(value.type))
        && typeof value.entryUrl === 'string' && typeof value.lastUnlockedUrl === 'string') {
        resolved.set(key, value as unknown as FollowDeliveryPath);
      }
    }
    return collectionFollowSelections(await getCollection(message.collectionId), message.variants as ReleaseVariant[], resolved);
  }
  if (message.action === 'settings.get' || message.action === 'settings.save') {
    const includeFollowToken = message.includeFollowToken === true
      && sender.url?.split(/[?#]/, 1)[0] === chrome.runtime.getURL('sidebar.html');
    if (message.action === 'settings.get') return settingsSummary(includeFollowToken);
    return updateSettings(message.settings && typeof message.settings === 'object'
      ? message.settings as Record<string, unknown> : {}, includeFollowToken);
  }
  if (message.action === 'settings.taskflowToken') {
    const settings = await loadSettings();
    if (!settings.taskflowToken) throw new Error('Token TaskFlow non configurato.');
    return { token: settings.taskflowToken, baseUrl: settings.taskflowBaseUrl };
  }
  if (message.action === 'seerr.connection') {
    const settings = await loadSettings();
    return {
      baseUrl: settings.seerrBaseUrl,
      configured: Boolean(settings.seerrBaseUrl && settings.seerrApiKey),
    };
  }
  if (message.action === 'seerr.requests') {
    const filter = message.filter === undefined ? 'pending' : message.filter;
    const skip = message.skip === undefined ? 0 : message.skip;
    if (typeof filter !== 'string' || !SEERR_REQUEST_FILTERS.includes(filter as SeerrRequestFilter)
      || !Number.isSafeInteger(skip) || Number(skip) < 0) {
      throw new Error('Parametri richieste Jellyseerr non validi.');
    }
    const settings = await loadSettings();
    if (!settings.seerrBaseUrl || !settings.seerrApiKey) {
      throw new Error('Jellyseerr non configurato nelle impostazioni.');
    }
    return new SeerrClient(settings.seerrBaseUrl, settings.seerrApiKey)
      .list(filter as SeerrRequestFilter, Number(skip));
  }
  if (message.action === 'seerr.approve') {
    if (!Number.isSafeInteger(message.requestId) || Number(message.requestId) <= 0) {
      throw new Error('ID richiesta Jellyseerr non valido.');
    }
    const settings = await loadSettings();
    if (!settings.seerrBaseUrl || !settings.seerrApiKey) {
      throw new Error('Jellyseerr non configurato nelle impostazioni.');
    }
    await new SeerrClient(settings.seerrBaseUrl, settings.seerrApiKey)
      .approve(Number(message.requestId));
    return { approved: true };
  }
  if (message.action === 'emby.check') {
    const emby = await loadEmbySettings();
    if (!emby.baseUrl || !emby.token) throw new Error('Emby non configurato in config.local.json.');
    return new EmbyClient(emby.baseUrl, emby.token).lookup(message.input as EmbyLookupInput);
  }
  if (message.action === 'emby.season') {
    const seriesId = typeof message.seriesId === 'string' ? message.seriesId.trim() : '';
    const seasonId = typeof message.seasonId === 'string' ? message.seasonId.trim() : '';
    if (!seriesId || !seasonId) throw new Error('Identificatore Emby non valido.');
    const emby = await loadEmbySettings();
    if (!emby.baseUrl || !emby.token) throw new Error('Emby non configurato in config.local.json.');
    return new EmbyClient(emby.baseUrl, emby.token)
      .lookupSeasonEpisodeOne(seriesId, seasonId);
  }
  if (message.action === 'justwatch.lookup') {
    return new JustWatchClient().lookup(message.input as JustWatchLookupInput);
  }
  if (message.action === 'omdb.awards') {
    const settings = await loadSettings();
    return new OmdbClient(settings.omdbApiKey)
      .lookupAwards(typeof message.imdbId === 'string' ? message.imdbId : '');
  }
  if (message.action === 'taskflow.quickWorkflow') {
    const sourceUrl = requireArticleSourceUrl(message.sourceUrl);
    const remoteFollow = requireRemoteFollow(
      message.remoteFollow, sourceUrl, message.variants, message.hosts,
    );
    if (remoteFollow) {
      const workflow = isRecord(message.workflow) ? message.workflow : null;
      const metadata = workflow && isRecord(workflow.metadata) ? workflow.metadata : null;
      if (message.autodownload !== true || !metadata || metadata.mode !== 'validated'
        || metadata.mediaKind !== 'tv' || metadata.id !== remoteFollow.draft.show.tmdbId) {
        throw new Error('Follow remoto richiede Autodownload e la serie TMDB validata.');
      }
    }
    const follow = remoteFollow?.context;
    let sources: ReturnType<typeof collectionSources> | undefined;
    if (typeof message.collectionId === 'string') {
      if (follow && !remoteFollow) throw new Error('Segui stagione non è disponibile per raccolte multisorgente.');
      sources = await validateCollectionSubmission(message.collectionId, message.variants, message.hosts);
    }
    let logRunId: string | null = null;
    let followRun: FollowRunLog | undefined;
    const workflowName = message.workflow !== null && typeof message.workflow === 'object'
      && typeof (message.workflow as Record<string, unknown>).workflowName === 'string'
      ? (message.workflow as Record<string, unknown>).workflowName as string
      : 'Quick Workflow';
    try {
      followRun = follow ? createFollowRunLog(follow, {
        variants: message.variants as FollowLogVariant[], workflow: message.workflow as never,
        ...(isRecord(message.followSelection) && Array.isArray(message.followSelection.variants)
          ? { selection: message.followSelection as unknown as FollowLogSelection } : {}),
      }) : undefined;
      logRunId = await quickWorkflowLog.start(
        workflowName, sourceUrl, follow, followRun, sources,
      );
    }
    catch {
      /* Diagnostics must never interrupt ordinary Quick Workflow. */
    }
    const appendLog = async (event: Parameters<typeof quickWorkflowLog.append>[0]) => {
      if (!logRunId) return;
      try { await quickWorkflowLog.append(event, logRunId); }
      catch { /* Diagnostics must never replace the TaskFlow result. */ }
    };
    let pipelineStarted = false;
    try {
      if (remoteFollow && followRun) {
        const episodes = knownSubmittedEpisodeNumbers(followRun);
        if (episodes) remoteFollow.draft.submittedEpisodes = episodes;
      }
      if (!Array.isArray(message.variants) || !Array.isArray(message.hosts)
        || typeof message.autodownload !== 'boolean'
        || (message.autodownload && (!message.workflow || typeof message.workflow !== 'object'))) {
        throw new Error('Dati Quick Workflow non validi.');
      }
      if (message.autodownload) {
        requireQuickWorkflowPreset(
          (message.workflow as Record<string, unknown>).preset,
        );
      }
      const settings = await loadSettings();
      const followClient = remoteFollow ? new FollowClient(settings.followBaseUrl, settings.followToken) : undefined;
      const taskflow = new TaskFlowClient(settings.taskflowBaseUrl, settings.taskflowToken);
      const integrationId = await taskflow.discoverJDownloaderIntegration();
      pipelineStarted = true;
      const result = await runQuickWorkflow({
        api: taskflow, integrationId,
        variants: message.variants as SubmissionVariant[],
        hosts: message.hosts as Array<'filestore.me' | 'terabytez.org'>,
        autodownload: message.autodownload,
        onLogEvent: (event) => appendLog(follow ? { ...event, metadata: { ...event.metadata,
          taskflowBaseUrl: settings.taskflowBaseUrl, integrationId,
        } } : event),
        ...(message.autodownload ? {
          workflow: message.workflow as never,
        } : {}),
      });
      if (!remoteFollow || !followClient || result.startError || !result.startedWorkflow) return result;
      if (!result.createdWorkflow || result.startedWorkflow.id !== result.createdWorkflow.id
        || !taskFlowWorkflowStarted(result.startedWorkflow)) {
        throw new Error('TaskFlow non ha confermato lo Start del workflow creato.');
      }
      try {
        const workflowId = result.startedWorkflow.id;
        const startedAt = followStartTimestamp(result.startedWorkflow)
          ?? followStartTimestamp(await taskflow.getWorkflow(workflowId));
        if (!startedAt) throw new Error('TaskFlow non ha restituito l’orario di Start del workflow.');
        const document = buildTcsFollowRegistration({
          draft: remoteFollow.draft, workflowId,
          startedAt, collaborator: settings.followCollaborator,
        });
        const followRegistration = await registerFollow(document, followClient);
        if (logRunId) {
          try { await quickWorkflowLog.recordFollowRegistration(logRunId, document, followRegistration); }
          catch { /* Diagnostics must never replace a successful Follow registration. */ }
        }
        return { ...result, followRegistration };
      } catch (reason) {
        return { ...result, followRegistrationError: reason instanceof Error ? reason.message : 'Registrazione Follow non riuscita.' };
      }
    } catch (reason) {
      if (!pipelineStarted) {
        await appendLog({
          phase: 'submission', kind: 'error', payload: serializeError(reason),
        });
      }
      throw !pipelineStarted ? new SubmissionRetryTracker().error(reason) : reason;
    } finally {
      await quickWorkflowLog.flushHistory();
    }
  }
  const settings = await loadSettings();
  if (message.action === 'tmdb.search') {
    const client = new TmdbClient(settings.tmdbCredential);
    const input = message.input as TmdbSearchInput;
    const result = await searchTmdb(input, (path, params) => client.request(path, params));
    const candidates = await Promise.all(result.candidates.map(async item => {
      const genres = await tmdbGenres.load(item.mediaKind, (path, params) => client.request(path, params));
      return withTmdbGenres({ method: result.method, candidates: [item] }, genres).candidates[0]!;
    }));
    return { ...result, candidates };
  }
  if (message.action === 'mdblist.lookup') {
    return new MdbListClient(settings.mdblistApiKey).lookup(message.input as MdbListLookupInput);
  }
  const taskflow = new TaskFlowClient(settings.taskflowBaseUrl, settings.taskflowToken);
  if (message.action === 'taskflow.catalog') {
    return { presets: await taskflow.getPresets() };
  }
  if (message.action === 'taskflow.loadPackages') {
    if (typeof message.collectionId === 'string') await validateCollectionSubmission(message.collectionId, message.variants, message.hosts);
    if (!Array.isArray(message.variants) || !Array.isArray(message.hosts)) {
      throw new Error('Dati package TaskFlow non validi.');
    }
    const integrationId = await taskflow.discoverJDownloaderIntegration();
    return loadTaskFlowPackages({
      api: taskflow,
      integrationId,
      variants: message.variants as SubmissionVariant[],
      hosts: message.hosts as Array<'filestore.me' | 'terabytez.org'>,
    });
  }
  throw new Error('Azione background non supportata.');
}
