import { selectArchiveLinks } from './archive-links';
import { groupFollowArchives, type FollowEpisodeGroup, type UnresolvedFollowFile } from './follow-episodes';
import type { FollowSeasonLogContext } from './follow-season';
import type { TechnicalInfo } from './models';
import type { QuickWorkflowPayloadInput, SubmissionVariant } from './taskflow-contract';
import type { QuickWorkflowLogEvent } from './taskflow-pipeline';

export interface FollowLogVariant extends SubmissionVariant {
  articleUrl?: string;
  articleId?: string;
  season?: number;
  technical?: TechnicalInfo | null;
}
export interface FollowLogSelection {
  siteId?: string;
  siteName?: string;
  variants: readonly FollowLogVariant[];
  recommendationProfile?: string;
  maxOverallBitrateMbps?: number | null;
  protectedExecution?: boolean;
}
export interface ProcessedFollowEpisode { versionKey: string; season: number; episode: number }
export interface FollowRunLog {
  schemaVersion: 1;
  sourceSite: { id: string | null; name: string | null };
  preferences: Omit<QuickWorkflowPayloadInput, 'packageIds'> & {
    autodownload: true;
    protectedExecution: boolean | null;
    recommendationProfile: string | null;
    maxOverallBitrateMbps: number | null;
  };
  season: { number: number; status: 'active' | 'complete'; expectedEpisodeCount: number | null; nextOnAirDate: string | null; completedAt: string | null };
  versions: Array<{
    key: string; packageName: string; password: string;
    articleUrl: string | null; articleId: string | null; season: number;
    technical: TechnicalInfo | null;
    groups: FollowEpisodeGroup[];
    unresolvedFiles: UnresolvedFollowFile[];
  }>;
  counts: { availableLinks: number; submittedLinks: number; skippedLinks: number; submittedEpisodes: number; submittedEpisodeVersions: number; unresolvedFiles: number };
  progress: {
    phase: 'prepared' | QuickWorkflowLogEvent['phase'];
    status: 'pending' | 'succeeded' | 'failed';
    workflowId: string | null;
    processedAt: string | null;
    processedEpisodes: ProcessedFollowEpisode[];
  };
}

function submittedEpisodes(log: Pick<FollowRunLog, 'versions'>): ProcessedFollowEpisode[] {
  const episodes = new Map<string, ProcessedFollowEpisode>();
  for (const version of log.versions) for (const group of version.groups) {
    if (!group.files.some(file => file.inCurrentSubmission && file.kind === 'rar')) continue;
    for (const item of group.episodes) {
      const value = { versionKey: version.key, season: group.season, episode: item.number };
      episodes.set(JSON.stringify(value), value);
    }
  }
  return [...episodes.values()].sort((a,b) => a.versionKey.localeCompare(b.versionKey) || a.season-b.season || a.episode-b.episode);
}

export function submittedEpisodeNumbers(log: Pick<FollowRunLog, 'versions'>): number[] {
  return [...new Set(submittedEpisodes(log).map(item => item.episode))].sort((a,b) => a-b);
}

export function knownSubmittedEpisodeNumbers(log: Pick<FollowRunLog, 'versions'>): number[] | undefined {
  for (const version of log.versions) {
    if (version.unresolvedFiles.some(file => file.inCurrentSubmission && file.kind !== 'rev')
      || version.groups.some(group => group.files.some(file => file.inCurrentSubmission && file.kind !== 'rev'
        && (group.identifiedBy !== 'filename' || file.kind !== 'rar')))) return undefined;
  }
  const episodes = submittedEpisodeNumbers(log);
  return episodes.length ? episodes : undefined;
}

export function createFollowRunLog(
  follow: FollowSeasonLogContext,
  input: {
    variants: readonly FollowLogVariant[];
    workflow: Omit<QuickWorkflowPayloadInput, 'packageIds'>;
    selection?: FollowLogSelection;
  },
): FollowRunLog {
  const selection = input.selection;
  const sent = new Map(input.variants.map(variant => [variant.key, variant]));
  const selected = new Map((selection?.variants ?? input.variants).map(variant => [variant.key, variant]));
  for (const variant of input.variants) if (!selected.has(variant.key)) selected.set(variant.key, variant);
  const versions: FollowRunLog['versions'] = [];
  let availableLinks = 0, submittedLinks = 0, unresolvedFiles = 0;
  for (const variant of selected.values()) {
    const actual = sent.get(variant.key);
    const submitted = new Set(selectArchiveLinks(actual?.links ?? [], follow.hosts));
    const available = selectArchiveLinks([...variant.links, ...submitted], follow.hosts);
    const grouped = groupFollowArchives(available, submitted, variant.packageName, follow.season);
    availableLinks += available.length;
    submittedLinks += submitted.size;
    unresolvedFiles += grouped.unresolvedFiles.length;
    versions.push({
      key: variant.key, packageName: variant.packageName, password: variant.password,
      articleUrl: variant.articleUrl ?? null, articleId: variant.articleId ?? null,
      season: variant.season ?? follow.season, technical: variant.technical ?? null, ...grouped,
    });
  }
  return {
    schemaVersion: 1,
    sourceSite: { id: selection?.siteId ?? null, name: selection?.siteName ?? null },
    preferences: {
      ...input.workflow, autodownload: true, protectedExecution: selection?.protectedExecution ?? null,
      recommendationProfile: selection?.recommendationProfile ?? null,
      maxOverallBitrateMbps: selection?.maxOverallBitrateMbps ?? null,
    },
    season: { number: follow.season, status: 'active', expectedEpisodeCount: null, nextOnAirDate: null, completedAt: null },
    versions,
    counts: { availableLinks, submittedLinks, skippedLinks: availableLinks-submittedLinks,
      submittedEpisodes: submittedEpisodeNumbers({versions}).length,
      submittedEpisodeVersions: submittedEpisodes({versions}).length, unresolvedFiles },
    progress: { phase: 'prepared', status: 'pending', workflowId: null, processedAt: null, processedEpisodes: [] },
  };
}

export function advanceFollowRunLog(log: FollowRunLog, event: QuickWorkflowLogEvent, timestamp: string): FollowRunLog {
  const payload = event.payload !== null && typeof event.payload === 'object'
    ? event.payload as Record<string, unknown> : {};
  const workflowId = (event.phase === 'create' || event.phase === 'start') && event.kind === 'response' && typeof payload.id === 'string'
    ? payload.id : typeof event.metadata?.workflowId === 'string' ? event.metadata.workflowId : log.progress.workflowId;
  const accepted = event.phase === 'start' && event.kind === 'response';
  return {
    ...log, progress: {
      phase: event.phase, status: event.kind === 'request' ? 'pending' : event.kind === 'response' ? 'succeeded' : 'failed',
      workflowId,
      processedAt: log.progress.processedAt ?? (accepted ? timestamp : null),
      processedEpisodes: log.progress.processedAt ? log.progress.processedEpisodes : accepted ? submittedEpisodes(log) : [],
    },
  };
}
