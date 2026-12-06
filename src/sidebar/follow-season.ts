import type { LogDirectoryStatus } from '../background/log-directory';
import type { ArchiveHost } from '../domain/archive-links';
import type { CreateMode } from '../domain/create-mode';
import type { ReleaseVariant } from '../domain/models';
import type { WorkflowMetadata } from '../domain/taskflow-contract';
import {
  createFollowSources,
  type FollowSourceCapabilities,
  type FollowSourceSelection,
} from '../domain/tcs-follow-sources';

export interface FollowAvailabilityInput {
  metadata: WorkflowMetadata | null;
  variants: readonly Pick<ReleaseVariant, 'key' | 'packageName' | 'season' | 'technical'>[];
  hosts: readonly ArchiveHost[];
  createMode: CreateMode;
  autodownload: boolean;
  logStatus: LogDirectoryStatus;
  tcsConfigured: boolean;
}

export type FollowAvailability = {
  available: true;
  season: number;
} | {
  available: false;
  reason: string;
};

export function resolveFollowSeasonAvailability(
  input: FollowAvailabilityInput,
): FollowAvailability {
  if (!input.tcsConfigured) {
    return { available: false, reason: 'Configura TCS Follow per seguire la stagione.' };
  }
  if (input.metadata?.mode !== 'validated' || input.metadata.mediaKind !== 'tv') {
    return { available: false, reason: 'Valida una serie con ID TMDB per usare Segui stagione.' };
  }
  const seasons = [...new Set(input.variants.map((variant) => variant.season))];
  if (!input.variants.length || seasons.length !== 1 || !Number.isSafeInteger(seasons[0])) {
    return { available: false, reason: 'Segui stagione richiede versioni di una sola stagione.' };
  }
  if (Number(seasons[0]) <= 0) {
    return { available: false, reason: 'Gli speciali non sono supportati da TCS Follow.' };
  }
  const qualities = input.variants.map(variant => variant.technical.resolution);
  const allowed = qualities.length === 1 && qualities[0] === 1080
    || qualities.length === 2 && qualities.includes(1080) && qualities.includes(2160)
      && new Set(qualities).size === 2;
  if (!allowed) {
    return { available: false, reason: 'Seleziona una release 1080p oppure una 2160p e una 1080p.' };
  }
  if (!input.hosts.length) {
    return { available: false, reason: 'Seleziona almeno un host per usare Segui stagione.' };
  }
  if (input.createMode !== 'quick') {
    return { available: false, reason: 'Segui stagione è disponibile soltanto con Quick Workflow.' };
  }
  if (!input.autodownload) {
    return { available: false, reason: 'Segui stagione richiede Autodownload attivo.' };
  }
  if (!input.logStatus.configured || !input.logStatus.name
    || !['granted', 'unknown'].includes(input.logStatus.permission)) {
    return { available: false, reason: 'Configura e autorizza la cartella log per usare Segui stagione.' };
  }
  return { available: true, season: seasons[0]! };
}

export interface BuildRemoteFollowPreparationInput {
  registrationId: string;
  metadata: Extract<WorkflowMetadata, {mode: 'validated'}>;
  title: string;
  season: number;
  variants: readonly ReleaseVariant[];
  hosts: readonly ArchiveHost[];
  selections: readonly FollowSourceSelection[];
  capabilities: FollowSourceCapabilities;
}

export interface RemoteFollowPreparation {
  registrationId: string;
  sources: Awaited<ReturnType<typeof createFollowSources>>;
  selection: {
    hosts: ArchiveHost[];
    versions: Array<{
      key: string;
      sourceId: string;
      sourceVariantKey: string;
      quality: '1080p' | '2160p';
      packageName: string;
      technical: {resolution: number; codec: string; hdr: string};
    }>;
  };
  show: {tmdbId: number; title: string; season: number};
}

