import type { ArticlePage } from './read';
import { identityFromLabel, parseArticle, plainText, potentialMatch, sameIdentity } from './read';
import { articleId, normalizeArticleUrl } from './urls';

const MAX_PAGES = 3;
const MAX_ARTICLES = 20;
const CONCURRENCY = 3;
export type ReadDocument = (url: string) => Promise<Document>;

function searchUrl(primary: ArticlePage, page: number): string {
  const url = new URL('/index.php', primary.snapshot.sourceUrl);
  const title = primary.identity.title;
  url.search = new URLSearchParams({
    do: 'search', subaction: 'search', story: title.length < 3 ? title + ' ' + primary.identity.year : title,
    search_start: String(page), full_search: '0',
  }).toString();
  return url.href;
}

export async function discoverVersions(primary: ArticlePage, read: ReadDocument): Promise<{pages: ArticlePage[]; warnings: string[]}> {
  const warnings: string[] = [], pages: ArticlePage[] = [];
  if (!primary.identity.year) return {pages, warnings: ['Ricerca delle altre codifiche saltata: anno dell’articolo non identificato.']};
  if (primary.identity.mediaKind === 'tv' && !primary.identity.seasons.length) {
    return {pages, warnings: ['Altre codifiche non aggregate: stagione non identificata nel titolo. La versione corrente resta disponibile.']};
  }
  const candidates = new Map<string, string>();
  let pageCount = 1;
  for (let page = 1; page <= Math.min(pageCount, MAX_PAGES); page++) {
    try {
      const document = await read(searchUrl(primary, page));
      const anchors = [...document.querySelectorAll<HTMLAnchorElement>('main .card__title a[href]')];
      if (!anchors.length && !/(?:nessun|nessuno|nessuna|non.{0,80}(?:trovato|trovati)).{0,80}risultat|(?:trovati|trovato)\s+0\s+risultat/i.test(plainText(document.querySelector('main')))) {
        throw new Error('risultati non leggibili o ricerca temporaneamente limitata dal sito');
      }
      for (const anchor of anchors) {
        try {
          const url = normalizeArticleUrl(new URL(anchor.getAttribute('href') ?? '', primary.snapshot.sourceUrl).href);
          if (new URL(url).origin !== new URL(primary.snapshot.sourceUrl).origin) continue;
          const id = articleId(url);
          if (id === primary.snapshot.variants[0]!.articleId) continue;
          const kind = new URL(url).pathname.startsWith('/serie-tv/') ? 'tv' : 'movie';
          if (potentialMatch(primary.identity, identityFromLabel(anchor.textContent ?? '', kind))) candidates.set(id, url);
        } catch { /* Not a supported article result. */ }
      }
      for (const element of document.querySelectorAll('[onclick]')) {
        const number = Number(element.getAttribute('onclick')?.match(/\blist_submit\(\s*(\d+)\s*\)/)?.[1]);
        if (Number.isInteger(number) && number > pageCount) pageCount = number;
      }
      if (candidates.size >= MAX_ARTICLES) break;
    } catch (reason) {
      warnings.push('Altre codifiche non disponibili: ' + (reason instanceof Error ? reason.message : 'errore di lettura'));
      break;
    }
  }
  if (pageCount > MAX_PAGES || candidates.size > MAX_ARTICLES) warnings.push('Ricerca limitata a 3 pagine e 20 articoli dello stesso titolo.');
  const targets = [...candidates.values()].slice(0, MAX_ARTICLES);
  const results: Array<ArticlePage | undefined> = new Array(targets.length);
  let next = 0;
  const worker = async () => {
    while (next < targets.length) {
      const index = next++;
      try {
        const target = targets[index]!;
        const candidate = parseArticle(await read(target), target);
        if (sameIdentity(primary.identity, candidate.identity)) results[index] = candidate;
      } catch (reason) { warnings.push('Codifica collegata non letta: ' + (reason instanceof Error ? reason.message : 'errore di lettura')); }
    }
  };
  await Promise.all(Array.from({length: Math.min(CONCURRENCY, targets.length)}, worker));
  for (const result of results) if (result) pages.push(result);
  return {pages, warnings};
}
