import type { PageSnapshot } from '../../domain/models';
import { identityFromLabel, potentialMatch, sameIdentity } from '../../domain/release-identity';
import type { ArticleAdapter, SiteDefinition, ThanksResult } from '../contracts';
import type { DleProfile } from './profile';
import { createUrlPolicy } from './urls';
import { parseDleArticle, type DlePage } from './read';
import { createDleClient } from './network';
import { isEpisodicTitle } from '../video-scope';
import config from './config.json';

interface State { primary: DlePage; pages: Map<string, DlePage>; fingerprint: string; warnings: string[] }

export function createDleAdapter(definition: SiteDefinition, profile: DleProfile,
  reader: typeof parseDleArticle = parseDleArticle): ArticleAdapter {
  const policy = createUrlPolicy(definition, profile);
  const states = new WeakMap<Document, State>();
  const revisions = new WeakMap<Document, number>();
  const fingerprint = (document: Document) => [profile.titleSelector, profile.bodySelector, profile.categorySelector]
    .map(selector => [...document.querySelectorAll(selector)].map(node => node.innerHTML).join('\n')).join('\n');
  const snapshot = (state: State): PageSnapshot => ({
    ...state.primary.snapshot, variants: [...state.pages.values()].flatMap(page => page.snapshot.variants),
    warnings: [...new Set([...state.warnings, ...[...state.pages.values()].flatMap(page => page.snapshot.warnings ?? [])])],
  });
  function stateFor(document: Document, value: string): State {
    const url = policy.normalize(value);
    const old = states.get(document);
    if (old && old.fingerprint === fingerprint(document)
      && policy.id(old.primary.snapshot.sourceUrl) === policy.id(url)) return old;
    const primary = reader(document, value, definition, profile);
    return { primary, pages: new Map([[primary.snapshot.sourceUrl, primary]]), fingerprint: fingerprint(document), warnings: [] };
  }
  function readPage(document: Document, value: string): PageSnapshot { return snapshot(stateFor(document, value)); }
  async function loadPage(document: Document, value: string): Promise<PageSnapshot> {
    const state = stateFor(document, value);
    const revision = (revisions.get(document) ?? 0) + 1;
    revisions.set(document, revision);
    const primary = state.primary;
    const targets = new Map<string, string>();
    const canDiscover = primary.identity.year && (primary.identity.mediaKind !== 'tv' || primary.identity.seasons.length);
    const seasonsKnownInPage = Boolean(primary.identity.year) && primary.identity.mediaKind === 'tv'
      && primary.snapshot.variants.length > 0
      && primary.snapshot.variants.every(variant => Number.isSafeInteger(variant.season) && variant.season! >= 0);
    function collect(document: Document, selector: string) {
      for (const anchor of document.querySelectorAll(selector)) {
        try {
          const target = policy.normalize(new URL(anchor.getAttribute('href') ?? '', value).href, true);
          const id = policy.id(target);
          if (id === primary.snapshot.variants[0]!.articleId) continue;
          const label = anchor.querySelector('.relatedtitle')?.textContent
            ?? anchor.querySelector('img[alt]')?.getAttribute('alt') ?? anchor.textContent ?? '';
          const kind = isEpisodicTitle(label) ? 'tv' : policy.kind(new URL(target).pathname) ?? primary.identity.mediaKind;
          if (potentialMatch(primary.identity, identityFromLabel(label.trim(), kind))) targets.set(id, target);
        } catch { /* Ignore indexes, other categories and external links. */ }
      }
    }
    if (canDiscover) collect(document, profile.relatedSelector);
    else if (!seasonsKnownInPage) state.warnings.push('Altre codifiche non aggregate: anno o stagione non identificati.');
    const client = createDleClient(document, value, definition, profile, reader);
    if (canDiscover && !targets.size && profile.searchResultSelector) {
      let pages = 1;
      for (let page = 1; page <= Math.min(pages, config.maxSearchPages); page++) {
        const url = new URL('/index.php', policy.canonicalOrigin);
        url.search = new URLSearchParams({ do: 'search', subaction: 'search', story: primary.identity.title,
          titleonly: '3', full_search: '1', all_word_seach: '1', search_start: String(page),
          result_from: String((page - 1) * config.searchPageSize + 1) }).toString();
        try {
          const results = await client.readDocument(url.href);
          collect(results, profile.searchResultSelector);
          for (const control of results.querySelectorAll('[onclick]')) {
            const number = Number(control.getAttribute('onclick')?.match(/\blist_submit\(\s*(\d+)\s*\)/)?.[1]);
            if (Number.isInteger(number) && number > pages) pages = number;
          }
          if (targets.size >= config.maxRelated) break;
        } catch (reason) {
          state.warnings.push('Ricerca codifiche del titolo non disponibile: ' + (reason instanceof Error ? reason.message : 'errore'));
          break;
        }
      }
      if (pages > config.maxSearchPages) state.warnings.push('Ricerca codifiche limitata a ' + config.maxSearchPages + ' pagine.');
    }
    if (targets.size > config.maxRelated) state.warnings.push('Lettura limitata a ' + config.maxRelated + ' codifiche dello stesso titolo.');
    const selected = [...targets.values()].slice(0, config.maxRelated);
    const results: Array<DlePage | undefined> = new Array(selected.length);
    let next = 0;
    async function worker() {
      while (next < selected.length) {
        const index = next++;
        try {
          const page = await client.read(selected[index]!);
          if (sameIdentity(primary.identity, page.identity)) results[index] = page;
        } catch (reason) {
          state.warnings.push('Codifica collegata non letta: ' + (reason instanceof Error ? reason.message : 'errore'));
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(config.concurrency, selected.length) }, worker));
    if (revisions.get(document) !== revision || fingerprint(document) !== state.fingerprint) return readPage(document, value);
    const pages = new Map([[primary.snapshot.sourceUrl, primary]]);
    for (const page of results) if (page) pages.set(page.snapshot.sourceUrl, page);
    const updated = { ...state, pages };
    states.set(document, updated);
    return snapshot(updated);
  }
  async function thankSelected(document: Document, value: string, variantKeys: readonly string[]): Promise<ThanksResult> {
    const state = stateFor(document, value);
    const selected = [...new Set(variantKeys)];
    const variants = snapshot(state).variants;
    if (!selected.length || selected.some(key => !variants.some(variant => variant.key === key))) {
      throw new Error('Seleziona versioni disponibili prima di ringraziare.');
    }
    const revision = (revisions.get(document) ?? 0) + 1;
    revisions.set(document, revision);
    const client = createDleClient(document, value, definition, profile, reader);
    const thanked: string[] = [], already: string[] = [], failed: Array<{ key: string; error: string }> = [];
    const groups = new Map<string, string[]>();
    for (const key of selected) {
      const url = variants.find(variant => variant.key === key)!.articleUrl!;
      groups.set(url, [...(groups.get(url) ?? []), key]);
    }
    const remember = (page: DlePage) => {
      state.pages.set(page.snapshot.sourceUrl, page);
      if (page.snapshot.sourceUrl === state.primary.snapshot.sourceUrl) state.primary = page;
    };
    for (const [articleUrl, keys] of groups) {
      const variant = variants.find(variant => variant.key === keys[0])!;
      try {
        let page = await client.read(articleUrl);
        if (!sameIdentity(state.primary.identity, page.identity)) throw new Error('Titolo, anno o stagione cambiati: aggiorna JSpider.');
        if (fingerprint(document) !== state.fingerprint) throw new Error('Articolo modificato: aggiorna JSpider.');
        remember(page);
        const selectedVariants = () => keys.map(key => {
          const fresh = page.snapshot.variants.find(variant => variant.key === key);
          if (!fresh) throw new Error('Versione non più disponibile: aggiorna JSpider.');
          return fresh;
        });
        const locked = selectedVariants().some(variant => variant.locked);
        if (locked) {
          let postError: unknown;
          try {
            await client.request(policy.canonicalOrigin + config.thanksEndpoint, {
              method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
              body: new URLSearchParams({ thanks: 'tanksForNews', news_id: variant.articleId! }).toString(),
            });
          } catch (reason) { postError = reason; }
          page = await client.read(articleUrl);
          if (!sameIdentity(state.primary.identity, page.identity)) throw new Error('Titolo, anno o stagione cambiati: aggiorna JSpider.');
          remember(page);
          if (selectedVariants().some(variant => variant.locked)) {
            throw postError ?? new Error('Ringraziamento non confermato da ' + definition.siteName + '.');
          }
        }
        (locked ? thanked : already).push(...keys);
      } catch (reason) {
        failed.push(...keys.map(key => ({ key, error: reason instanceof Error ? reason.message : 'Ringraziamento non riuscito.' })));
      }
    }
    if (revisions.get(document) === revision && fingerprint(document) === state.fingerprint) states.set(document, state);
    return { context: readPage(document, value), thanks: { thanked, already, failed } };
  }
  return {
    id: definition.siteId, name: definition.siteName, patterns: [...definition.articleMatches],
    matches(value) { try { return Boolean(policy.normalize(value)); } catch { return false; } },
    normalizeUrl: value => policy.normalize(value), readPage, loadPage, thankSelected,
  };
}
