import { domText } from '../domain/text-report';
import { siteModules } from '../sites/registry';
import type { SiteModule } from '../sites/contracts';
import type { DocumentReader, GlobalQuery, SiteSearchResult } from './contracts';
import { matchesSearchLabel } from './identity';
import { offersFromSnapshot } from './offers';
export { hostAvailability } from './offers';
import bounds from './config.json';
import providerConfig from './providers.config.json';

interface ProviderConfig {
  path: string; queryParameter: string; pageParameter: string; pageSize: number;
  parameters: Record<string, string>; resultSelector: string; emptySelector?: string;
}
function configuration(siteId: string): { module: SiteModule; config: ProviderConfig } {
  const module = siteModules.find(item => item.definition.siteId === siteId);
  const config = (providerConfig as Record<string, ProviderConfig>)[siteId];
  if (!module?.article || !config) throw new Error('Sito non supportato: ' + siteId);
  return { module, config };
}

export function buildSearchUrl(siteId: string, query: GlobalQuery, page = 1): string {
  const { module, config } = configuration(siteId);
  const url = new URL(config.path, module.definition.origins[0]);
  url.search = new URLSearchParams(config.parameters).toString();
  url.searchParams.set(config.queryParameter, query.title.trim().length < 3
    ? `${query.title.trim()} ${query.year}`.trim() : query.title.trim());
  url.searchParams.set(config.pageParameter, String(page));
  if (config.pageParameter === 'search_start' && config.parameters.full_search === '1') {
    url.searchParams.set('result_from', String((page - 1) * config.pageSize + 1));
  }
  return url.href;
}

function authorizedUrl(value: string, module: SiteModule): string {
  const url = new URL(value);
  if (!module.definition.origins.includes(url.origin) || url.username || url.password || url.port) {
    throw new Error('Risposta da un’origine non autorizzata.');
  }
  return url.href;
}

function authenticationRequired(document: Document, url: string, hasContent: boolean): boolean {
  if (hasContent) return false; // Most sites include a login form in their public header.
  const title = [document.title, ...[...document.querySelectorAll('h1,h2')].map(node => node.textContent)].join(' ');
  const text = domText(document.querySelector('main, #dle-content') ?? document.body);
  return /\/(?:login|signin|auth)(?:\/|$)/i.test(new URL(url).pathname)
    || /(?:accedi|accesso|login|log in|sign in).{0,50}(?:richiest|necessari|continu|account)|^(?:\s*login\s*)$/i.test(title.trim())
    || Boolean(document.querySelector('input[type="password"]')
      && (/\b(?:login|accedi|accesso|sign in)\b/i.test(title)
        || /(?:devi|necessario|effettua).{0,50}(?:login|acced|accesso)|(?:log in|sign in) to continue/i.test(text)
        || document.querySelector('form[action*="login"], input[name="login_name"]')));
}

function knownEmpty(document: Document, extraSelector?: string): boolean {
  const text = [document.querySelector('main, #dle-content, #search-results') ?? document.body,
    ...document.querySelectorAll(['.berror', '.berrors', extraSelector].filter(Boolean).join(', '))].map(node => domText(node)).join('\n');
  return /nessun[oa]?\s+(?:risultat|articol|titolo)|non\s+(?:è\s+stato\s+)?trovat[oaie]|(?:trovat[oi]|found)\s*:?\s*0\s*(?:risultat|result)|no\s+(?:results|items|titles)\s*(?:found)?|ricerca(?:\s+nel\s+sito)?\s+non\s+ha\s+prodotto|the\s+search\s+did\s+not\s+return\s+any\s+results/i.test(text);
}

function lastPage(document: Document, current: number, searchUrl: string, config: ProviderConfig): number {
  let last = current;
  for (const node of document.querySelectorAll('[onclick]')) {
    const number = Number(node.getAttribute('onclick')?.match(/\blist_submit\(\s*(\d+)\s*\)/)?.[1]);
    if (Number.isSafeInteger(number) && number > last) last = number;
  }
  const search = new URL(searchUrl);
  for (const anchor of document.querySelectorAll('a[href]')) {
    try {
      const url = new URL(anchor.getAttribute('href') ?? '', searchUrl);
      if (url.origin !== search.origin || url.pathname !== search.pathname) continue;
      if (url.searchParams.get(config.queryParameter) !== search.searchParams.get(config.queryParameter)) continue;
      const number = Number(url.searchParams.get(config.pageParameter));
      if (Number.isSafeInteger(number) && number > last) last = number;
    } catch { /* Ignore unrelated links. */ }
  }
  return last;
}

