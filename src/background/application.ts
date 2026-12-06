import {handleComparison} from '../search/comparison/background';
import { unlockSearchArticle } from '../search/article-unlock';
import { receiveSearchProgress } from '../search/browser-transport';
import { startGlobalSearch, getGlobalSearch, cancelGlobalSearch } from '../search/background';
import { collectionFollowSelections, getCollection, importSearchSelection, handleCollectionPage, validateCollectionSubmission } from '../search/collection-background';
import { collectionSources } from '../search/collection';
import { createFollowRunLog, type FollowLogSelection, type FollowLogVariant } from '../domain/follow-run-log';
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
} from '../domain/taskflow-pipeline';
import { searchTmdb, type TmdbSearchInput } from '../domain/tmdb';
import { loadEmbySettings, loadSettings, settingsSummary, updateSettings } from './settings';
import { forwardPageMessage } from './page-bridge';
import { KeeplinksSessions, browserKeeplinksPorts } from './keeplinks';
import { FilecryptSessions, browserFilecryptPorts } from './filecrypt';
import { TaskFlowClient } from './taskflow-client';
import { TcsFollowClient } from './tcs-follow-client';
import { TcsFollowOutboxStore } from './tcs-follow-outbox';
import { TcsFollowOrchestrator } from './tcs-follow-orchestrator';
import {
  checkpointOutbox,
  createRemoteFollowCheckpoint,
  RemoteFollowCheckpointStore,
} from './remote-follow-checkpoint';
import {
  createTcsFollowOutbox,
  createTcsFollowOutboxFilename,
  type TcsFollowRegistrationDraft,
} from '../domain/tcs-follow-registration';
import { TmdbClient } from './tmdb-client';
import { TmdbGenreCatalog, withTmdbGenres } from './tmdb-genres';
import { EmbyClient } from './emby-client';
import type { EmbyLookupInput } from '../domain/emby';
import type { MdbListLookupInput } from '../domain/media-ratings';
import { MdbListClient } from './mdblist-client';
import { JustWatchClient, type JustWatchLookupInput } from './justwatch-client';
import { OmdbClient } from './omdb-client';
import {
  handleQuickWorkflowLogAction,
  QuickWorkflowLogStore,
  type QuickWorkflowLogStorage,
} from './quick-workflow-log';
import {
  LogDirectoryRepository,
  FollowLogHistoryReader,
  QuickWorkflowFileWriter,
} from './log-directory';
import {
  normalizeFollowHosts,
  prepareFollowVariants,
  readProcessedFollowLinks,
  sameFollowChain,
  type FollowSeasonLogContext,
} from '../domain/follow-season';
import type { ReleaseVariant } from '../domain/models';
import type { ArchiveHost } from '../domain/archive-links';
import { SubmissionRetryTracker } from '../domain/submission-retry';
import type { FollowDeliveryPath } from '../domain/tcs-follow-sources';

type Message = { target?: string; action?: string; [key: string]: unknown };

const tmdbGenres = new TmdbGenreCatalog();

let keeplinks: KeeplinksSessions | undefined;
let filecrypt: FilecryptSessions | undefined;
const logDirectory = new LogDirectoryRepository();
const followLogHistory = new FollowLogHistoryReader(logDirectory);
const followOutbox = new TcsFollowOutboxStore(logDirectory);
const followCheckpoint = new RemoteFollowCheckpointStore({
  get: (key) => chrome.storage.local.get(key),
  set: (items) => chrome.storage.local.set(items),
});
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

function requireFollowContext(value: unknown): FollowSeasonLogContext {
  if (!isRecord(value) || value.mediaKind !== 'tv'
    || !Number.isSafeInteger(value.tmdbId) || Number(value.tmdbId) <= 0
    || !Number.isSafeInteger(value.season) || Number(value.season) < 0
    || typeof value.title !== 'string' || !value.title.trim()
    || !Array.isArray(value.hosts)) {
    throw new Error('Dati Segui stagione non validi.');
  }
  const rawHosts = value.hosts as unknown[];
  const hosts = normalizeFollowHosts(rawHosts as ArchiveHost[]);
  if (!hosts.length || hosts.length !== rawHosts.length) {
    throw new Error('Host Segui stagione non validi.');
  }
  return {
    mediaKind: 'tv', tmdbId: Number(value.tmdbId), season: Number(value.season),
    hosts, title: value.title.trim(), sourceUrl: requireArticleSourceUrl(value.sourceUrl),
  };
}

function requireFollowVariants(value: unknown, season: number): ReleaseVariant[] {
  if (!Array.isArray(value) || !value.length
    || value.some((variant) => !isRecord(variant) || variant.season !== season)) {
    throw new Error('Le versioni Segui devono appartenere a una sola stagione.');
  }
  return value as ReleaseVariant[];
}

