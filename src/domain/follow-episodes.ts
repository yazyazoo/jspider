import { normalizeArchiveUrl, type ArchiveHost } from './archive-links';
import config from './follow-log.config.json';

export interface EpisodeIdentity { season: number; episodes: number[] }
export interface FollowArchiveFile {
  url: string;
  fileName: string | null;
  kind: 'rar' | 'rev' | 'unknown';
  part: number | null;
  inCurrentSubmission: boolean;
}
export interface FollowEpisodeGroup {
  archiveName: string;
  host: ArchiveHost;
  season: number;
  episodes: Array<{ number: number; onAirDate: string | null }>;
  identifiedBy: 'filename' | 'package_name';
  files: FollowArchiveFile[];
}
export interface UnresolvedFollowFile extends FollowArchiveFile {
  reason: 'invalid_url' | 'missing_episode' | 'ambiguous_episode' | 'season_mismatch';
}

export function parseEpisodeIdentity(value: string): EpisodeIdentity | null {
  const text = value.replace(/[‐‑–—]/g, '-')
    .replace(/S(\d{2})3(\d{2})(?!\d)/gi, 'S$1E$2');
  const matches = [...text.matchAll(/S(\d{1,2})[ ._-]*E(\d{1,3})(?!\d)/gi)];
  if (!matches.length) return null;
  const season = Number(matches[0]![1]);
  const episodes = new Set<number>();
  for (const match of matches) {
    if (Number(match[1]) !== season) return null;
    let previous = Number(match[2]);
    episodes.add(previous);
    let rest = text.slice(match.index! + match[0].length);
    while (true) {
      const suffix = /^[ ._+]*(?:E(\d{1,3})|-[ ._]*E?(\d{1,3}))(?=$|[^A-Za-z0-9]|E\d)/i.exec(rest);
      if (!suffix) {
        const extraEpisode = /^[ ._]*(?:[-+&/]\s*E?\d|E\d)/i.test(rest);
        const videoQuality = /^[ ._]*-\s*\d{3,4}[pi](?:[ ._-]|$)/i.test(rest);
        if (extraEpisode && !videoQuality) return null;
        break;
      }
      const next = Number(suffix[1] ?? suffix[2]);
      if (suffix[2] !== undefined) {
        if (next < previous || next - previous + 1 > config.maxEpisodeRange) return null;
        for (let episode = previous + 1; episode <= next; episode++) episodes.add(episode);
      } else episodes.add(next);
      previous = next;
      rest = rest.slice(suffix[0].length);
    }
  }
  return { season, episodes: [...episodes].sort((a, b) => a - b) };
}

export function groupFollowArchives(
  values: readonly string[],
  submittedLinks: ReadonlySet<string>,
  packageName: string,
  season: number,
): { groups: FollowEpisodeGroup[]; unresolvedFiles: UnresolvedFollowFile[] } {
  const groups = new Map<string, FollowEpisodeGroup>();
  const unresolvedFiles: UnresolvedFollowFile[] = [];
  for (const raw of new Set(values)) {
    const url = normalizeArchiveUrl(raw);
    let fileName: string | null = null;
    if (url && /\.(?:rar|rev)$/i.test(new URL(url).pathname)) {
      const rawName = new URL(url).pathname.split('/').at(-1)!;
      try { fileName = decodeURIComponent(rawName); } catch { fileName = rawName; }
    }
    const file: FollowArchiveFile = {
      url: url ?? raw, fileName,
      kind: fileName ? /\.rev$/i.test(fileName) ? 'rev' : 'rar' : 'unknown',
      part: fileName?.match(/\.part[ ._-]*(\d+)\.(?:rar|rev)$/i)?.[1]
        ? Number(fileName.match(/\.part[ ._-]*(\d+)\.(?:rar|rev)$/i)![1]) : null,
      inCurrentSubmission: submittedLinks.has(url ?? raw),
    };
    if (!url) { unresolvedFiles.push({ ...file, reason: 'invalid_url' }); continue; }
    const fileIdentity = fileName ? parseEpisodeIdentity(fileName) : null;
    const explicitFile = fileIdentity !== null;
    const identity = fileIdentity ?? parseEpisodeIdentity(packageName);
    if (!identity) {
      unresolvedFiles.push({ ...file, reason: explicitFile ? 'ambiguous_episode' : 'missing_episode' });
      continue;
    }
    if (identity.season !== season) {
      unresolvedFiles.push({ ...file, reason: 'season_mismatch' });
      continue;
    }
    const archiveName = fileName
      ? fileName.replace(/\.(?:rar|rev)$/i, '').replace(/\.part[ ._-]*\d+$/i, '')
      : packageName;
    const host = new URL(url).hostname as ArchiveHost;
    const key = JSON.stringify([host, archiveName, identity.season, identity.episodes]);
    let group = groups.get(key);
    if (!group) {
      group = {
        archiveName, host, season: identity.season,
        episodes: identity.episodes.map(number => ({ number, onAirDate: null })),
        identifiedBy: explicitFile ? 'filename' : 'package_name', files: [],
      };
      groups.set(key, group);
    }
    group.files.push(file);
  }
  return { groups: [...groups.values()], unresolvedFiles };
}