/** Read-only title search. Article loaders/thanks deliberately stay outside this path. */
export async function searchSite(siteId: string, query: GlobalQuery, read: DocumentReader,
  onProgress?: () => void): Promise<SiteSearchResult> {
  const module = siteModules.find(item => item.definition.siteId === siteId);
  const result: SiteSearchResult = { siteId, siteName: module?.definition.siteName ?? siteId, status: 'empty', offers: [] };
  const messages: string[] = [];
  try {
    const { module, config } = configuration(siteId);
    if (!query.title.trim()) throw new Error('Titolo della ricerca mancante.');
    const adapter = module.article!;
    const candidates = new Set<string>();
    let pages = 1;
    for (let page = 1; page <= Math.min(pages, bounds.maxSearchPages); page++) {
      const searchUrl = buildSearchUrl(siteId, query, page);
      const response = await read(searchUrl);
      authorizedUrl(response.url, module);
      const anchors = [...response.document.querySelectorAll(config.resultSelector)];
      if (authenticationRequired(response.document, response.url, anchors.length > 0 || knownEmpty(response.document, config.emptySelector))) {
        result.status = 'authentication-required'; result.message = 'Accedi a ' + result.siteName + ' e riprova.'; return result;
      }
      if (!anchors.length && !knownEmpty(response.document, config.emptySelector)) throw new Error('Risultati di ricerca non leggibili o sito temporaneamente limitato.');
      for (const anchor of anchors) {
        try {
          const href = anchor.getAttribute('href');
          if (!href) continue;
          const url = authorizedUrl(new URL(href, response.url).href, module);
          if (!adapter.matches(url)) continue;
          const normalized = authorizedUrl(adapter.normalizeUrl(url), module);
          const label = anchor.querySelector('.relatedtitle, h1, h2, h3')?.textContent ?? anchor.textContent ?? '';
          if (matchesSearchLabel(query, label)) candidates.add(normalized);
        } catch { /* A result may point to an unsupported category or external origin. */ }
      }
      pages = Math.max(pages, lastPage(response.document, page, searchUrl, config));
      if (pages > bounds.maxSearchPages || candidates.size > bounds.maxArticlesPerSite) result.truncated = true;
      if (candidates.size >= bounds.maxArticlesPerSite) {
        if (page < pages) result.truncated = true;
        break;
      }
    }
    onProgress?.();
    for (const articleUrl of [...candidates].slice(0, bounds.maxArticlesPerSite)) {
      try {
        const response = await read(articleUrl);
        const finalUrl = authorizedUrl(response.url, module);
        if (!adapter.matches(finalUrl) || adapter.normalizeUrl(finalUrl) !== articleUrl) {
          if (authenticationRequired(response.document, finalUrl, false)) {
            result.status = 'authentication-required'; messages.push('Accedi a ' + result.siteName + ' e riprova.'); break;
          }
          throw new Error('L’articolo restituito non corrisponde a quello richiesto.');
        }
        const hasArticle = Boolean(response.document.querySelector('[data-rel-panel], [data-hl], #news-title, #full-story, article.page .page__header h1, .short-item .short-head h1, #dle-content article.full .fone'));
        if (authenticationRequired(response.document, finalUrl, hasArticle)) {
          result.status = 'authentication-required'; messages.push('Accedi a ' + result.siteName + ' e riprova.'); break;
        }
        const snapshot = adapter.readPage(response.document, finalUrl);
        const offers = offersFromSnapshot(query, snapshot, articleUrl, domText(response.document.body));
        if (offers.some(offer => offer.identityUncertain)) messages.push('Metadati incompleti: alcune offerte sono provvisorie.');
        result.offers.push(...offers);
      } catch (reason) {
        result.status = 'error'; messages.push('Articolo non letto: ' + (reason instanceof Error ? reason.message : 'errore di lettura'));
      }
    }
    if (result.status !== 'authentication-required' && result.status !== 'error') {
      result.status = result.offers.length ? 'complete' : 'empty';
    }
  } catch (reason) {
    result.status = 'error'; messages.push(reason instanceof Error ? reason.message : 'Ricerca non disponibile.');
  }
  if (result.truncated) messages.push('Ricerca limitata a ' + bounds.maxSearchPages + ' pagine e ' + bounds.maxArticlesPerSite + ' articoli per sito.');
  if (messages.length) result.message = [...new Set(messages)].join(' ');
  return result;
}
