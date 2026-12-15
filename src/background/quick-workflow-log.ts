import { advanceFollowRunLog, type FollowRunLog } from '../domain/follow-run-log';
import { requireArticleSourceUrl } from '../domain/workflow-source';
import type { QuickWorkflowLogEvent } from '../domain/taskflow-pipeline';
import type { TcsFollowRegistration } from '../domain/tcs-follow-registration';
import { createWorkflowLogFilename } from './log-directory';
import {
  createFollowLogFilename,
  type FollowSeasonLogContext,
} from '../domain/follow-season';

export interface QuickWorkflowLogStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface QuickWorkflowLogEntry extends QuickWorkflowLogEvent {
  timestamp: string;
}

export interface QuickWorkflowLogDocument {
  runId: string;
  workflowName: string;
  sourceUrl: string;
  sources?: Array<{ key: string; siteId: string; articleUrl: string; sourceVariantKey: string }>;
  follow?: FollowSeasonLogContext;
  followRun?: FollowRunLog;
  followRegistration?: {
    recordedAt: string;
    request: TcsFollowRegistration;
    response: {
      rootWorkflowId: string;
      created: boolean;
      followEnabled: boolean;
      status: string;
      lastError: { phase: string; detail: string } | null;
    };
  };
  fileName: string;
  startedAt: string;
  updatedAt: string;
  entries: QuickWorkflowLogEntry[];
}

export interface QuickWorkflowLogHistory {
  write(document: QuickWorkflowLogDocument): Promise<unknown>;
}

const STORAGE_KEY = 'jspider.quickWorkflowLog';

function serializable(value: unknown): unknown {
  const seen = new WeakSet<object>();
  const json = JSON.stringify(value, (_key, candidate: unknown) => {
    if (typeof candidate === 'bigint') return candidate.toString();
    if (candidate !== null && typeof candidate === 'object') {
      if (seen.has(candidate)) return '[Circular]';
      seen.add(candidate);
    }
    return candidate;
  });
  return json === undefined ? null : JSON.parse(json) as unknown;
}

function isDocument(value: unknown): value is QuickWorkflowLogDocument {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Partial<QuickWorkflowLogDocument>;
  return typeof candidate.startedAt === 'string'
    && typeof candidate.updatedAt === 'string'
    && typeof candidate.runId === 'string'
    && typeof candidate.workflowName === 'string'
    && typeof candidate.sourceUrl === 'string' && candidate.sourceUrl.length > 0
    && typeof candidate.fileName === 'string'
    && Array.isArray(candidate.entries);
}

export class QuickWorkflowLogStore {
  private operations: Promise<void> = Promise.resolve();
  private historyOperations: Promise<void> = Promise.resolve();
  private readonly runs = new Map<string, QuickWorkflowLogDocument>();
  private latestRunId: string | null = null;

  constructor(
    private readonly storage: QuickWorkflowLogStorage,
    private readonly now: () => string = () => new Date().toISOString(),
    private readonly createRunId: () => string = () => crypto.randomUUID(),
    private readonly history?: QuickWorkflowLogHistory,
  ) {}

  private mirror(document: QuickWorkflowLogDocument): void {
    if (!this.history) return;
    this.historyOperations = this.historyOperations
      .then(() => this.history!.write(document))
      .then(() => undefined)
      .catch(() => undefined);
  }

  async flushHistory(maxWaitMs = 500): Promise<void> {
    if (!this.history) return;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, maxWaitMs);
      void this.historyOperations.finally(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  private serialize<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.operations.then(operation, operation);
    this.operations = result.then(() => undefined, () => undefined);
    return result;
  }

  private async readDirect(): Promise<QuickWorkflowLogDocument | null> {
    const result = await this.storage.get(STORAGE_KEY);
    const document = result[STORAGE_KEY];
    if (isDocument(document)) return document;
    if (document !== undefined) await this.storage.remove(STORAGE_KEY);
    return null;
  }

