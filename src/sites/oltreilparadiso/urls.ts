import { requireSiteDefinition } from '../catalog';

export const definition = requireSiteDefinition('oltreilparadiso');

export function normalizeArticleUrl(value: string): string {
  const url = new URL(value);
  if (!definition.origins.includes(url.origin) || url.username || url.password || url.port
    || !/^\/(?:film|serie-tv)\/(?:[a-z0-9-]+\/)*[1-9]\d*-[a-z0-9][a-z0-9-]*\.html$/i.test(url.pathname)) {
    throw new Error('Apri una scheda Film o Serie TV di Oltre il Paradiso.');
  }
  return url.origin + url.pathname;
}

export function matchesArticleUrl(value: string): boolean {
  try { return Boolean(normalizeArticleUrl(value)); } catch { return false; }
}

export function articleId(value: string): string {
  return new URL(normalizeArticleUrl(value)).pathname.match(/\/(\d+)-[^/]+\.html$/)![1]!;
}
