import {
  normalizeFollowSourceUrl,
  type FollowDeliveryPath,
  type FollowSource,
} from './tcs-follow-sources';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH = /^[0-9a-f]{64}$/;
const OUTBOX_STATES = [
  'awaiting_start', 'start_uncertain', 'start_failed', 'pending',
  'registered', 'conflict', 'manual_action_required',
] as const;

export type TcsFollowOutboxState = typeof OUTBOX_STATES[number];

export interface TcsFollowStartAttempt {
  status: 'requested';
  requestedAt: string;
}

export interface TcsFollowAttempt {
  timestamp: string;
  outcome: string;
  httpStatus?: number;
  errorCode?: string;
}

export interface TcsFollowSelectionDraft extends Record<string, unknown> {
  hosts: string[];
  versions: TcsFollowSelectionVersionDraft[];
}

export interface TcsFollowSelectionVersionDraft extends Record<string, unknown> {
  key: string;
  sourceId: string;
  sourceVariantKey: string;
  quality: '1080p' | '2160p';
  packageName: string;
  technical?: Record<string, unknown>;
}

export interface TcsFollowShowDraft extends Record<string, unknown> {
  tmdbId: number;
  traktId?: number;
  title: string;
  season: number;
}

export interface TcsFollowServiceDraft extends Record<string, unknown> {
  collaborator?: string;
}

export interface TcsFollowRegistrationDraft {
  workflowId: string;
  sources: FollowSource[];
  selection: TcsFollowSelectionDraft;
  submittedLinks: string[];
  startAttempt: TcsFollowStartAttempt | null;
  show: TcsFollowShowDraft;
  tcs: TcsFollowServiceDraft;
}

export interface TcsFollowOutbox {
  schemaVersion: 1;
  kind: 'tcs-follow-registration';
  registrationId: string;
  pairedLogFileName: string;
  state: TcsFollowOutboxState;
  draft: TcsFollowRegistrationDraft;
  attempts: TcsFollowAttempt[];
  request: TcsFollowRegistrationRequest | null;
}

export interface TcsFollowRegistrationRequest {
  schemaVersion: 2;
  registrationId: string;
  pairedLogFileName: string;
  show: TcsFollowShowDraft;
  tcs: TcsFollowServiceDraft;
  sources: FollowSource[];
  selection: TcsFollowSelectionDraft;
  workflowId: string;
  rarLinks: string[];
  startedAt: string;
}

export interface CreateTcsFollowOutboxInput {
  registrationId: string;
  pairedLogFileName: string;
  draft: Omit<TcsFollowRegistrationDraft, 'startAttempt'>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64
    && Number.isFinite(Date.parse(value));
}

function opaqueId(value: unknown): value is string {
  return typeof value === 'string' && value.trim() === value && value.length > 0
    && value.length <= 512 && !/[\u0000-\u001f\u007f]/.test(value);
}

function validatePath(value: unknown, articleUrl: string): value is FollowDeliveryPath {
  if (!isRecord(value) || Object.keys(value).sort().join(',') !== 'entryUrl,lastUnlockedUrl,type'
    || !['direct', 'keeplinks', 'filecrypt'].includes(String(value.type))) return false;
  let entryUrl: string;
  let landingUrl: string;
  try {
    entryUrl = normalizeFollowSourceUrl(value.entryUrl);
    landingUrl = normalizeFollowSourceUrl(value.lastUnlockedUrl);
  } catch { return false; }
  return value.type === 'direct'
    ? entryUrl === articleUrl && landingUrl === articleUrl
    : landingUrl !== articleUrl;
}

function validateSources(value: unknown): value is FollowSource[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every(source => {
    if (!isRecord(source) || Object.keys(source).sort().join(',') !== 'articleUrl,siteId,sourceId,versions'
      || typeof source.sourceId !== 'string' || !HASH.test(source.sourceId)
      || !opaqueId(source.siteId) || !Array.isArray(source.versions) || source.versions.length === 0) return false;
    let articleUrl: string;
    try { articleUrl = normalizeFollowSourceUrl(source.articleUrl); } catch { return false; }
    return source.versions.every(version => isRecord(version)
      && Object.keys(version).sort().join(',') === 'deliveryPaths,sourceVariantKey'
      && opaqueId(version.sourceVariantKey)
      && Array.isArray(version.deliveryPaths) && version.deliveryPaths.length === 1
      && validatePath(version.deliveryPaths[0], articleUrl));
  });
}