function requireQuickWorkflowFollow(message: Message): FollowSeasonLogContext | undefined {
  if (message.follow === undefined) return undefined;
  const follow = requireFollowContext(message.follow);
  if (follow.sourceUrl !== requireArticleSourceUrl(message.sourceUrl)) {
    throw new Error('L’articolo Segui non corrisponde all’articolo Quick Workflow.');
  }
  const variants = requireFollowVariants(message.variants, follow.season);
  if (!message.autodownload) {
    throw new Error('Segui stagione richiede Autodownload e l’avvio del workflow.');
  }
  const quickHosts = Array.isArray(message.hosts)
    ? normalizeFollowHosts(message.hosts as ArchiveHost[]) : [];
  if (!Array.isArray(message.hosts) || quickHosts.length !== message.hosts.length
    || !sameFollowChain(follow, { ...follow, hosts: quickHosts })) {
    throw new Error('Gli host Segui non corrispondono agli host Quick Workflow.');
  }
  const workflow = isRecord(message.workflow) ? message.workflow : null;
  const metadata = workflow && isRecord(workflow.metadata) ? workflow.metadata : null;
  if (!metadata || metadata.mode !== 'validated' || metadata.mediaKind !== 'tv'
    || metadata.id !== follow.tmdbId || !variants.length) {
    throw new Error('Segui stagione richiede una serie TMDB validata.');
  }
  return follow;
}

interface RemoteFollowPreparation {
  registrationId: string;
  draft: Omit<TcsFollowRegistrationDraft, 'workflowId' | 'startAttempt' | 'tcs'>;
  context: FollowSeasonLogContext;
}

