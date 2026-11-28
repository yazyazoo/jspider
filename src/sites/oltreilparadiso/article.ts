import type { PageSnapshot } from '../../domain/models';
import type { ArticleAdapter } from '../contracts';
import { discoverVersions } from './discovery';
import { parseArticle, sameIdentity, type ArticlePage } from './read';
import { definition, matchesArticleUrl, normalizeArticleUrl } from './urls';

interface State { sourceUrl: string; markup: string; primary: ArticlePage; pages: ArticlePage[]; warnings: string[] }
const states = new WeakMap<Document, State>();
const revisions = new WeakMap<Document, number>();
const markup = (document: Document) => (document.querySelector('article.page .page__header')?.innerHTML ?? '')
  + '\n' + (document.querySelector('article.page .page__text')?.innerHTML ?? '');

function readPage(document: Document, value: string): PageSnapshot {
  const live = parseArticle(document, value);
  const state = states.get(document);
  if (!state || state.sourceUrl !== live.snapshot.sourceUrl || state.markup !== markup(document)
    || !sameIdentity(state.primary.identity, live.identity)) return live.snapshot;
  return {
    ...live.snapshot,
    variants: [live, ...state.pages].flatMap(page => page.snapshot.variants),
    warnings: [...(live.snapshot.warnings ?? []), ...state.warnings,
      ...state.pages.flatMap(page => page.snapshot.warnings ?? [])],
  };
}

async function loadPage(document: Document, value: string): Promise<PageSnapshot> {
  const primary = parseArticle(document, value);
  const originalMarkup = markup(document);
  const revision = (revisions.get(document) ?? 0) + 1;
  revisions.set(document, revision);
  const origin = new URL(primary.snapshot.sourceUrl).origin;
  const fetcher = document.defaultView?.fetch?.bind(document.defaultView) ?? globalThis.fetch;
  const parser = document.defaultView?.DOMParser ?? globalThis.DOMParser;
  const read = async (url: string) => {
    if (new URL(url).origin !== origin) throw new Error('Origine del sito non autorizzata.');
    const response = await fetcher(url, {
      method: 'GET', credentials: 'same-origin', redirect: 'error',
      cache: 'no-store', signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return new parser().parseFromString(await response.text(), 'text/html');
  };
  const found = await discoverVersions(primary, read);
  if (revisions.get(document) === revision && markup(document) === originalMarkup) {
    states.set(document, {
      sourceUrl: primary.snapshot.sourceUrl, markup: originalMarkup, primary,
      pages: found.pages, warnings: found.warnings,
    });
  }
  return readPage(document, value);
}

export const oltreIlParadisoAdapter: ArticleAdapter = {
  id: definition.siteId, name: definition.siteName, patterns: [...definition.articleMatches],
  matches: matchesArticleUrl, normalizeUrl: normalizeArticleUrl, readPage, loadPage,
};
