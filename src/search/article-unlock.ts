import {exactArticleIdentity} from './comparison/targets';
import type { ThanksResult } from '../sites/contracts';
import { siteModules } from '../sites/registry';
import { getGlobalSearch, replaceSearchArticle } from './background';
import { withSiteTab } from './browser-transport';
import type { GlobalSearchState } from './contracts';
import { offersFromSnapshot } from './offers';
import { matchesGlobalIdentity } from './identity';

const pending = new Map<string, Promise<GlobalSearchState>>();
export async function unlockSearchArticle(id: string, offerId: string, options?: {exact:boolean}): Promise<GlobalSearchState> {
  const state = await getGlobalSearch(id);
  if (!state) throw new Error('Ricerca non più disponibile: ripeti la ricerca.');
  const offer = state.sites.flatMap(site => site.offers).find(item => item.id === offerId);
  if(options?.exact&&offer&&!exactArticleIdentity(state.query,offer.snapshot,offer.variant))throw new Error('Identità non certa: ringraziamento automatico escluso.');
  if (!offer?.canThank || !offer.variant.locked) throw new Error('Articolo da ringraziare non disponibile nella ricerca.');
  const key = JSON.stringify([id, offer.siteId, offer.articleUrl]);
  const existing = pending.get(key);
  if (existing) return existing;
  const operation = (async () => {
    const result = await withSiteTab(offer.siteId, async tabId => {
      const response = await chrome.tabs.sendMessage(tabId, {
        target: 'content', action: 'search.article', siteId: offer.siteId, url: offer.articleUrl,
        ...(options?.exact?{requireExactIdentity:true}:{}),
        thank: true, variantKeys: [offer.sourceKey], expectedQuery: state.query,
        ...(offer.metadataLocked ? { expandContainer: true } : {}),
      }) as { ok: boolean; data?: ThanksResult; error?: { message?: string } };
      if (!response?.ok || !response.data) throw new Error(response?.error?.message || 'Ringraziamento non riuscito.');
      return response.data;
    }, { waitForCompletion: true });
    if (result.thanks.failed.length) throw new Error(result.thanks.failed.map(item => item.error).join(' '));
    const articlePublishedOn = result.context.articlePublishedOn ?? offer.snapshot.articlePublishedOn;
    const fresh = articlePublishedOn ? { ...result.context, articlePublishedOn } : result.context;
    const adapter = siteModules.find(site => site.definition.siteId === offer.siteId)?.article;
    if (!adapter || fresh.siteId !== offer.siteId || adapter.normalizeUrl(fresh.sourceUrl) !== adapter.normalizeUrl(offer.articleUrl)) {
      throw new Error('L’articolo restituito non corrisponde a quello richiesto.');
    }
    const keys = result.thanks.replacements?.[offer.sourceKey] ?? [offer.sourceKey];
    const unlocked = fresh.variants.filter(variant => keys.includes(variant.key));
    if (!unlocked.length || unlocked.some(variant => variant.locked)) throw new Error('Il sito non ha ancora sbloccato la versione. Riprova.');
    if (!unlocked.some(variant => matchesGlobalIdentity(state.query, fresh, variant).matches)) {
      throw new Error('Identità dell’articolo cambiata: ripeti la ricerca.');
    }
    return replaceSearchArticle(id, offerId, offersFromSnapshot(state.query, fresh, offer.articleUrl));
  })();
  pending.set(key, operation);
  try { return await operation; }
  finally { if (pending.get(key) === operation) pending.delete(key); }
}
