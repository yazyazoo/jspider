import { normalizeArchiveUrl } from '../../domain/archive-links';
import config from './config.json';

export function normalizeKeepshieldUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (!config.origins.includes(url.origin) || url.username || url.password || url.search || url.hash
      || !new RegExp(config.containerPath, 'i').test(url.pathname) || url.href !== value) return null;
    return config.origins[0] + url.pathname;
  } catch { return null; }
}

export function readKeepshieldLinks(document: Document): string[] {
  const links = [...new Set([...document.querySelectorAll('a[href]')]
    .map(anchor => normalizeArchiveUrl(anchor.getAttribute('href')))
    .filter((url): url is string => url !== null))];
  if (links.length > config.maxLinks) throw new Error('KeepShield contiene troppi link.');
  if (!links.length) throw new Error('KeepShield non contiene link diretti Filestore o Terabytez supportati.');
  return links;
}
