import type { PageSnapshot } from '../domain/models';

const articleType = /^(?:https?:\/\/schema\.org\/)?(?:Article|NewsArticle|BlogPosting)$/;

function normalizedDate(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = value.trim().match(
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:(Z)|([+-])(\d{2}):(\d{2}))?)?$/,
  );
  if (!match) return undefined;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return undefined;
  }
  if (match[4] !== undefined) {
    const hour = Number(match[4]), minute = Number(match[5]), second = Number(match[6] ?? 0);
    if (hour > 23 || minute > 59 || second > 59) return undefined;
    if (match[9] !== undefined) {
      const offsetHour = Number(match[9]), offsetMinute = Number(match[10]);
      if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) return undefined;
    }
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function structuredRecords(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(structuredRecords);
  if (value === null || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  return [record, ...structuredRecords(record['@graph'])];
}

export function readArticlePublishedOn(document: Document): string | undefined {
  const dates = new Set<string>();
  const add = (value: unknown) => {
    const date = normalizedDate(value);
    if (date) dates.add(date);
  };
  for (const selector of [
    'meta[property="article:published_time"]',
    'meta[name="article:published_time"]',
  ]) {
    for (const node of document.querySelectorAll(selector)) {
      add(node.getAttribute('content') ?? node.getAttribute('datetime'));
    }
  }
  for (const node of document.querySelectorAll('[itemprop="datePublished"]')) {
    const scope = node.closest('[itemscope]');
    const types = scope?.getAttribute('itemtype')?.split(/\s+/).filter(Boolean) ?? [];
    if (!types.some(type => articleType.test(type))) continue;
    add(node.getAttribute('content') ?? node.getAttribute('datetime'));
  }
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    let records: Record<string, unknown>[] = [];
    try { records = structuredRecords(JSON.parse(script.textContent ?? '')); }
    catch { continue; }
    for (const record of records) {
      const types = (Array.isArray(record['@type']) ? record['@type'] : [record['@type']])
        .filter((type): type is string => typeof type === 'string');
      if (!types.some(type => articleType.test(type))) continue;
      add(record.datePublished);
    }
  }
  return dates.size === 1 ? dates.values().next().value : undefined;
}

export function withArticlePublishedOn(snapshot: PageSnapshot, document: Document): PageSnapshot {
  const articlePublishedOn = readArticlePublishedOn(document) ?? snapshot.articlePublishedOn;
  return articlePublishedOn ? { ...snapshot, articlePublishedOn } : snapshot;
}

export function formatArticlePublishedOn(value?: string): string {
  const normalized = normalizedDate(value);
  if (!normalized) return 'Non disponibile';
  const [year, month, day] = normalized.split('-');
  return `${day}/${month}/${year}`;
}