function requireRemoteFollow(
  value: unknown,
  sourceUrl: string,
  variants: unknown,
  hosts: unknown,
): RemoteFollowPreparation | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value) || typeof value.registrationId !== 'string'
    || !Array.isArray(variants) || !Array.isArray(hosts)) {
    throw new Error('Dati TCS Follow remoto non validi.');
  }
  const selectedHosts = normalizeFollowHosts(hosts as ArchiveHost[]);
  if (!selectedHosts.length || selectedHosts.length !== hosts.length) {
    throw new Error('Host TCS Follow remoto non validi.');
  }
  const submission = buildSubmissionBatch(variants as SubmissionVariant[], selectedHosts, true);
  const candidate = createTcsFollowOutbox({
    registrationId: value.registrationId,
    pairedLogFileName: 'remote-follow.json',
    draft: {
      workflowId: 'pending-workflow',
      sources: value.sources as never,
      selection: value.selection as never,
      submittedLinks: submission.packages.flatMap(entry => entry.links),
      show: value.show as never,
      tcs: {},
    },
  });
  if (candidate.draft.show.season <= 0) throw new Error('TCS Follow remoto esclude gli speciali.');
  const selectionHosts = normalizeFollowHosts(candidate.draft.selection.hosts as ArchiveHost[]);
  if (selectionHosts.length !== selectedHosts.length
    || selectionHosts.some((host, index) => host !== selectedHosts[index])) {
    throw new Error('Gli host TCS Follow non corrispondono al Quick Workflow.');
  }
  const packages = new Map((variants as SubmissionVariant[])
    .map(variant => [variant.key, variant.packageName.trim()]));
  if (candidate.draft.selection.versions.length !== packages.size
    || candidate.draft.selection.versions.some(version =>
      packages.get(version.key) !== version.packageName)) {
    throw new Error('Le versioni TCS Follow non corrispondono al Quick Workflow.');
  }
  const qualities = new Set(candidate.draft.selection.versions.map(version => version.quality));
  const sourceVersions = new Set(candidate.draft.sources.flatMap(source => source.versions
    .map(version => `${source.sourceId}:${version.sourceVariantKey}`)));
  if (qualities.size !== candidate.draft.selection.versions.length
    || candidate.draft.selection.versions.some(version =>
      !sourceVersions.has(`${version.sourceId}:${version.sourceVariantKey}`))
    || (variants as Array<SubmissionVariant & { season?: number }>).some(variant =>
      variant.season !== candidate.draft.show.season)) {
    throw new Error('Provenienza o qualità TCS Follow non coerente.');
  }
  return {
    registrationId: candidate.registrationId,
    draft: {
      sources: candidate.draft.sources,
      selection: candidate.draft.selection,
      submittedLinks: candidate.draft.submittedLinks,
      show: candidate.draft.show,
    },
    context: {
      mediaKind: 'tv', tmdbId: candidate.draft.show.tmdbId,
      season: candidate.draft.show.season, hosts: selectedHosts,
      title: candidate.draft.show.title, sourceUrl,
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
    if (action !== 'prepare' && action !== 'refresh' && action !== 'submit' && action !== 'cancel') {
      throw new Error('Azione Keeplinks non valida.');
    }
    keeplinks ??= new KeeplinksSessions(browserKeeplinksPorts());
    return keeplinks.run(sender.tab?.id, message.url, action,
      typeof message.code === 'string' ? message.code : undefined);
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
      if (isRecord(value) && ['direct','keeplinks','filecrypt'].includes(String(value.type))
        && typeof value.entryUrl === 'string' && typeof value.lastUnlockedUrl === 'string') {
        resolved.set(key, value as unknown as FollowDeliveryPath);
      }
    }
    return collectionFollowSelections(await getCollection(message.collectionId), message.variants as ReleaseVariant[], resolved);
  }
  if (message.action === 'taskflow.follow.pending') {
    const checkpoints = await followCheckpoint.listPending();
    let outboxes: Awaited<ReturnType<typeof followOutbox.listPending>> = [];
    try { outboxes = await followOutbox.listPending(); }
    catch (reason) { if (checkpoints.length === 0) throw reason; }
    const outboxRegistrations = new Set(outboxes.map(entry => entry.document.registrationId));
    const unmatchedCheckpoints = checkpoints
      .filter(entry => entry.registrationId === null || !outboxRegistrations.has(entry.registrationId));
    return [...outboxes, ...unmatchedCheckpoints];
  }
  if (message.action === 'taskflow.follow.retryPreparation') {
    if (typeof message.registrationId !== 'string' || typeof message.fileName !== 'string') {
      throw new Error('Seleziona un checkpoint TCS Follow valido.');
    }
    const settings = await loadSettings();
    const checkpoint = await followCheckpoint.read(message.registrationId, message.fileName);
    const orchestrator = new TcsFollowOrchestrator(
      followOutbox,
      new TaskFlowClient(settings.taskflowBaseUrl, settings.taskflowToken),
      new TcsFollowClient(settings.tcsFollowBaseUrl, settings.tcsFollowToken),
    );
    const document = await orchestrator.retryPreparation(checkpointOutbox(checkpoint));
    await followCheckpoint.remove(checkpoint.registrationId);
    return document;
  }
  if (message.action === 'taskflow.follow.retryStart'
    || message.action === 'taskflow.follow.retryRegistration'
    || message.action === 'taskflow.follow.register') {
    if (typeof message.fileName !== 'string' || !message.fileName.endsWith('.tcs.json')) {
      throw new Error('Seleziona un’outbox TCS Follow valida.');
    }
    const settings = await loadSettings();
    const orchestrator = new TcsFollowOrchestrator(
      followOutbox,
      new TaskFlowClient(settings.taskflowBaseUrl, settings.taskflowToken),
      new TcsFollowClient(settings.tcsFollowBaseUrl, settings.tcsFollowToken),
    );
    if (message.action === 'taskflow.follow.retryStart') {
      return orchestrator.retryStart(message.fileName);
    }
    if (message.action === 'taskflow.follow.retryRegistration') {
      return orchestrator.retryRegistration(message.fileName);
    }
    return orchestrator.registerStarted(
      message.fileName,
      typeof message.startedAt === 'string' ? message.startedAt : undefined,
    );
  }
  if (message.action === 'taskflow.followSeason.prepare') {
    const follow = requireFollowContext(message.follow);
    const variants = requireFollowVariants(message.variants, follow.season);
    const history = await followLogHistory.read(follow);
    const processed = readProcessedFollowLinks(history.documents);
    return {
      ...prepareFollowVariants(variants, follow.hosts, processed),
      matchedFiles: history.matchedFiles,
      historicalHosts: history.historicalHosts,
    };
  }
  if (message.action === 'settings.get') return settingsSummary();
  if (message.action === 'settings.save') {
    return updateSettings(message.settings && typeof message.settings === 'object'
      ? message.settings as Record<string, unknown> : {});
  }
  if (message.action === 'settings.taskflowToken') {
    const settings = await loadSettings();
    if (!settings.taskflowToken) throw new Error('Token TaskFlow non configurato.');
    return { token: settings.taskflowToken, baseUrl: settings.taskflowBaseUrl };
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
        throw new Error('TCS Follow remoto richiede Autodownload e la serie TMDB validata.');
      }
    }
    const follow = remoteFollow?.context ?? requireQuickWorkflowFollow(message);
    let sources: ReturnType<typeof collectionSources> | undefined;
    if (typeof message.collectionId === 'string') {
      if (follow && !remoteFollow) throw new Error('Segui stagione non è disponibile per raccolte multisorgente.');
      sources = await validateCollectionSubmission(message.collectionId, message.variants, message.hosts);
    }
    let followHistoryError: unknown;
    if (follow && !remoteFollow) {
      try { await followLogHistory.read(follow); }
      catch (reason) { followHistoryError = reason; }
    }
    let logRunId: string | null = null;
    const workflowName = message.workflow !== null && typeof message.workflow === 'object'
      && typeof (message.workflow as Record<string, unknown>).workflowName === 'string'
      ? (message.workflow as Record<string, unknown>).workflowName as string
      : 'Quick Workflow';
    try {
      const followRun = follow ? createFollowRunLog(follow, {
        variants: message.variants as FollowLogVariant[], workflow: message.workflow as never,
        ...(isRecord(message.followSelection) && Array.isArray(message.followSelection.variants)
          ? { selection: message.followSelection as unknown as FollowLogSelection } : {}),
      }) : undefined;
      logRunId = await quickWorkflowLog.start(
        workflowName, sourceUrl, follow, followRun, sources, remoteFollow?.registrationId,
      );
      if (remoteFollow) await quickWorkflowLog.persistHistory(logRunId);
    }
    catch (reason) {
      if (remoteFollow) throw reason;
      /* Diagnostics must never interrupt ordinary Quick Workflow. */
    }
    const appendLog = async (event: Parameters<typeof quickWorkflowLog.append>[0]) => {
      if (!logRunId) return;
      try { await quickWorkflowLog.append(event, logRunId); }
      catch { /* Diagnostics must never replace the TaskFlow result. */ }
    };
    let pipelineStarted = false;
    try {
      if (followHistoryError) throw followHistoryError;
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
      const taskflow = new TaskFlowClient(settings.taskflowBaseUrl, settings.taskflowToken);
      const orchestrator = remoteFollow ? new TcsFollowOrchestrator(
        followOutbox,
        taskflow,
        new TcsFollowClient(settings.tcsFollowBaseUrl, settings.tcsFollowToken),
      ) : null;
      const integrationId = await taskflow.discoverJDownloaderIntegration();
      pipelineStarted = true;
      let outboxFileName: string | null = null;
      let outboxPrepared = false;
      let checkpointMarker: {
        state: 'preparation_pending'; registrationId: string; fileName: string; workflowId: string;
      } | null = null;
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
        ...(remoteFollow && orchestrator && logRunId ? {
          beforeStart: async ({ workflowId }: { workflowId: string }) => {
            const log = await quickWorkflowLog.persistHistory(logRunId!);
            const document = createTcsFollowOutbox({
              registrationId: remoteFollow.registrationId,
              pairedLogFileName: log.fileName,
              draft: {
                workflowId,
                ...remoteFollow.draft,
                tcs: settings.tcsFollowCollaborator
                  ? { collaborator: settings.tcsFollowCollaborator } : {},
              },
            });
            outboxFileName = createTcsFollowOutboxFilename(log.fileName);
            const checkpoint = createRemoteFollowCheckpoint(document);
            await followCheckpoint.save(checkpoint);
            checkpointMarker = {
              state: 'preparation_pending', registrationId: checkpoint.registrationId,
              fileName: outboxFileName, workflowId,
            };
            try {
              await orchestrator.prepareForStart(document);
              outboxPrepared = true;
              try { await followCheckpoint.remove(checkpoint.registrationId); }
              catch { /* The complete outbox is now authoritative and retry cleanup is idempotent. */ }
            } catch {
              throw new Error('Preparazione TCS Follow incompleta. Usa Riprova preparazione Follow.');
            }
          },
        } : {}),
      });
      if (!remoteFollow || !orchestrator) return result;
      if (!outboxFileName || !outboxPrepared) {
        return checkpointMarker ? { ...result, followCheckpoint: checkpointMarker } : result;
      }
      if (result.startError) {
        const document = await orchestrator.recordStartFailure(outboxFileName, result.startError);
        try { await followCheckpoint.remove(document.registrationId); } catch { /* Outbox is durable. */ }
        return { ...result, followOutbox: { fileName: outboxFileName, document } };
      }
      await quickWorkflowLog.persistHistory(logRunId!);
      const startedAt = typeof result.startedWorkflow?.started_at === 'string'
        ? result.startedWorkflow.started_at : new Date().toISOString();
      const document = await orchestrator.registerStarted(outboxFileName, startedAt);
      try { await followCheckpoint.remove(document.registrationId); } catch { /* Registered outbox is durable. */ }
      return { ...result, followOutbox: { fileName: outboxFileName, document } };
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
  if (message.action === 'taskflow.follow.capabilities') {
    return new TcsFollowClient(settings.tcsFollowBaseUrl, settings.tcsFollowToken).capabilities();
  }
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
