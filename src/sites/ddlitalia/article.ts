import { normalizeArchiveUrl } from '../../domain/archive-links';
import { normalizeInteractiveCollectorUrl } from '../../collectors/registry';
import type { PageSnapshot, ReleaseVariant } from '../../domain/models';
import { domText, parseTextReport } from '../../domain/text-report';
import { requireSiteDefinition } from '../catalog';
import { hasVideoReport, hasVideoReleaseHint, isEpisodicTitle } from '../video-scope';
import type { ArticleAdapter, ThanksFailure, ThanksResult } from '../contracts';

const definition = requireSiteDefinition('ddlitalia');
const ORIGIN = definition.origins[0]!;
const MAX_RELATED = 20;
const states = new WeakMap<Document, { sourceUrl: string; markup: string; pages: Map<string, PageSnapshot>; warnings: string[] }>();
const clean = (value: unknown) => String(value ?? '').replace(/[\t \u00a0]+/g, ' ').trim();
const normalized = (value: string) => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function normalizeUrl(value: string): string {
  const url = new URL(value);
  if (url.origin !== ORIGIN || url.username || url.password || url.port
    || !/^\/[1-9]\d*-[a-z0-9][a-z0-9-]*\.html$/i.test(url.pathname)) {
    throw new Error('Apri un articolo DDLItalia.');
  }
  return ORIGIN + url.pathname;
}

