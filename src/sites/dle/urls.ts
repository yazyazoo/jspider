import type { MediaKind } from '../../domain/models';
import type { SiteDefinition } from '../contracts';
import type { DleProfile } from './profile';
import { isNonVideoPath, videoMediaKind } from '../video-scope';

export function createUrlPolicy(definition: SiteDefinition, profile: DleProfile) {
  const canonicalOrigin = definition.origins[0]!;
  const hosts = definition.origins.map(origin => new URL(origin).hostname);
  const excluded = (path: string) => isNonVideoPath(path) || profile.excludedPaths.some(prefix => path.includes(prefix));
  const kind = (path: string): MediaKind | null => {
    if (excluded(path)) return null;
    if (profile.tvPaths.some(prefix => path.startsWith(prefix))) return 'tv';
    if (profile.moviePaths.some(prefix => path.startsWith(prefix))) return 'movie';
    return null;
  };
  function checked(value: string, legacy = false): URL {
    const url = new URL(value);
    if ((url.protocol !== 'https:' && !(legacy && url.protocol === 'http:'))
      || url.username || url.password || url.port || !hosts.includes(url.hostname)) {
      throw new Error('Origine ' + definition.siteName + ' non autorizzata.');
    }
    return url;
  }
  function id(value: string): string {
    const url = new URL(value);
    return url.pathname.match(/\/([1-9]\d*)-[^/]+\.html$/i)?.[1]
      ?? (url.pathname === '/index.php' ? url.searchParams.get('newsid') : '') ?? '';
  }
  function normalize(value: string, legacy = false): string {
    const url = checked(value, legacy);
    if (url.pathname === '/index.php') {
      const ids = url.searchParams.getAll('newsid');
      if (ids.length !== 1 || !/^[1-9]\d*$/.test(ids[0]!)
        || [...url.searchParams.keys()].some(key => !['newsid', 'utm_source', 'utm_medium', 'utm_campaign'].includes(key))) {
        throw new Error('Apri un articolo ' + definition.siteName + '.');
      }
      return canonicalOrigin + '/index.php?newsid=' + ids[0];
    }
    if (!id(value) || excluded(url.pathname)) {
      throw new Error('Apri un articolo video di ' + definition.siteName + '.');
    }
    return canonicalOrigin + url.pathname;
  }
  function mediaKind(document: Document, value: string, label = '', report = false): MediaKind {
    const fromPath = kind(new URL(value).pathname);
    const categories = new Set<MediaKind>();
    const videoPath = (path: string) => (profile.videoPaths ?? []).some(prefix => path.startsWith(prefix));
    let knownVideo = Boolean(fromPath) || videoPath(new URL(value).pathname);
    for (const anchor of document.querySelectorAll(profile.categorySelector)) {
      try {
        const url = checked(new URL(anchor.getAttribute('href') ?? '', value).href, true);
        if (excluded(url.pathname)) throw new Error('category_excluded');
        knownVideo ||= videoPath(url.pathname);
        const match = kind(url.pathname);
        if (match) categories.add(match);
      } catch (reason) {
        if (reason instanceof Error && reason.message === 'category_excluded') {
          throw new Error('Categoria non video: libri, software, giochi e audio non sono supportati.');
        }
      }
    }
    const preferred = fromPath ?? (categories.has('tv') ? 'tv' : categories.has('movie') ? 'movie' : null);
    return videoMediaKind(label, preferred, knownVideo || categories.size > 0, report);
  }
  return { normalize, kind, id, checked, mediaKind, canonicalOrigin };
}