  start(workflowName: string, articleUrl: string, follow?: FollowSeasonLogContext, followRun?: FollowRunLog, sources?: QuickWorkflowLogDocument['sources'], suppliedRunId?: string): Promise<string> {
    const sourceUrl = requireArticleSourceUrl(articleUrl);
    if (follow && requireArticleSourceUrl(follow.sourceUrl) !== sourceUrl) {
      throw new Error('L’articolo Segui non corrisponde all’articolo Quick Workflow.');
    }
    const runId = suppliedRunId ?? this.createRunId();
    if (!runId || runId.trim() !== runId || /[\u0000-\u001f\u007f]/.test(runId)) {
      throw new Error('Identificatore log Quick Workflow non valido.');
    }
    return this.serialize(async () => {
      const timestamp = this.now();
      const document: QuickWorkflowLogDocument = {
        runId,
        workflowName,
        sourceUrl,
        ...(sources ? { sources: serializable(sources) as NonNullable<QuickWorkflowLogDocument['sources']> } : {}),
        ...(follow ? { follow: serializable({ ...follow, sourceUrl }) as FollowSeasonLogContext } : {}),
        fileName: follow
          ? createFollowLogFilename(follow, timestamp)
          : createWorkflowLogFilename(workflowName, timestamp),
        ...(follow && followRun ? { followRun: serializable(followRun) as FollowRunLog } : {}),
        startedAt: timestamp,
        updatedAt: timestamp,
        entries: [],
      };
      this.runs.set(runId, document);
      this.latestRunId = runId;
      try { await this.storage.set({ [STORAGE_KEY]: document }); }
      catch { /* File history can continue even when extension storage is unavailable. */ }
      this.mirror(document);
      return runId;
    });
  }

  async persistHistory(runId: string): Promise<QuickWorkflowLogDocument> {
    await this.operations;
    const document = this.runs.get(runId);
    if (!document) throw new Error('Log Quick Workflow non trovato.');
    if (!this.history) throw new Error('Configura la cartella log per usare TCS Follow.');
    const persisted = await this.history.write(document);
    if (persisted !== true) {
      throw new Error('Persistenza del log TCS Follow non riuscita.');
    }
    return document;
  }

  append(event: QuickWorkflowLogEvent, runId?: string): Promise<void> {
    return this.serialize(async () => {
      const timestamp = this.now();
      const targetRunId = runId ?? this.latestRunId;
      if (!targetRunId) return;
      const current = this.runs.get(targetRunId)
        ?? (this.latestRunId === targetRunId ? await this.readDirect() : null);
      if (!current || current.runId !== targetRunId) return;
      const entry: QuickWorkflowLogEntry = {
        timestamp,
        phase: event.phase,
        kind: event.kind,
        payload: serializable(event.payload),
        ...(event.metadata ? { metadata: serializable(event.metadata) as Record<string, unknown> } : {}),
      };
      const document: QuickWorkflowLogDocument = {
        ...current,
        updatedAt: timestamp,
        entries: [...current.entries, entry],
        ...(current.followRun ? { followRun: advanceFollowRunLog(current.followRun, entry, timestamp) } : {}),
      };
      this.runs.set(targetRunId, document);
      if (this.latestRunId === targetRunId) {
        try { await this.storage.set({ [STORAGE_KEY]: document }); }
        catch { /* File history remains available independently. */ }
      }
      this.mirror(document);
    });
  }

  recordFollowRegistration(
    runId: string,
    request: TcsFollowRegistration,
    response: NonNullable<QuickWorkflowLogDocument['followRegistration']>['response'],
  ): Promise<void> {
    return this.serialize(async () => {
      const current = this.runs.get(runId)
        ?? (this.latestRunId === runId ? await this.readDirect() : null);
      if (!current || current.runId !== runId) return;
      const timestamp = this.now();
      const document: QuickWorkflowLogDocument = {
        ...current,
        updatedAt: timestamp,
        followRegistration: serializable({
          recordedAt: timestamp, request, response,
        }) as NonNullable<QuickWorkflowLogDocument['followRegistration']>,
      };
      this.runs.set(runId, document);
      if (this.latestRunId === runId) {
        try { await this.storage.set({ [STORAGE_KEY]: document }); }
        catch { /* File history remains available independently. */ }
      }
      this.mirror(document);
    });
  }

  async read(): Promise<QuickWorkflowLogDocument | null> {
    await this.operations;
    return this.readDirect();
  }

  clear(): Promise<void> {
    return this.serialize(async () => {
      this.latestRunId = null;
      await this.storage.remove(STORAGE_KEY);
    });
  }
}

export async function handleQuickWorkflowLogAction(
  action: string | undefined,
  store: QuickWorkflowLogStore,
): Promise<unknown> {
  if (action === 'taskflow.quickWorkflowLog.get') return store.read();
  if (action === 'taskflow.quickWorkflowLog.clear') {
    await store.clear();
    return { cleared: true };
  }
  return undefined;
}
