import type { PageSnapshot } from '../domain/models';

const articleType = /^(?:https?:\/\/schema\.org\/)?(?:Article|NewsArticle|BlogPosting)$/;

const visiblePublicationSelectors = [
  '.storyheader',
  '#dle-content > .general_box.lfi-story-card--full > .headerbar.lfi-story-meta',
  '.short-head .short-metas',
  '#maincontent > .postpadding > .desc',
  'article.story.full .story_inf',
  '#dle-content article.full .mw-info',
  'article.page .page__subcol-main',
];

const italianMonths: Readonly<Record<string, number>> = {
  gen: 1, gennaio: 1, feb: 2, febbraio: 2, mar: 3, marzo: 3, apr: 4, aprile: 4,
  mag: 5, maggio: 5, giu: 6, giugno: 6, lug: 7, luglio: 7, ago: 8, agosto: 8,
  set: 9, settembre: 9, ott: 10, ottobre: 10, nov: 11, novembre: 11, dic: 12, dicembre: 12,
};

function calendarDate(year: number, month: number, day: number): string | undefined {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return undefined;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function normalizedDate(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = value.trim().match(
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:(Z)|([+-])(\d{2}):(\d{2}))?)?$/,
  );
  if (!match) return undefined;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const date = calendarDate(year, month, day);
  if (!date) return undefined;
  if (match[4] !== undefined) {
    const hour = Number(match[4]), minute = Number(match[5]), second = Number(match[6] ?? 0);
    if (hour > 23 || minute > 59 || second > 59) return undefined;
    if (match[9] !== undefined) {
      const offsetHour = Number(match[9]), offsetMinute = Number(match[10]);
      if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) return undefined;
    }
  }
  return date;
}

function visibleDate(value: string, now: Date): string | undefined {
  const numeric = value.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/);
  if (numeric) {
    const rawYear = Number(numeric[3]);
    return calendarDate(rawYear < 100 ? 2000 + rawYear : rawYear, Number(numeric[2]), Number(numeric[1]));
  }
  const named = value.toLocaleLowerCase('it-IT').match(
    /\b(\d{1,2})\s+(gen(?:naio)?|feb(?:braio)?|mar(?:zo)?|apr(?:ile)?|mag(?:gio)?|giu(?:gno)?|lug(?:lio)?|ago(?:sto)?|set(?:tembre)?|ott(?:obre)?|nov(?:embre)?|dic(?:embre)?)\s+(\d{4})\b/,
  );
  if (named) return calendarDate(Number(named[3]), italianMonths[named[2]!]!, Number(named[1]));
  const relative = value.match(/\b(today|oggi|yesterday|ieri)\b/i)?.[1]?.toLocaleLowerCase('it-IT');
  if (!relative || Number.isNaN(now.getTime())) return undefined;
  const offset = relative === 'yesterday' || relative === 'ieri' ? -1 : 0;
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return calendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function linkedDate(anchor: Element): string | undefined {
  const href = anchor.getAttribute('href');
  if (!href) return undefined;
  let url: URL;
  try { url = new URL(href, 'https://publication.invalid/'); } catch { return undefined; }
  const path = url.pathname.match(/\/(\d{4})\/(\d{1,2})\/(\d{1,2})\/?$/);
  if (path) return calendarDate(Number(path[1]), Number(path[2]), Number(path[3]));
  const year = Number(url.searchParams.get('year'));
  const month = Number(url.searchParams.get('month'));
  const day = Number(url.searchParams.get('day'));
  return year && month && day ? calendarDate(year, month, day) : undefined;
}

function clockText(icon: Element): string {
  if (icon.parentElement?.matches('a,time')) return icon.parentElement.textContent ?? '';
  let text = '';
  for (let node = icon.nextSibling; node && text.length < 100; node = node.nextSibling) {
    if (node instanceof Element && /^(?:I|HR)$/i.test(node.tagName)) break;
    text += ' ' + (node.textContent ?? '');
  }
  return text;
}

function structuredRecords(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(structuredRecords);
  if (value === null || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  return [record, ...structuredRecords(record['@graph'])];
}

export function readArticlePublishedOn(document: Document, now = new Date()): string | undefined {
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
  for (const selector of visiblePublicationSelectors) {
    for (const region of document.querySelectorAll(selector)) {
      const date = visibleDate(region.textContent ?? '', now);
      if (date) dates.add(date);
      for (const anchor of region.querySelectorAll('a[href]')) {
        const linked = linkedDate(anchor);
        if (linked) dates.add(linked);
      }
    }
  }
  for (const icon of document.querySelectorAll('#dle-content > .Dwrapper:first-child .section_bg > i.fa-clock-o')) {
    const date = visibleDate(clockText(icon), now);
    if (date) dates.add(date);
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
