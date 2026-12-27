import type { FollowSource } from './tcs-follow-sources';

export interface TcsFollowSelectionVersion {
  key: string;
  sourceId: string;
  sourceVariantKey: string;
  quality: '1080p' | '2160p';
  videoCodec: 'AVC/H.264' | 'HEVC/H.265';
  packageName: string;
}

export interface TcsFollowRegistrationDraft {
  show: {tmdbId: number; title: string; year: number; season: number};
  sources: FollowSource[];
  selection: {hosts: string[]; versions: TcsFollowSelectionVersion[]};
  submittedEpisodes?: number[];
  submittedLinks: string[];
}

export interface TcsFollowRegistration {
  schemaVersion: 1;
  tmdbId: number;
  seasonNumber: number;
  title: string;
  year: number;
  collaborator: string | null;
  rootWorkflowId: string;
  submittedEpisodes?: number[];
  selectedQualities: Array<'1080p' | '2160p'>;
  hosts: string[];
  versions: Array<{
    quality: '1080p' | '2160p';
    videoCodec: 'AVC/H.264' | 'HEVC/H.265';
    packageName: string;
    siteId: string;
    sourceVariantKey: string;
    articleUrl: string;
    landingUrl: string;
    deliveryPath: {type: 'direct' | 'lficrypt' | 'controlc'; entryUrl: string; lastUnlockedUrl: string};
  }>;
  rarLinks: string[];
  startedAt: string;
}

function required(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized) throw new Error(`${label} mancante.`);
  return normalized;
}

export function buildTcsFollowRegistration({
  draft, workflowId, startedAt, collaborator,
}: {
  draft: TcsFollowRegistrationDraft;
  workflowId: string;
  startedAt: string;
  collaborator?: string;
}): TcsFollowRegistration {
  const rootWorkflowId = required(workflowId, 'Workflow Follow');
  if (!/^[A-Za-z0-9._:-]{1,128}$/.test(rootWorkflowId) || rootWorkflowId === '.' || rootWorkflowId === '..') {
    throw new Error('ID del workflow Follow non valido.');
  }
  if (!Number.isFinite(Date.parse(startedAt))) throw new Error('Timestamp Start Follow non valido.');
  if (!Number.isSafeInteger(draft.show.year) || draft.show.year < 1900 || draft.show.year > 2100) {
    throw new Error('Anno Follow non valido.');
  }
  const versions = draft.selection.versions.map(selection => {
    const source = draft.sources.find(item => item.sourceId === selection.sourceId);
    const sourceVersion = source?.versions.find(item => item.sourceVariantKey === selection.sourceVariantKey);
    const path = sourceVersion?.deliveryPaths[0];
    if (!source || !sourceVersion || sourceVersion.deliveryPaths.length !== 1 || !path) {
      throw new Error('Provenienza Follow incompleta.');
    }
    return {
      quality: selection.quality,
      videoCodec: selection.videoCodec,
      packageName: required(selection.packageName, 'Package Follow'),
      siteId: required(source.siteId, 'Sito Follow'),
      sourceVariantKey: required(selection.sourceVariantKey, 'Versione Follow'),
      articleUrl: source.articleUrl,
      landingUrl: path.lastUnlockedUrl,
      deliveryPath: {...path},
    };
  });
  return {
    schemaVersion: 1,
    tmdbId: draft.show.tmdbId,
    seasonNumber: draft.show.season,
    title: required(draft.show.title, 'Titolo Follow'),
    year: draft.show.year,
    collaborator: collaborator?.trim() || null,
    rootWorkflowId,
    ...(draft.submittedEpisodes?.length ? {submittedEpisodes: [...draft.submittedEpisodes]} : {}),
    selectedQualities: versions.map(version => version.quality),
    hosts: [...draft.selection.hosts],
    versions,
    rarLinks: [...draft.submittedLinks],
    startedAt,
  };
}
