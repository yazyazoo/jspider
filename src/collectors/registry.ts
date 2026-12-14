import { normalizeKeeplinksUrl } from './keeplinks/protocol';
import { normalizeFilecryptUrl } from './filecrypt/protocol';
import { normalizeControlcUrl } from './controlc/protocol';

export type CollectorId = 'keeplinks' | 'filecrypt' | 'controlc';
export function resolveCollector(value: unknown): { id: CollectorId; label: string; url: string } | null {
  const keeplinks = normalizeKeeplinksUrl(value);
  if (keeplinks) return { id: 'keeplinks', label: 'Keeplinks', url: keeplinks };
  const filecrypt = normalizeFilecryptUrl(value);
  if (filecrypt) return { id: 'filecrypt', label: 'Filecrypt', url: filecrypt };
  const controlc = normalizeControlcUrl(value);
  return controlc ? { id: 'controlc', label: 'ControlC', url: controlc } : null;
}
export function normalizeInteractiveCollectorUrl(value: unknown): string | null {
  return resolveCollector(value)?.url ?? null;
}