function identity(label: string, body = '') {
  const seasonText = label.match(/\bstagion[ei]\s+(\d+(?:\s*[-–,/]\s*\d+)*)/i)?.[1]
    ?? label.match(/\bS(\d{1,2})(?:E\d+)?\b/i)?.[1] ?? '';
  const seasons = seasonText.match(/\d+/g)?.map(Number) ?? [];
  const title = clean(label.split(/\s*[-–—:]?\s*stagion[ei]\b|\s*\((?:19|20)\d{2}|\s+\bS\d{1,2}(?:E\d+)?\b/i)[0]).replace(/\s*[-–—:]\s*$/, '');
  const aliases = [title];
  for (const line of body.split('\n')) {
    const alias = line.match(/^\s*Titolo (?:originale|italiano)\s*:\s*(.+)$/i)?.[1];
    if (alias) aliases.push(alias);
  }
  return {
    title, year: label.match(/\((19\d{2}|20\d{2})\b/)?.[1] ?? '',
    mediaKind: seasons.length || isEpisodicTitle(label) ? 'tv' as const : 'movie' as const,
    seasons, aliases: aliases.map(normalized),
  };
}

function sameTitle(left: PageSnapshot, right: PageSnapshot): boolean {
  if (left.imdbId && right.imdbId && left.imdbId !== right.imdbId) return false;
  const a = identity(left.variants[0]?.packageName ?? '');
  const b = identity(right.variants[0]?.packageName ?? '');
  return Boolean(left.title && right.title && left.year && left.year === right.year
    && left.mediaKind === right.mediaKind && normalized(left.title) === normalized(right.title)
    && a.seasons.join(',') === b.seasons.join(','));
}

function foundUrls(node: Element): string[] {
  const values = [domText(node), ...[...node.querySelectorAll('a[href],textarea,input[value]')]
    .map(element => element.getAttribute('href') ?? ('value' in element ? String(element.value) : ''))];
  return [...new Set(values.flatMap(value => value.match(/https?:\/\/[^\s<>"']+/gi) ?? [])
    .map(value => value.replace(/[),.;]+$/, '')))];
}

function readDocument(document: Document, value: string): PageSnapshot {
  const sourceUrl = normalizeUrl(value);
  const story = document.querySelector('#full-story');
  const raw = clean(document.querySelector('#news-title')?.textContent);
  if (!story || !raw) throw new Error('Articolo DDLItalia non leggibile: verifica accesso e pagina.');
  const text = domText(story);
  if (!hasVideoReport(text) && !hasVideoReleaseHint(raw) && !isEpisodicTitle(raw)) {
    throw new Error('Contenuto non video: libri, software e contenuti solo audio non sono supportati.');
  }
  const info = identity(raw, text);
  const urls = foundUrls(story);
  const imdbId = urls.flatMap(value => {
    try {
      const url = new URL(value);
      return /^(?:www\.)?imdb\.com$/i.test(url.hostname)
        ? url.pathname.match(/^\/title\/(tt\d+)(?:\/|$)/)?.[1] ?? [] : [];
    } catch { return []; }
  })[0] ?? '';
  const locked = Boolean(story.querySelector('#thx [onclick*="tanksForNews"]'))
    || /necessario ringraziare per visualizzare/i.test(domText(story));
  const links = [...new Set(urls.map(normalizeArchiveUrl).filter((url): url is string => url !== null))];
  const collectors = urls.map(normalizeInteractiveCollectorUrl).filter((url): url is string => url !== null);
  const unsupportedCollectors = urls.filter(value => {
    if (normalizeInteractiveCollectorUrl(value)) return false;
    try { return /(?:^|\.)filecrypt\.(?:cc|co|to)$/i.test(new URL(value).hostname); } catch { return false; }
  });
  const report = [...story.querySelectorAll('.text_spoiler,pre,code')].map(domText)
    .filter(text => /\b(?:Video|Traccia video|Video track)\b/i.test(text)).join('\n');
  const hint = raw.replace(/\buntouche\b/gi, 'untouched');
  const password = domText(story).match(/^\s*(?:password(?:\s+(?:rar|archivio|archivi|estrazione))?|psw)\s*:\s*([^\r\n]+)$/im)?.[1] ?? '';
  const articleId = new URL(sourceUrl).pathname.match(/^\/(\d+)-/)![1]!;
  const variant: ReleaseVariant = {
    key: 'ddlitalia:' + articleId, packageName: raw, articleUrl: sourceUrl, articleId,
    password: clean(password), links, linksLoaded: !locked, locked,
    technical: parseTextReport(report, hint), collectors, unsupportedCollectors,
    ...(unsupportedCollectors.length ? { linkError: 'Filecrypt non è supportato da JSpider.' } : {}),
    ...(info.seasons.length === 1 ? { season: info.seasons[0]!, technicalSample: true } : {}),
  };
  return {
    siteId: definition.siteId, siteName: definition.siteName, sourceUrl,
    title: info.title, year: info.year, mediaKind: info.mediaKind, imdbId,
    variants: [variant], supportsThanks: true, thanksMode: 'selection', warnings: [],
  };
}

function markup(document: Document): string { return document.querySelector('#full-story')?.innerHTML ?? ''; }

function readPage(document: Document, value: string): PageSnapshot {
  const live = readDocument(document, value);
  const state = states.get(document);
  if (!state || state.sourceUrl !== live.sourceUrl || !sameTitle(live, state.pages.get(live.sourceUrl)!)) return live;
  if (state.markup !== markup(document)) {
    state.pages.set(live.sourceUrl, live);
    state.markup = markup(document);
  }
  return { ...state.pages.get(live.sourceUrl)!, variants: [...state.pages.values()].flatMap(page => page.variants), warnings: [...state.warnings] };
}

function client(document: Document) {
  const fetcher = document.defaultView?.fetch?.bind(document.defaultView) ?? globalThis.fetch;
  const request = async (url: string, init: RequestInit = {}) => {
    if (new URL(url).origin !== ORIGIN) throw new Error('Destinazione DDLItalia non autorizzata.');
    const response = await fetcher(url, {
      ...init, credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error('DDLItalia non disponibile (' + response.status + ').');
    return response.text();
  };
  const page = async (url: string) => {
    const parser = document.defaultView?.DOMParser ?? globalThis.DOMParser;
    const target = normalizeUrl(url);
    const d = new parser().parseFromString(await request(target), 'text/html');
    return { document: d, snapshot: readDocument(d, target) };
  };
  return { request, page };
}

function related(document: Document, primary: PageSnapshot): string[] {
  const reference = identity(primary.variants[0]!.packageName, domText(document.querySelector('#full-story')));
  return [...new Set([...document.querySelectorAll<HTMLAnchorElement>('.relate2 a[href],a.small_news[href],#full-story a[href]')].flatMap(anchor => {
    try {
      const target = normalizeUrl(new URL(anchor.getAttribute('href') ?? '', primary.sourceUrl).href);
      if (target === primary.sourceUrl) return [];
      const label = clean(anchor.querySelector('.relatedtitle')?.textContent
        ?? anchor.querySelector('img[alt]')?.getAttribute('alt') ?? anchor.textContent);
      const candidate = identity(label);
      return candidate.year === reference.year && candidate.mediaKind === reference.mediaKind
        && candidate.seasons.join(',') === reference.seasons.join(',')
        && reference.aliases.includes(normalized(candidate.title)) ? [target] : [];
    } catch { return []; }
  }))];
}

async function loadPage(document: Document, value: string): Promise<PageSnapshot> {
  const live = readDocument(document, value);
  const previous = states.get(document);
  const primary = previous?.sourceUrl === live.sourceUrl && previous.markup === markup(document)
    && sameTitle(live, previous.pages.get(live.sourceUrl)!)
    ? previous.pages.get(live.sourceUrl)! : live;
  const state = { sourceUrl: primary.sourceUrl, markup: markup(document), pages: new Map([[primary.sourceUrl, primary]]), warnings: [] as string[] };
  const targets = related(document, primary);
  if (targets.length > MAX_RELATED) state.warnings.push('Mostrati al massimo 20 articoli collegati.');
  const network = client(document);
  let next = 0;
  const results: Array<PageSnapshot | undefined> = new Array(Math.min(targets.length, MAX_RELATED));
  const reader = async () => {
    while (next < results.length) {
      const index = next++;
      try {
        const fresh = await network.page(targets[index]!);
        if (sameTitle(primary, fresh.snapshot)) results[index] = fresh.snapshot;
      } catch (reason) { state.warnings.push('Articolo collegato non letto: ' + (reason instanceof Error ? reason.message : 'errore sconosciuto')); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, results.length) }, reader));
  for (const page of results) if (page) state.pages.set(page.sourceUrl, page);
  if (markup(document) !== state.markup) return readPage(document, value);
  const latest = states.get(document);
  if (latest?.sourceUrl === state.sourceUrl && latest.markup === state.markup
    && sameTitle(primary, latest.pages.get(state.sourceUrl)!)) {
    for (const [target, page] of latest.pages) {
      const captured = state.pages.get(target);
      const requested = target === state.sourceUrl || targets.slice(0, MAX_RELATED).includes(target);
      if (requested && (!captured || captured.variants.some(variant => variant.locked))
        && !page.variants.some(variant => variant.locked) && sameTitle(primary, page)) {
        state.pages.set(target, page);
      }
    }
  }
  states.set(document, state);
  return readPage(document, value);
}

async function thankSelected(document: Document, value: string, variantKeys: readonly string[]): Promise<ThanksResult> {
  const current = readPage(document, value);
  const keys = [...new Set(variantKeys)];
  if (!keys.length || keys.some(key => !current.variants.some(variant => variant.key === key))) {
    throw new Error('Seleziona versioni disponibili prima di ringraziare.');
  }
  const existing = states.get(document);
  const state = existing?.sourceUrl === current.sourceUrl
    && sameTitle(current, existing.pages.get(current.sourceUrl)!) ? existing : {
      sourceUrl: current.sourceUrl, markup: markup(document),
      pages: new Map([[current.sourceUrl, current]]), warnings: [],
    };
  const network = client(document);
  const thanked: string[] = [], already: string[] = [];
  const failed: ThanksFailure[] = [];
  for (const key of keys) {
    const variant = current.variants.find(item => item.key === key)!;
    try {
      let fresh = (await network.page(variant.articleUrl!)).snapshot;
      if (!sameTitle(current, fresh)) throw new Error('Titolo, anno o stagione cambiati. Aggiorna il pannello.');
      const wasLocked = fresh.variants[0]!.locked;
      if (wasLocked) {
        let postError: unknown;
        try {
          await network.request(ORIGIN + '/engine/ajax/thankspro.php', {
            method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: new URLSearchParams({ thanks: 'tanksForNews', news_id: variant.articleId! }).toString(),
          });
        } catch (reason) { postError = reason; }
        fresh = (await network.page(variant.articleUrl!)).snapshot;
        if (!sameTitle(current, fresh) || fresh.variants[0]!.locked) {
          throw postError ?? new Error('Ringraziamento non confermato da DDLItalia.');
        }
      }
      state.pages.set(fresh.sourceUrl, fresh);
      (wasLocked ? thanked : already).push(key);
    } catch (reason) {
      failed.push({ key, error: reason instanceof Error ? reason.message : 'Ringraziamento non riuscito.' });
    }
  }
  states.set(document, state);
  return { context: readPage(document, value), thanks: { thanked, already, failed } };
}

export const ddlItaliaAdapter: ArticleAdapter = {
  id: definition.siteId, name: definition.siteName, patterns: [...definition.articleMatches],
  matches(value) { try { return Boolean(normalizeUrl(value)); } catch { return false; } },
  normalizeUrl, readPage, loadPage, thankSelected,
};
