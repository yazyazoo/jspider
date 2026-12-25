import { isOfferSelectable } from './selection';
import type { ThanksResult } from '../sites/contracts';
import { collectionSources } from './collection';
import type { PageSnapshot, ReleaseVariant } from '../domain/models';
import type { GlobalFollowSelection, GlobalOffer, GlobalSelection } from './contracts';
import type { FollowDeliveryPath } from '../domain/tcs-follow-sources';
import { collectionSnapshot, invalidateOffers, mergeArticleResult, uniqueArchiveOffers } from './collection';
import { cancelGlobalSearch, getGlobalSearch } from './background';
import { withSiteTab } from './browser-transport';
import { ARCHIVE_HOSTS, selectArchiveLinks, type ArchiveHost } from '../domain/archive-links';
import { normalizeLfiCryptUrl } from '../sites/laforestaincantata/lficrypt';
import { collectorLabels } from '../collectors/registry';

const prefix = 'jspider.collection.';
const pending = new Map<string, Promise<unknown>>();
async function save(selection: GlobalSelection): Promise<void> {
  await chrome.storage.session.set({ [prefix + selection.id]: selection });
}
export async function getCollection(id: string): Promise<GlobalSelection> {
  const stored = (await chrome.storage.session.get(prefix + id))[prefix + id] as GlobalSelection | undefined;
  if (!stored || stored.id !== id || !Array.isArray(stored.offers)) throw new Error('Raccolta non più disponibile: ripeti la ricerca globale.');
  return stored;
}
export function collectionFollowSelections(
  collection: GlobalSelection,
  variants: readonly ReleaseVariant[],
  resolvedPaths: ReadonlyMap<string, FollowDeliveryPath>,
): GlobalFollowSelection[] {
  return variants.map(variant => {
    const offer = collection.offers.find(candidate => candidate.id === variant.key);
    if (!offer) throw new Error('Provenienza della versione non disponibile: ripeti la ricerca.');
    if (offer.manualCollector === 'keepshield') throw new Error('KeepShield non è disponibile per Follow.');
    if (offer.manualCollector) {
      throw new Error(`${collectorLabels[offer.manualCollector]} non è disponibile per Follow: i cookie dello sblocco manuale possono scadere.`);
    }
    const resolution = variant.technical.resolution;
    if (resolution !== 1080 && resolution !== 2160) throw new Error('Qualità Follow non valida.');
    const articleUrl = offer.articleUrl;
    const resolvedPath = resolvedPaths.get(variant.key);
    const lficrypt = variant.collectors?.map(normalizeLfiCryptUrl).find((url): url is string => url !== null);
    if (!resolvedPath && !lficrypt && offer.host !== 'available') {
      throw new Error('Percorso di consegna Follow non risolto: sblocca il contenitore selezionato.');
    }
    return {
      key: variant.key,
      siteId: offer.siteId,
      articleUrl,
      sourceVariantKey: offer.sourceKey,
      quality: `${resolution}p` as const,
      deliveryPath: resolvedPath ?? offer.deliveryPath ?? (lficrypt
        ? {type: 'lficrypt', entryUrl: lficrypt, lastUnlockedUrl: lficrypt}
        : {type: 'direct', entryUrl: articleUrl, lastUnlockedUrl: articleUrl}),
    };
  });
}
export async function importSearchSelection(id: string, ids: string[]): Promise<{ url: string }> {
  const state = await getGlobalSearch(id);
  if (!state) throw new Error('Ricerca non più disponibile.');
  const uniqueIds = [...new Set(ids)];
  const all = state.sites.flatMap(site => site.offers);
  if (!uniqueIds.length || uniqueIds.some(id => !all.some(offer => offer.id === id && isOfferSelectable(offer)))) throw new Error('Seleziona versioni disponibili nella ricerca.');
  const offers = uniqueArchiveOffers(all.filter(offer => uniqueIds.includes(offer.id)));
  const selection: GlobalSelection = { id: crypto.randomUUID(), query: state.query, offers };
  await save(selection);
  await cancelGlobalSearch(id).catch(() => undefined);
  return { url: chrome.runtime.getURL('sidebar.html?collection=' + encodeURIComponent(selection.id)) };
}
export async function validateCollectionSubmission(id: string, variants: unknown, hosts: unknown) {
  const collection = await getCollection(id);
  if (!Array.isArray(variants) || !variants.length) throw new Error('Seleziona almeno una versione della raccolta.');
  if (!Array.isArray(hosts) || !hosts.length || hosts.some(host=>typeof host!=='string'||!ARCHIVE_HOSTS.includes(host as ArchiveHost)) || new Set(hosts).size!==hosts.length) {
    throw new Error('Seleziona uno o più host supportati: Filestore e/o Terabytez.');
  }
  const selected = variants as ReleaseVariant[];
  const selectedHosts=hosts as ArchiveHost[];
  const sources = collectionSources(collection, selected);
  if (selected.some(variant => collection.offers.find(offer => offer.id === variant.key)?.host === 'absent')) throw new Error('Una versione non è più disponibile: rileggi gli articoli o scegli un’alternativa.');
  for(const variant of selected)if(!selectArchiveLinks(variant.links,selectedHosts).length){
    const labels=selectedHosts.map(host=>host==='filestore.me'?'Filestore':'Terabytez').join(' o ');
    throw new Error(`${labels} non è disponibile per ${variant.packageName}.`);
  }
  if (uniqueArchiveOffers(selected.map(variant => ({ ...collection.offers.find(offer => offer.id === variant.key)!, variant }))).length !== selected.length) throw new Error('Link duplicati tra versioni: scegli una sola sorgente.');
  return sources;
}
async function readArticle(offer: GlobalOffer, query: GlobalSelection['query'], keys?: string[]): Promise<ThanksResult> {
  return withSiteTab(offer.siteId, async tabId => {
    const response = await chrome.tabs.sendMessage(tabId, {
      target: 'content', action: 'search.article', siteId: offer.siteId, url: offer.articleUrl,
      ...(keys ? { thank: true, variantKeys: keys, expectedQuery: query } : {}),
    }) as { ok: boolean; data?: ThanksResult | PageSnapshot; error?: { message?: string } };
    if (!response.ok || !response.data) throw new Error(response.error?.message ?? 'Lettura articolo non riuscita.');
    if (keys) return response.data as ThanksResult;
    return { context: response.data as PageSnapshot, thanks: { thanked: [], already: [], failed: [] } };
  }, { waitForCompletion: Boolean(keys) });
}
export async function handleCollectionPage(id: string, action: string, keys: string[] = []): Promise<unknown> {
  const previous = pending.get(id) ?? Promise.resolve();
  const operation = previous.catch(() => undefined).then(async () => {
    let selection = await getCollection(id);
    if (action === 'snapshot') return collectionSnapshot(selection);
    if (action !== 'thank' && action !== 'refresh') throw new Error('Azione raccolta non supportata.');
    const selected = action === 'refresh' ? selection.offers : selection.offers.filter(offer => keys.includes(offer.id));
    if (!selected.length) throw new Error('Seleziona le versioni da confermare.');
    const groups = new Map<string, GlobalOffer[]>();
    selected.forEach(offer => {
      const key = offer.siteId + ':' + offer.articleUrl;
      groups.set(key, [...(groups.get(key) ?? []), offer]);
    });
    const thanks: ThanksResult['thanks'] = { thanked: [], already: [], failed: [], replacements: {} };
    for (const group of groups.values()) {
      try {
        const result = await readArticle(group[0]!, selection.query, action === 'thank' ? group.map(offer => offer.sourceKey) : undefined);
        const merged = mergeArticleResult(selection, group, result);
        selection = merged.selection;
        Object.assign(thanks.replacements!, merged.replacements);
        thanks.failed.push(...merged.failed);
        for (const offer of group) {
          if (result.thanks.thanked.includes(offer.sourceKey)) thanks.thanked.push(offer.id);
          if (result.thanks.already.includes(offer.sourceKey)) thanks.already.push(offer.id);
        }
      } catch (reason) {
        selection = invalidateOffers(selection, group, reason instanceof Error ? reason.message : 'Rilettura articolo non riuscita.');
        thanks.failed.push(...group.map(offer => ({ key: offer.id, error: reason instanceof Error ? reason.message : 'Articolo non disponibile.' })));
      }
    }
    await save(selection);
    if (action === 'refresh') {
      const context = collectionSnapshot(selection);
      if (thanks.failed.length) context.warnings = thanks.failed.map(item => item.error);
      return context;
    }
    return { context: collectionSnapshot(selection), thanks };
  });
  pending.set(id, operation);
  try { return await operation; }
  finally { if (pending.get(id) === operation) pending.delete(id); }
}
