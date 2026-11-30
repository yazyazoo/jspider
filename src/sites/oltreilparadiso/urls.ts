import { requireSiteDefinition } from '../catalog';
import { isNonVideoPath, isEpisodicTitle } from '../video-scope';
import scope from './scope.json';

export const definition = requireSiteDefinition('oltreilparadiso');

export function normalizeArticleUrl(value: string): string {
  const url = new URL(value);
  if (!definition.origins.includes(url.origin) || url.username || url.password || url.port
    || (isNonVideoPath(url.pathname) || !/^\/(?:[a-z0-9-]+\/)*[1-9]\d*-[a-z0-9][a-z0-9-]*\.html$/i.test(url.pathname))) {
    throw new Error('Apri una scheda video di Oltre il Paradiso.');
  }
  return url.origin + url.pathname;
}

export function matchesArticleUrl(value: string): boolean {
  try { return Boolean(normalizeArticleUrl(value)); } catch { return false; }
}

export { scope };
export function mediaKindHint(value: string, label: string): 'movie' | 'tv' {
  return isEpisodicTitle(label) || scope.tvPaths.some(prefix => new URL(value).pathname.startsWith(prefix)) ? 'tv' : 'movie';
}

export function articleId(value: string): string {
  return new URL(normalizeArticleUrl(value)).pathname.match(/\/(\d+)-[^/]+\.html$/)![1]!;
}
