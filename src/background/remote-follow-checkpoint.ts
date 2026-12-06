import {
  createTcsFollowOutbox,
  createTcsFollowOutboxFilename,
  type TcsFollowOutbox,
  type TcsFollowRegistrationDraft,
} from '../domain/tcs-follow-registration';

const STORAGE_KEY = 'jspider.remoteFollowCheckpoints.v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface RemoteFollowCheckpoint {
  schemaVersion: 1;
  kind: 'remote-follow-preparation';
  registrationId: string;
  pairedLogFileName: string;
  workflowId: string;
  draft: Omit<TcsFollowRegistrationDraft, 'workflowId' | 'startAttempt'>;
}

export interface RemoteFollowCheckpointStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface PendingRemoteFollowCheckpoint {
  kind: 'checkpoint';
  checkpointId: string;
  registrationId: string | null;
  fileName: string | null;
  workflowId: string | null;
  state: 'preparation_pending' | 'manual_action_required';
  chain: null | {
    tmdbId: number;
    season: number;
    hosts: string[];
    qualities: string[];
    sourceVersions: Array<{sourceId: string; sourceVariantKey: string}>;
  };
}

type Container = {schemaVersion: 1; entries: Record<string, unknown>};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function container(value: unknown): Container {
  if (!isRecord(value) || Object.keys(value).sort().join(',') !== 'entries,schemaVersion'
    || value.schemaVersion !== 1 || !isRecord(value.entries)) {
    throw new Error('Checkpoint TCS Follow non validi.');
  }
  return value as Container;
}

export function parseRemoteFollowCheckpoint(value: unknown): RemoteFollowCheckpoint {
  if (!isRecord(value)
    || Object.keys(value).sort().join(',') !== 'draft,kind,pairedLogFileName,registrationId,schemaVersion,workflowId'
    || value.schemaVersion !== 1 || value.kind !== 'remote-follow-preparation'
    || typeof value.registrationId !== 'string' || !UUID.test(value.registrationId)
    || typeof value.workflowId !== 'string' || !isRecord(value.draft)) {
    throw new Error('Checkpoint TCS Follow non valido.');
  }
  const document = createTcsFollowOutbox({
    registrationId: value.registrationId,
    pairedLogFileName: value.pairedLogFileName as string,
    draft: {
      workflowId: value.workflowId,
      sources: value.draft.sources as never,
      selection: value.draft.selection as never,
      submittedLinks: value.draft.submittedLinks as never,
      show: value.draft.show as never,
      tcs: value.draft.tcs as never,
    },
  });
  if (Object.keys(value.draft).sort().join(',') !== 'selection,show,sources,submittedLinks,tcs') {
    throw new Error('Draft checkpoint TCS Follow non valido.');
  }
  return {
    schemaVersion: 1,
    kind: 'remote-follow-preparation',
    registrationId: document.registrationId,
    pairedLogFileName: document.pairedLogFileName,
    workflowId: document.draft.workflowId,
    draft: {
      sources: document.draft.sources,
      selection: document.draft.selection,
      submittedLinks: document.draft.submittedLinks,
      show: document.draft.show,
      tcs: document.draft.tcs,
    },
  };
}

export function createRemoteFollowCheckpoint(document: TcsFollowOutbox): RemoteFollowCheckpoint {
  return parseRemoteFollowCheckpoint({
    schemaVersion: 1,
    kind: 'remote-follow-preparation',
    registrationId: document.registrationId,
    pairedLogFileName: document.pairedLogFileName,
    workflowId: document.draft.workflowId,
    draft: {
      sources: document.draft.sources,
      selection: document.draft.selection,
      submittedLinks: document.draft.submittedLinks,
      show: document.draft.show,
      tcs: document.draft.tcs,
    },
  });
}

