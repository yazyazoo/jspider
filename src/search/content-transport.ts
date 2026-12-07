import {exactArticleIdentity} from './comparison/targets';
import type { PageSnapshot } from '../domain/models';
import { identityFromLabel } from '../domain/release-identity';
import { domText } from '../domain/text-report';
import { siteModules } from '../sites/registry';
import type { GlobalQuery, DocumentReader } from './contracts';
import { matchesGlobalIdentity } from './identity';
import { searchSite } from './providers';
import config from './config.json';
import { withArticlePublishedOn } from './article-publication';

type Request = { action?: string; siteId?: string; url?: string; query?: GlobalQuery; expectedQuery?: GlobalQuery; requestId?: string; requireExactIdentity?: boolean; thank?: boolean; expandContainer?: boolean; variantKeys?: string[] };
const active = new Map<string, AbortController>();
function withTitleAliases(snapshot: PageSnapshot, document: Document): PageSnapshot {
  return { ...withArticlePublishedOn(snapshot, document), titleAliases: identityFromLabel(snapshot.title, snapshot.mediaKind || 'movie', domText(document.body), snapshot.imdbId).aliases };
}

export function createSiteDocumentReader(origin: string, signal?: AbortSignal, fetcher: typeof fetch = (url, init) => globalThis.fetch(url, init), allowedOrigins: readonly string[] = [origin]): DocumentReader {
  return async (value) => {
    const url = new URL(value);
    if (!allowedOrigins.includes(url.origin) || url.username || url.password) throw new Error('Destinazione del sito non autorizzata.');
    const signals = [AbortSignal.timeout(config.requestTimeoutMs), ...(signal ? [signal] : [])];
    const target = new URL(url.pathname + url.search, origin);
    const response = await fetcher(target.href, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal: AbortSignal.any(signals) });
    if (!response.ok) throw new Error(response.status === 401 || response.status === 403
      ? 'Accesso richiesto o verifica del sito (HTTP ' + response.status + ').'
      : 'Sito non disponibile (HTTP ' + response.status + ').');
    if (response.redirected || (response.url && new URL(response.url).origin !== origin)) throw new Error('Redirect del sito non autorizzato.');
    return { document: new DOMParser().parseFromString(await response.text(), 'text/html'), url: url.href };
  };
}

export async function handleSearchContent(message: Request, currentOrigin: string): Promise<unknown> {
  if (message.action === 'search.cancel') {
    if (message.requestId) active.get(message.requestId)?.abort();
    return null;
  }
  const site = siteModules.find(module => module.definition.siteId === message.siteId);
  if (!site?.definition.origins.includes(currentOrigin)) throw new Error('Contesto del sito non autorizzato.');
  if (message.action === 'search.ping') return true;
  const controller = new AbortController();
  const id = message.requestId ?? crypto.randomUUID();
  active.set(id, controller);
  const read = createSiteDocumentReader(currentOrigin, controller.signal, undefined, site.definition.origins);
  try {
    if (message.action === 'search.run') {
      if (!message.query) throw new Error('Ricerca mancante.');
      return await searchSite(site.definition.siteId, message.query, read, () => {
        void chrome.runtime.sendMessage({ target: 'background', action: 'search.progress', requestId: id }).catch(() => undefined);
      });
    }
    if (message.action !== 'search.article' || !message.url || !site.article?.matches(message.url)) {
      throw new Error('Articolo non valido.');
    }
    const canonical = new URL(site.article.normalizeUrl(message.url));
    const url = new URL(canonical.pathname + canonical.search, currentOrigin).href;
    const page = await read(url);
    const snapshot = withTitleAliases(site.article.readPage(page.document, url), page.document);
    if (!message.thank) return snapshot;
    const keys = message.variantKeys ?? [];
    if(message.requireExactIdentity && (!message.expectedQuery || !snapshot.variants.some(variant=>(keys.includes(variant.key)||message.expandContainer)&&exactArticleIdentity(message.expectedQuery!,snapshot,variant))))throw new Error('Identità non certa alla rilettura: nessun ringraziamento automatico.');
    if (!keys.length) throw new Error('Seleziona la versione da ringraziare.');
    if (keys.some(key => !snapshot.variants.some(variant => variant.key === key))) {
      if (message.expandContainer && snapshot.thanksMode === 'validate-selection' && snapshot.variants.length
        && snapshot.variants.every(variant => !variant.locked)) {
        if (!message.expectedQuery || !snapshot.variants.some(variant => matchesGlobalIdentity(message.expectedQuery!, snapshot, variant).matches)) {
          throw new Error('Identità dell’articolo cambiata: ripeti la ricerca.');
        }
        return { context: snapshot, thanks: { thanked: [], already: keys, failed: [],
          replacements: Object.fromEntries(keys.map(key => [key, snapshot.variants.map(variant => variant.key)])) } };
      }
      throw new Error('La versione è cambiata: ripeti la ricerca.');
    }
    if (!message.expectedQuery || snapshot.variants.some(variant => keys.includes(variant.key) && !matchesGlobalIdentity(message.expectedQuery!, snapshot, variant).matches)) throw new Error('Identità dell’articolo cambiata: ripeti la ricerca prima di ringraziare.');
    if (site.article.thankSelected) {
      const result = await site.article.thankSelected(page.document, url, keys);
      const articlePublishedOn = result.context.articlePublishedOn ?? snapshot.articlePublishedOn;
      if (articlePublishedOn) result.context = { ...result.context, articlePublishedOn };
      const refreshedKeys = keys.flatMap(key => result.thanks.replacements?.[key] ?? [key]);
      if (result.context.variants.some(variant => refreshedKeys.includes(variant.key) && !matchesGlobalIdentity(message.expectedQuery!, result.context, variant).matches)) {
        const freshPage = await read(url);
        result.context = withTitleAliases(site.article.readPage(freshPage.document, url), freshPage.document);
      }
      if (articlePublishedOn && !result.context.articlePublishedOn) {
        result.context = { ...result.context, articlePublishedOn };
      }
      return result;
    }
    if (snapshot.variants.some(variant => keys.includes(variant.key) && variant.locked)) throw new Error('Sblocca prima le versioni sul sito.');
    return { context: snapshot, thanks: { already: keys, thanked: [], failed: [] } };
  } finally {
    if (active.get(id) === controller) active.delete(id);
  }
}
