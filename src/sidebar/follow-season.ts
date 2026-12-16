import type { ArchiveHost } from '../domain/archive-links';
import type { CreateMode } from '../domain/create-mode';
import type { ReleaseVariant } from '../domain/models';
import type { WorkflowMetadata } from '../domain/taskflow-contract';
import {
  createFollowSources,
  type FollowSourceSelection,
} from '../domain/tcs-follow-sources';

export interface FollowAvailabilityInput {
  metadata: WorkflowMetadata | null;
  variants: readonly Pick<ReleaseVariant, 'key' | 'packageName' | 'season' | 'technical'>[];
  hosts: readonly ArchiveHost[];
  createMode: CreateMode;
  autodownload: boolean;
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
  return { available: true, season: seasons[0]! };
}

export interface BuildRemoteFollowPreparationInput {
  metadata: Extract<WorkflowMetadata, {mode: 'validated'}>;
  title: string;
  year: number;
  season: number;
  variants: readonly ReleaseVariant[];
  hosts: readonly ArchiveHost[];
  selections: readonly FollowSourceSelection[];
}

export interface RemoteFollowPreparation {
  sources: Awaited<ReturnType<typeof createFollowSources>>;
  selection: {
    hosts: ArchiveHost[];
    versions: Array<{
      key: string;
      sourceId: string;
      sourceVariantKey: string;
      quality: '1080p' | '2160p';
      videoCodec: 'AVC/H.264' | 'HEVC/H.265';
      packageName: string;
      technical: {resolution: number; codec: string; hdr: string};
    }>;
  };
  show: {tmdbId: number; title: string; year: number; season: number};
}

export async function buildRemoteFollowPreparation(
  input: BuildRemoteFollowPreparationInput,
): Promise<RemoteFollowPreparation> {
  const sources = await createFollowSources(input.selections);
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
    const codec = variant.technical.codec.toLowerCase();
    const videoCodec = codec.includes('hevc') || codec.includes('h.265') || codec.includes('h265') || codec.includes('x265')
      ? 'HEVC/H.265' as const
      : codec.includes('avc') || codec.includes('h.264') || codec.includes('h264') || codec.includes('x264')
        ? 'AVC/H.264' as const
        : null;
    if (!videoCodec) throw new Error('Codec video Follow non supportato.');
    return {
      key: variant.key,
      sourceId: source.sourceId,
      sourceVariantKey: selection.sourceVariantKey,
      quality: selection.quality,
      videoCodec,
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
    sources,
    selection: {hosts: [...input.hosts], versions},
    show: {tmdbId: input.metadata.id, title: input.title.trim(), year: input.year, season: input.season},
  };
}
