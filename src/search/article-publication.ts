import type { PageSnapshot } from '../domain/models';

const articleTypes = new Set(['Article', 'NewsArticle', 'BlogPosting']);

function normalizedDate(value: unknown): string | undefined {
  const match = String(value ?? '').trim().match(
    /^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/,
  );
  if (!match) return undefined;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return undefined;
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
  for (const selector of [
    'meta[property="article:published_time"]',
    'meta[name="article:published_time"]',
    '[itemprop="datePublished"]',
  ]) {
    for (const node of document.querySelectorAll(selector)) {
      const date = normalizedDate(node.getAttribute('content') ?? node.getAttribute('datetime'));
      if (date) return date;
    }
  }
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    let records: Record<string, unknown>[] = [];
    try { records = structuredRecords(JSON.parse(script.textContent ?? '')); }
    catch { continue; }
    for (const record of records) {
      const types = (Array.isArray(record['@type']) ? record['@type'] : [record['@type']]).map(String);
      if (!types.some(type => articleTypes.has(type))) continue;
      const date = normalizedDate(record.datePublished);
      if (date) return date;
    }
  }
  return undefined;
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
