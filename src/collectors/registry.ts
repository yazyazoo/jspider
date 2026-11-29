import { normalizeKeeplinksUrl } from './keeplinks/protocol';
import { normalizeFilecryptUrl } from './filecrypt/protocol';

export type CollectorId = 'keeplinks' | 'filecrypt';
export function resolveCollector(value: unknown): { id: CollectorId; label: string; url: string } | null {
  const keeplinks = normalizeKeeplinksUrl(value);
  if (keeplinks) return { id: 'keeplinks', label: 'Keeplinks', url: keeplinks };
  const filecrypt = normalizeFilecryptUrl(value);
  return filecrypt ? { id: 'filecrypt', label: 'Filecrypt', url: filecrypt } : null;
}
export function normalizeInteractiveCollectorUrl(value: unknown): string | null {
  return resolveCollector(value)?.url ?? null;
}
