import config from './config.json';
import { normalizeArchiveUrl } from '../../domain/archive-links';

export type ControlcResult = {
  state: 'ready';
  links: string[];
  entryUrl: string;
  lastUnlockedUrl: string;
};

export function normalizeControlcUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.origin !== config.origin || url.username || url.password || url.search || url.hash
      || !new RegExp(config.containerPath, 'i').test(url.pathname) || url.href !== value) return null;
    return url.href;
  } catch { return null; }
}

export function readControlcLinks(document: Document): string[] {
  const paste = document.querySelector(config.pasteSelector);
  if (!paste) throw new Error('Pagina ControlC non riconosciuta.');
  const walker = document.createTreeWalker(paste, NodeFilter.SHOW_TEXT);
  const values: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) values.push(node.textContent ?? '');
  const links = [...new Set(values.flatMap(value => value.match(/https:\/\/[^\s<>"']+/g) ?? []))]
    .map(normalizeArchiveUrl).filter((value): value is string => value !== null);
  if (links.length > config.maxLinks) throw new Error('ControlC contiene troppi link.');
  if (!links.length) throw new Error('ControlC non contiene link diretti Filestore o Terabytez supportati.');
  return links;
}