export async function buildRemoteFollowPreparation(
  input: BuildRemoteFollowPreparationInput,
): Promise<RemoteFollowPreparation> {
  const sources = await createFollowSources(input.selections, input.capabilities);
  const selections = new Map(input.selections.map(selection => [selection.key, selection]));
  const versions = input.variants.map(variant => {
    const selection = selections.get(variant.key);
    if (!selection) throw new Error('Provenienza Follow mancante per una versione selezionata.');
    const source = sources.find(candidate => candidate.siteId === selection.siteId
      && candidate.articleUrl === new URL(selection.articleUrl).toString()
      && candidate.versions.some(version => version.sourceVariantKey === selection.sourceVariantKey));
    if (!source) throw new Error('Provenienza Follow non coerente.');
    const packageName = variant.packageName.trim();
    if (!packageName) throw new Error('Nome package Follow mancante.');
    return {
      key: variant.key,
      sourceId: source.sourceId,
      sourceVariantKey: selection.sourceVariantKey,
      quality: selection.quality,
      packageName,
      technical: {
        resolution: variant.technical.resolution!,
        codec: variant.technical.codec,
        hdr: variant.technical.hdr,
      },
    };
  });
  if (new Set(versions.map(version => version.packageName)).size !== versions.length) {
    throw new Error('Le qualità Follow devono avere nomi package distinti.');
  }
  return {
    registrationId: input.registrationId,
    sources,
    selection: {hosts: [...input.hosts], versions},
    show: {tmdbId: input.metadata.id, title: input.title.trim(), season: input.season},
  };
}

export type RemoteFollowOutboxAction = 'retryStart' | 'retryRegistration' | null;

export function followOutboxAction(state: string): RemoteFollowOutboxAction {
  if (['awaiting_start', 'start_failed', 'start_uncertain'].includes(state)) return 'retryStart';
  if (['pending', 'manual_action_required'].includes(state)) return 'retryRegistration';
  return null;
}

export function sameRemoteFollowChain(
  outbox: {draft?: {show?: {tmdbId?: unknown; season?: unknown}; selection?: {hosts?: unknown; versions?: unknown}; sources?: unknown}},
  current: {
    tmdbId: number;
    season: number;
    hosts: readonly ArchiveHost[];
    qualities?: readonly string[];
    sourceVersions?: readonly {sourceId: string; sourceVariantKey: string}[];
  },
): boolean {
  const hosts = outbox.draft?.selection?.hosts;
  if (!(outbox.draft?.show?.tmdbId === current.tmdbId
    && outbox.draft?.show?.season === current.season
    && Array.isArray(hosts)
    && [...hosts].sort().join('|') === [...current.hosts].sort().join('|'))) return false;
  if (current.qualities) {
    const versions=outbox.draft?.selection?.versions;
    if (!Array.isArray(versions) || versions.some(value=>value===null||typeof value!=='object')) return false;
    const qualities=versions.map(value=>(value as {quality?:unknown}).quality).filter((value):value is string=>typeof value==='string');
    if([...qualities].sort().join('|')!==[...current.qualities].sort().join('|'))return false;
  }
  if(current.sourceVersions){
    const versions=outbox.draft?.selection?.versions;
    if(!Array.isArray(versions)||versions.some(value=>value===null||typeof value!=='object'))return false;
    const sourceVersions=versions.map(value=>{
      const version=value as {sourceId?:unknown;sourceVariantKey?:unknown};
      return typeof version.sourceId==='string'&&typeof version.sourceVariantKey==='string'
        ?[version.sourceId,version.sourceVariantKey] as const:null;
    });
    if(sourceVersions.some(value=>value===null))return false;
    const canonical=(values:readonly (readonly [string,string])[])=>JSON.stringify(
      values.map(value=>JSON.stringify(value)).sort(),
    );
    const currentVersions=current.sourceVersions.map(value=>[value.sourceId,value.sourceVariantKey] as const);
    if(canonical(sourceVersions as Array<readonly [string,string]>)!==canonical(currentVersions))return false;
  }
  return true;
}
