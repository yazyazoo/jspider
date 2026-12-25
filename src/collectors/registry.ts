import { normalizeKeeplinksUrl } from './keeplinks/protocol';
import { normalizeFilecryptUrl } from './filecrypt/protocol';
import { normalizeControlcUrl } from './controlc/protocol';
import { normalizeKeepshieldUrl } from './keepshield/protocol';

export type PublicCollectorId = 'controlc' | 'keepshield';
export type CollectorId = 'keeplinks' | 'filecrypt' | PublicCollectorId;
export const collectorLabels: Record<CollectorId, string> = {
  keeplinks: 'Keeplinks', filecrypt: 'Filecrypt', controlc: 'ControlC', keepshield: 'KeepShield',
};

export function resolveCollector(value: unknown): { id: CollectorId; label: string; url: string } | null {
  const keeplinks = normalizeKeeplinksUrl(value);
  if (keeplinks) return { id: 'keeplinks', label: 'Keeplinks', url: keeplinks };
  const filecrypt = normalizeFilecryptUrl(value);
  if (filecrypt) return { id: 'filecrypt', label: 'Filecrypt', url: filecrypt };
  const controlc = normalizeControlcUrl(value);
  if (controlc) return { id: 'controlc', label: 'ControlC', url: controlc };
  const keepshield = normalizeKeepshieldUrl(value);
  return keepshield ? { id: 'keepshield', label: 'KeepShield', url: keepshield } : null;
}
export function normalizeInteractiveCollectorUrl(value: unknown): string | null {
  return resolveCollector(value)?.url ?? null;
}