function validateSelection(value: unknown): value is TcsFollowSelectionDraft {
  return isRecord(value)
    && Object.keys(value).sort().join(',') === 'hosts,versions'
    && Array.isArray(value.hosts) && value.hosts.length > 0
    && value.hosts.every(host => opaqueId(host))
    && Array.isArray(value.versions) && value.versions.length > 0
    && value.versions.every(version => {
      if (!isRecord(version)) return false;
      const allowed = new Set(['key', 'sourceId', 'sourceVariantKey', 'quality', 'packageName', 'technical']);
      if (Object.keys(version).some(key => !allowed.has(key))
        || !opaqueId(version.key) || typeof version.sourceId !== 'string' || !HASH.test(version.sourceId)
        || !opaqueId(version.sourceVariantKey) || !['1080p', '2160p'].includes(String(version.quality))
        || !opaqueId(version.packageName)) return false;
      if (version.technical === undefined) return true;
      if (!isRecord(version.technical)) return false;
      const technical = version.technical;
      const technicalKeys = new Set(['resolution', 'codec', 'sourceFamily', 'hdr']);
      return Object.keys(technical).every(key => technicalKeys.has(key))
        && (technical.resolution === undefined || technical.resolution === null
          || Number.isFinite(technical.resolution))
        && ['codec', 'sourceFamily', 'hdr'].every(key => technical[key] === undefined
          || technical[key] === null || typeof technical[key] === 'string');
    });
}

function validateShow(value: unknown): value is TcsFollowShowDraft {
  if (!isRecord(value)) return false;
  const allowed = new Set(['tmdbId', 'traktId', 'title', 'season']);
  return Object.keys(value).every(key => allowed.has(key))
    && Number.isInteger(value.tmdbId) && Number(value.tmdbId) > 0
    && (value.traktId === undefined || (Number.isInteger(value.traktId) && Number(value.traktId) > 0))
    && opaqueId(value.title)
    && Number.isInteger(value.season) && Number(value.season) > 0;
}

function validateService(value: unknown): value is TcsFollowServiceDraft {
  return isRecord(value) && Object.keys(value).every(key => key === 'collaborator')
    && (value.collaborator === undefined || (typeof value.collaborator === 'string'
      && value.collaborator.trim() === value.collaborator && value.collaborator.length <= 256));
}

