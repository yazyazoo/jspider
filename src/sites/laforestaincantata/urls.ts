import { requireSiteDefinition } from '../catalog';

const definition = requireSiteDefinition('laforestaincantata');

export function normalizeUrl(value: string): string {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port
    || url.pathname !== '/index.php' || url.searchParams.getAll('newsid').length !== 1
    || !/^[1-9]\d*$/.test(url.searchParams.get('newsid') ?? '')) {
    throw new Error('Apri un articolo della Foresta Incantata.');
  }
  url.protocol = 'https:';
  if (!definition.origins.includes(url.origin)) throw new Error('Dominio Foresta non supportato.');
  return url.origin + '/index.php?newsid=' + url.searchParams.get('newsid');
}

export function matchesUrl(value: string): boolean {
  try { return new URL(value).protocol === 'https:' && Boolean(normalizeUrl(value)); }
  catch { return false; }
}