export function checkpointOutbox(checkpoint: RemoteFollowCheckpoint): TcsFollowOutbox {
  const valid = parseRemoteFollowCheckpoint(checkpoint);
  return createTcsFollowOutbox({
    registrationId: valid.registrationId,
    pairedLogFileName: valid.pairedLogFileName,
    draft: {workflowId: valid.workflowId, ...valid.draft},
  });
}

function pending(checkpoint: RemoteFollowCheckpoint): PendingRemoteFollowCheckpoint {
  return {
    kind: 'checkpoint',
    checkpointId: checkpoint.registrationId,
    registrationId: checkpoint.registrationId,
    fileName: createTcsFollowOutboxFilename(checkpoint.pairedLogFileName),
    workflowId: checkpoint.workflowId,
    state: 'preparation_pending',
    chain: {
      tmdbId: checkpoint.draft.show.tmdbId,
      season: checkpoint.draft.show.season,
      hosts: [...checkpoint.draft.selection.hosts],
      qualities: checkpoint.draft.selection.versions.map(version => version.quality),
      sourceVersions: checkpoint.draft.selection.versions.map(version => ({
        sourceId: version.sourceId, sourceVariantKey: version.sourceVariantKey,
      })),
    },
  };
}

const invalidPending = (index: number): PendingRemoteFollowCheckpoint => ({
  kind: 'checkpoint', checkpointId: `invalid-${index}`,
  registrationId: null, fileName: null, workflowId: null,
  state: 'manual_action_required', chain: null,
});

export class RemoteFollowCheckpointStore {
  constructor(private readonly storage: RemoteFollowCheckpointStorage) {}

  private async load(): Promise<Container> {
    const stored = (await this.storage.get(STORAGE_KEY))[STORAGE_KEY];
    if (stored === undefined) return {schemaVersion: 1, entries: {}};
    return container(stored);
  }

  async save(value: RemoteFollowCheckpoint): Promise<void> {
    const checkpoint = parseRemoteFollowCheckpoint(value);
    const current = await this.load();
    const existing = current.entries[checkpoint.registrationId];
    if (existing !== undefined
      && JSON.stringify(parseRemoteFollowCheckpoint(existing)) !== JSON.stringify(checkpoint)) {
      throw new Error('Checkpoint TCS Follow già esistente.');
    }
    await this.storage.set({[STORAGE_KEY]: {
      schemaVersion: 1, entries: {...current.entries, [checkpoint.registrationId]: checkpoint},
    }});
  }

  async read(registrationId: string, fileName: string): Promise<RemoteFollowCheckpoint> {
    if (!UUID.test(registrationId)) throw new Error('RegistrationId checkpoint TCS Follow non valido.');
    const checkpoint = parseRemoteFollowCheckpoint((await this.load()).entries[registrationId]);
    if (createTcsFollowOutboxFilename(checkpoint.pairedLogFileName) !== fileName) {
      throw new Error('File checkpoint TCS Follow non coerente.');
    }
    return checkpoint;
  }

  async remove(registrationId: string): Promise<void> {
    if (!UUID.test(registrationId)) throw new Error('RegistrationId checkpoint TCS Follow non valido.');
    const current = await this.load();
    const entries = {...current.entries};
    delete entries[registrationId];
    await this.storage.set({[STORAGE_KEY]: {schemaVersion: 1, entries}});
  }

  async listPending(): Promise<PendingRemoteFollowCheckpoint[]> {
    let current: Container;
    try { current = await this.load(); }
    catch { return [invalidPending(1)]; }
    const result: PendingRemoteFollowCheckpoint[] = [];
    let invalid = 0;
    for (const [key, value] of Object.entries(current.entries).sort(([left], [right]) => left.localeCompare(right))) {
      try {
        const checkpoint = parseRemoteFollowCheckpoint(value);
        if (checkpoint.registrationId !== key) throw new Error('Identità checkpoint incoerente.');
        result.push(pending(checkpoint));
      } catch { result.push(invalidPending(++invalid)); }
    }
    return result;
  }
}
