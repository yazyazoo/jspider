import { ARCHIVE_HOSTS, selectArchiveLinks, type ArchiveHost } from '../domain/archive-links';

const hostLabels: Record<ArchiveHost, string> = {
  'filestore.me': 'Filestore',
  'terabytez.org': 'Terabytez',
};

export function renderLinkAvailability(document: Document, links: readonly unknown[]): HTMLParagraphElement | null {
  const counts = ARCHIVE_HOSTS.flatMap(host => {
    const count = selectArchiveLinks(links, [host]).length;
    return count ? [hostLabels[host] + ': ' + count.toLocaleString('it-IT')] : [];
  });
  if (!counts.length) return null;
  const node = document.createElement('p');
  node.className = 'version-links small';
  node.textContent = 'Link già disponibili · ' + counts.join(' · ');
  return node;
}
