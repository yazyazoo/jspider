import type { PageSnapshot, ReleaseVariant } from '../domain/models';
import { identityFromLabel } from '../domain/release-identity';
import type { GlobalQuery } from './contracts';

export interface GlobalIdentityMatch { matches: boolean; provisional: boolean }

function subtitleBaseAliases(title: string, mediaKind: GlobalQuery['mediaKind']): string[] {
  const base = title.split(/\s+[-–—]\s+|:\s*/)[0] ?? '';
  return base === title ? [] : identityFromLabel(base, mediaKind).aliases;
}

/** Search labels may omit identity fields; known conflicts are checked again on the article. */
export function matchesSearchLabel(query: GlobalQuery, label: string): boolean {
  const candidate = identityFromLabel(label, query.mediaKind);
  const reference = identityFromLabel(query.title, query.mediaKind);
  const exact = candidate.aliases.some(alias => reference.aliases.includes(alias));
  const subtitle = subtitleBaseAliases(candidate.title, query.mediaKind).some(alias => reference.aliases.includes(alias))
    || subtitleBaseAliases(reference.title, query.mediaKind).some(alias => candidate.aliases.includes(alias));
  if (!exact && !subtitle) return false;
  if (candidate.year && query.year && candidate.year !== query.year
    && !(query.mediaKind === 'tv' && ((query.season !== undefined
      && (!candidate.seasons.length || candidate.seasons.includes(query.season)))
      || candidate.seasons.length > 0))) return false;
  if (candidate.seasons.length && query.mediaKind !== 'tv') return false;
  return query.mediaKind !== 'tv' || query.season === undefined
    || !candidate.seasons.length || candidate.seasons.includes(query.season);
}

export function matchesGlobalIdentity(query: GlobalQuery,
  snapshot: Pick<PageSnapshot, 'title' | 'titleAliases' | 'year' | 'mediaKind' | 'imdbId'>,
  variant: ReleaseVariant, body = ''): GlobalIdentityMatch {
  const reject = { matches: false, provisional: false };
  const seasons = variant.season !== undefined ? [variant.season]
    : identityFromLabel(variant.packageName, query.mediaKind).seasons;
  const sameImdb = Boolean(query.imdbId && query.imdbId === snapshot.imdbId);
  const yearConflict = Boolean(query.year && snapshot.year && query.year !== snapshot.year);
  // A known-season release may use its release year instead of the series debut: retain it as provisional.
  const provisionalSeasonYear=query.mediaKind==='tv'&&seasons.length>0;
  // Series metadata often uses its debut year, whereas season releases use the season year.
  if (yearConflict && !sameImdb && !provisionalSeasonYear && !(query.mediaKind === 'tv' && query.season !== undefined
    && seasons.includes(query.season))) return reject;
  if (snapshot.mediaKind && query.mediaKind !== snapshot.mediaKind) return reject;
  if (query.imdbId && snapshot.imdbId && query.imdbId !== snapshot.imdbId) return reject;
  const candidate = identityFromLabel(snapshot.title, query.mediaKind, body, snapshot.imdbId);
  const reference = identityFromLabel(query.title, query.mediaKind);
  if (![...candidate.aliases, ...(snapshot.titleAliases ?? [])].some(alias => reference.aliases.includes(alias))
    && !(query.imdbId && query.imdbId === snapshot.imdbId)) return reject;
  if (query.mediaKind === 'movie' && seasons.length) return reject;
  if (query.mediaKind === 'tv' && query.season !== undefined
    && seasons.length && !seasons.includes(query.season)) return reject;
  return { matches: true, provisional: ((!sameImdb && (yearConflict || !snapshot.year)) || !snapshot.mediaKind)
    || (query.mediaKind === 'tv' && !seasons.length) };
}
