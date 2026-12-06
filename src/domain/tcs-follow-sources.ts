export type FollowQuality = '1080p' | '2160p';
export type FollowDeliveryType = 'direct' | 'keeplinks' | 'filecrypt';

export interface FollowDeliveryPath {
  type: FollowDeliveryType;
  entryUrl: string;
  lastUnlockedUrl: string;
}

export interface FollowSourceSelection {
  key: string;
  siteId: string;
  articleUrl: string;
  sourceVariantKey: string;
  quality: FollowQuality;
  deliveryPath: FollowDeliveryPath;
}

export interface FollowSource {
  sourceId: string;
  siteId: string;
  articleUrl: string;
  versions: Array<{
    sourceVariantKey: string;
    deliveryPaths: [FollowDeliveryPath];
  }>;
}

export interface FollowSourceCapabilities {
  sites: ReadonlyArray<{
    siteId: string;
    deliveryTypes: ReadonlyArray<FollowDeliveryType>;
  }>;
}

export function normalizeFollowSourceUrl(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 8192) {
    throw new Error('URL provenienza Follow non valido.');
  }
  let url: URL;
  try { url = new URL(value); }
  catch { throw new Error('URL provenienza Follow non valido.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('URL provenienza Follow non valido.');
  }
  url.hash = '';
  return url.toString();
}

async function sourceIdentity(siteId: string, articleUrl: string): Promise<string> {
  const canonical = JSON.stringify({articleUrl, siteId});
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
}

function normalizedPath(path: FollowDeliveryPath, articleUrl: string): FollowDeliveryPath {
  const result = {
    type: path.type,
    entryUrl: normalizeFollowSourceUrl(path.entryUrl),
    lastUnlockedUrl: normalizeFollowSourceUrl(path.lastUnlockedUrl),
  };
  if (result.type === 'direct'
    && (result.entryUrl !== articleUrl || result.lastUnlockedUrl !== articleUrl)) {
    throw new Error('Percorso direct Follow non valido.');
  }
  if (result.type !== 'direct' && result.lastUnlockedUrl === articleUrl) {
    throw new Error('Landing Follow non valida.');
  }
  return result;
}

export async function createFollowSources(
  selections: readonly FollowSourceSelection[],
  capabilities: FollowSourceCapabilities,
): Promise<FollowSource[]> {
  if (!selections.length) throw new Error('Nessuna provenienza Follow selezionata.');
  const identities = new Set<string>();
  const qualities = new Set<FollowQuality>();
  const groups = new Map<string, FollowSource>();

  for (const selection of selections) {
    if (!['1080p', '2160p'].includes(selection.quality)) {
      throw new Error('Qualità Follow non valida.');
    }
    if (qualities.has(selection.quality)) throw new Error('Qualità Follow duplicata.');
    qualities.add(selection.quality);
    if (!selection.siteId || !selection.sourceVariantKey || !selection.key) {
      throw new Error('Provenienza Follow non valida.');
    }
    if (!capabilities.sites.some(site => site.siteId === selection.siteId
      && site.deliveryTypes.includes(selection.deliveryPath.type))) {
      throw new Error('Sito o percorso Follow non compatibile.');
    }
    const articleUrl = normalizeFollowSourceUrl(selection.articleUrl);
    const sourceId = await sourceIdentity(selection.siteId, articleUrl);
    const identity = sourceId + ':' + selection.sourceVariantKey;
    if (identities.has(identity)) throw new Error('Versione Follow duplicata.');
    identities.add(identity);
    const version = {
      sourceVariantKey: selection.sourceVariantKey,
      deliveryPaths: [normalizedPath(selection.deliveryPath, articleUrl)] as [FollowDeliveryPath],
    };
    const source = groups.get(sourceId);
    if (source) source.versions.push(version);
    else groups.set(sourceId, {
      sourceId, siteId: selection.siteId, articleUrl, versions: [version],
    });
  }

  const sources = [...groups.values()];
  for (const source of sources) {
    source.versions.sort((left, right) => left.sourceVariantKey.localeCompare(right.sourceVariantKey));
  }
  return sources.sort((left, right) => left.sourceId.localeCompare(right.sourceId));
}
