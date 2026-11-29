import type { MediaKind } from '../../domain/models';
import type { SiteDefinition } from '../contracts';
import type { DleProfile } from './profile';

export function createUrlPolicy(definition: SiteDefinition, profile: DleProfile) {
  const canonicalOrigin = definition.origins[0]!;
  const hosts = definition.origins.map(origin => new URL(origin).hostname);
  const excluded = (path: string) => profile.excludedPaths.some(prefix => path.includes(prefix));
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
    if (!id(value) || excluded(url.pathname)
      || (!kind(url.pathname) && !profile.featuredPaths.some(prefix => url.pathname.startsWith(prefix)))) {
      throw new Error('Sono supportati soltanto articoli film e serie TV di ' + definition.siteName + '.');
    }
    return canonicalOrigin + url.pathname;
  }
  function mediaKind(document: Document, value: string): MediaKind {
    const fromPath = kind(new URL(value).pathname);
    const categories = new Set<MediaKind>();
    for (const anchor of document.querySelectorAll(profile.categorySelector)) {
      try {
        const url = checked(new URL(anchor.getAttribute('href') ?? '', value).href, true);
        if (excluded(url.pathname)) throw new Error('category_excluded');
        const match = kind(url.pathname);
        if (match) categories.add(match);
      } catch (reason) {
        if (reason instanceof Error && reason.message === 'category_excluded') {
          throw new Error('Categoria fuori dalle sezioni film e serie TV.');
        }
      }
    }
    if (categories.size > 1 || (fromPath && categories.size && !categories.has(fromPath))) {
      throw new Error('Categoria film/serie TV ambigua.');
    }
    const resolved = fromPath ?? [...categories][0];
    if (!resolved) throw new Error('Categoria film/serie TV non verificata per questo articolo.');
    return resolved;
  }
  return { normalize, kind, id, checked, mediaKind, canonicalOrigin };
}