function validateSubmittedLinks(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every(link => {
    if (typeof link !== 'string') return false;
    try {
      const url = new URL(link);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  });
}

function validateStartAttempt(value: unknown): value is TcsFollowStartAttempt | null {
  if (value === null) return true;
  return isRecord(value) && Object.keys(value).sort().join(',') === 'requestedAt,status'
    && value.status === 'requested' && isIsoTimestamp(value.requestedAt);
}

function validateAttempt(value: unknown): value is TcsFollowAttempt {
  if (!isRecord(value)) return false;
  const allowed = new Set(['timestamp', 'outcome', 'httpStatus', 'errorCode']);
  if (Object.keys(value).some(key => !allowed.has(key))) return false;
  return isIsoTimestamp(value.timestamp) && opaqueId(value.outcome)
    && (value.httpStatus === undefined || (Number.isInteger(value.httpStatus) && Number(value.httpStatus) >= 100 && Number(value.httpStatus) <= 599))
    && (value.errorCode === undefined || opaqueId(value.errorCode));
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (isRecord(value)) return `{${Object.keys(value).sort()
    .map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

function validateRequest(
  value: unknown,
  registrationId: string,
  pairedLogFileName: string,
  draft: TcsFollowRegistrationDraft,
): value is TcsFollowRegistrationRequest {
  if (!isRecord(value)) return false;
  const allowed = new Set([
    'schemaVersion', 'registrationId', 'pairedLogFileName', 'show', 'tcs',
    'sources', 'selection', 'workflowId', 'rarLinks', 'startedAt',
  ]);
  return Object.keys(value).every(key => allowed.has(key))
    && value.schemaVersion === 2
    && value.registrationId === registrationId
    && value.pairedLogFileName === pairedLogFileName
    && value.workflowId === draft.workflowId
    && validateShow(value.show) && validateService(value.tcs)
    && validateSources(value.sources) && validateSelection(value.selection)
    && validateSubmittedLinks(value.rarLinks) && isIsoTimestamp(value.startedAt)
    && canonicalJson(value.show) === canonicalJson(draft.show)
    && canonicalJson(value.tcs) === canonicalJson(draft.tcs)
    && canonicalJson(value.sources) === canonicalJson(draft.sources)
    && canonicalJson(value.selection) === canonicalJson(draft.selection)
    && canonicalJson(value.rarLinks) === canonicalJson(draft.submittedLinks);
}

function validateDraft(value: unknown): value is TcsFollowRegistrationDraft {
  if (!isRecord(value)) return false;
  const allowed = new Set(['workflowId', 'sources', 'selection', 'submittedLinks', 'startAttempt', 'show', 'tcs']);
  return Object.keys(value).every(key => allowed.has(key)) && opaqueId(value.workflowId)
    && validateSources(value.sources) && validateSelection(value.selection)
    && validateSubmittedLinks(value.submittedLinks)
    && validateStartAttempt(value.startAttempt)
    && validateShow(value.show) && validateService(value.tcs);
}

export function createTcsFollowOutboxFilename(pairedLogFileName: string): string {
  if (typeof pairedLogFileName !== 'string' || pairedLogFileName.length > 255
    || pairedLogFileName.includes('/') || pairedLogFileName.includes('\\')
    || !pairedLogFileName.endsWith('.json') || pairedLogFileName.endsWith('.tcs.json')
    || pairedLogFileName === '.json' || pairedLogFileName === '..json') {
    throw new Error('Il nome del log associato non è valido.');
  }
  return `${pairedLogFileName.slice(0, -5)}.tcs.json`;
}

export function parseTcsFollowOutbox(value: unknown): TcsFollowOutbox {
  const allowed = new Set([
    'schemaVersion', 'kind', 'registrationId', 'pairedLogFileName',
    'state', 'draft', 'attempts', 'request',
  ]);
  if (!isRecord(value) || Object.keys(value).some(key => !allowed.has(key))
    || value.schemaVersion !== 1 || value.kind !== 'tcs-follow-registration'
    || typeof value.registrationId !== 'string' || !UUID.test(value.registrationId)
    || typeof value.pairedLogFileName !== 'string') {
    throw new Error('Outbox TCS non valida.');
  }
  createTcsFollowOutboxFilename(value.pairedLogFileName);
  if (!OUTBOX_STATES.includes(value.state as TcsFollowOutboxState)) {
    throw new Error('Stato outbox TCS non valido.');
  }
  if (!validateDraft(value.draft)) throw new Error('Draft outbox TCS non valido.');
  if (!Array.isArray(value.attempts) || !value.attempts.every(validateAttempt)) {
    throw new Error('Tentativo outbox TCS non valido.');
  }
  const state = value.state as TcsFollowOutboxState;
  const draft = value.draft as TcsFollowRegistrationDraft;
  const beforeRegistration = ['awaiting_start', 'start_uncertain', 'start_failed'].includes(state);
  if (beforeRegistration && value.request !== null) {
    throw new Error('Richiesta outbox TCS incoerente con lo stato.');
  }
  if (!beforeRegistration && !validateRequest(
    value.request, value.registrationId, value.pairedLogFileName, draft,
  )) {
    throw new Error('Richiesta outbox TCS non valida o incoerente con il draft.');
  }
  if (state !== 'awaiting_start' && draft.startAttempt === null) {
    throw new Error('Stato outbox TCS incoerente con il tentativo Start.');
  }
  return value as unknown as TcsFollowOutbox;
}

export function createTcsFollowOutbox(input: CreateTcsFollowOutboxInput): TcsFollowOutbox {
  const document = {
    schemaVersion: 1 as const,
    kind: 'tcs-follow-registration' as const,
    registrationId: input.registrationId,
    pairedLogFileName: input.pairedLogFileName,
    state: 'awaiting_start' as const,
    draft: { ...input.draft, startAttempt: null },
    attempts: [],
    request: null,
  };
  return parseTcsFollowOutbox(document);
}

export function markTcsFollowStartRequested(
  document: TcsFollowOutbox,
  requestedAt: string,
): TcsFollowOutbox {
  return parseTcsFollowOutbox({
    ...document,
    draft: { ...document.draft, startAttempt: { status: 'requested', requestedAt } },
  });
}

export function markTcsFollowRegistrationPending(
  document: TcsFollowOutbox,
  startedAt: string,
): TcsFollowOutbox {
  const withAttempt = document.draft.startAttempt === null
    ? markTcsFollowStartRequested(document, startedAt) : document;
  const request: TcsFollowRegistrationRequest = {
    schemaVersion: 2,
    registrationId: withAttempt.registrationId,
    pairedLogFileName: withAttempt.pairedLogFileName,
    show: withAttempt.draft.show,
    tcs: withAttempt.draft.tcs,
    sources: withAttempt.draft.sources,
    selection: withAttempt.draft.selection,
    workflowId: withAttempt.draft.workflowId,
    rarLinks: withAttempt.draft.submittedLinks,
    startedAt,
  };
  return parseTcsFollowOutbox({ ...withAttempt, state: 'pending', request });
}
