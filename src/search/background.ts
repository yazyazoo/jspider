import config from './config.json';
import {canAutoUnlock,unlockKey} from './comparison/targets';
import {mergeReference} from './comparison/merge';
import { siteDefinitions } from '../sites/catalog';
import { browserSearchSite, recoverOwnedSearchTabs } from './browser-transport';
import type { GlobalOffer, GlobalQuery, GlobalSearchState, SiteProgress, SiteSearchResult } from './contracts';
import { normalizeArchiveUrl } from '../domain/archive-links';
import { resolveCollector } from '../collectors/registry';
import { normalizeFollowSourceUrl, type FollowDeliveryPath } from '../domain/tcs-follow-sources';

export interface StoredSearchSession { state: GlobalSearchState; createdAt: number }
interface SearchSessionPorts {
  sites: readonly { siteId: string; siteName: string }[];
  parallelSites: number; siteTimeoutMs: number; sessionLifetimeMs: number;
  read(id: string): Promise<StoredSearchSession | undefined>;
  write(record: StoredSearchSession): Promise<void>;
  runSite(siteId: string, query: GlobalQuery, signal: AbortSignal, onProgress: () => void): Promise<SiteSearchResult>;
  createId?: () => string; now?: () => number;
}
interface Execution { cancelled: boolean; controllers: Set<AbortController> }
const activeStatuses = new Set(['queued', 'searching', 'analyzing']);
function errorMessage(error: unknown): string { return error instanceof Error ? error.message : String(error); }

export function validateGlobalQuery(value: unknown): GlobalQuery {
  if (!value || typeof value !== 'object') throw new Error('Ricerca non valida.');
  const query = value as Record<string, unknown>;
  if (typeof query.title !== 'string' || !query.title.trim() || query.title.trim().length > 200) throw new Error('Inserisci un titolo valido (massimo 200 caratteri).');
  if (query.searchText !== undefined && (typeof query.searchText !== 'string' || !query.searchText.trim() || query.searchText.trim().length > 200)) throw new Error('Inserisci una ricerca siti valida (massimo 200 caratteri).');
  if (typeof query.year !== 'string' || (query.year !== '' && !/^\d{4}$/.test(query.year))) throw new Error('Anno non valido.');
  if (query.mediaKind !== 'movie' && query.mediaKind !== 'tv') throw new Error('Tipo di contenuto non valido.');
  if (typeof query.profile !== 'string' || !['4k1080', 'manual'].includes(query.profile)) throw new Error('Profilo non valido.');
  if (typeof query.limitMbps !== 'number' || !Number.isFinite(query.limitMbps) || query.limitMbps < 0) throw new Error('Limite bitrate non valido.');
  if (query.season !== undefined && (typeof query.season !== 'number' || !Number.isInteger(query.season) || query.season < 1)) throw new Error('Stagione non valida.');
  if (query.imdbId !== undefined && (typeof query.imdbId !== 'string' || (query.imdbId !== '' && !/^tt\d{5,12}$/.test(query.imdbId)))) throw new Error('Identificativo IMDb non valido.');
  return {
    title: query.title.trim(), year: query.year, ...(query.searchText ? { searchText: query.searchText.trim() } : {}), mediaKind: query.mediaKind,
    profile: query.profile as GlobalQuery['profile'], limitMbps: query.limitMbps,
    ...(query.season !== undefined ? { season: query.season as number } : {}),
    ...(query.imdbId ? { imdbId: query.imdbId as string } : {}),
  };
}

/** State lives in the supplied repository; running promises are only execution handles. */
export class SearchSessions {
  private readonly running = new Map<string, Execution>();
  private readonly comparisonClaims = new Map<string,string>();
  private storageQueue: Promise<unknown> = Promise.resolve();
  constructor(private readonly ports: SearchSessionPorts) {}
  private serialized<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.storageQueue.catch(() => undefined).then(operation);
    this.storageQueue = next;
    return next;
  }
  private now(): number { return this.ports.now?.() ?? Date.now(); }

  async start(value: unknown, reference?: GlobalOffer[]): Promise<GlobalSearchState> {
    const query = validateGlobalQuery(value);
    const state: GlobalSearchState = {
      id: this.ports.createId?.() ?? crypto.randomUUID(), query,
      sites: this.ports.sites.map((site) => ({ ...site, status: 'queued', offers: reference?.filter(ref=>ref.siteId===site.siteId)??[] })),
      ...(reference?.length ? {comparison:{reference:structuredClone(reference),attempts:{}}}:{}), done: this.ports.sites.length === 0,
    };
    const execution: Execution = { cancelled: false, controllers: new Set() };
    this.running.set(state.id, execution);
    try { await this.serialized(() => this.ports.write({ state, createdAt: this.now() })); }
    catch (error) { this.running.delete(state.id); throw error; }
    const initial = structuredClone(state);
    void this.execute(state.id, query, execution).catch(async (error) => {
      execution.cancelled = true; execution.controllers.forEach((controller) => controller.abort());
      await this.finishPending(state.id, `Ricerca interrotta: ${errorMessage(error)}`).catch(() => undefined);
    }).finally(() => { this.running.delete(state.id); });
    return initial;
  }

  async get(id: string): Promise<GlobalSearchState | null> {
    if (typeof id !== 'string' || !id) throw new Error('Sessione di ricerca non valida.');
    return this.serialized(async () => {
      const record = await this.ports.read(id);
      if (!record || this.now() - record.createdAt >= this.ports.sessionLifetimeMs) return null;
      if(record.state.comparison){
        let changed=false;
        for(const [key,attempt] of Object.entries(record.state.comparison.attempts)){
          if(attempt.status==='running'&&![...this.comparisonClaims.entries()].some(([claim,value])=>claim.startsWith(id+'|')&&value===key)){
            record.state.comparison.attempts[key]={status:'failed',error:'Lettura interrotta: esito del ringraziamento incerto. Nessun tentativo automatico ripetuto.'};changed=true;
          }
        }
        if(changed)await this.ports.write(record);
      }
      if (!record.state.done && !this.running.has(id)) {
        this.completePending(record.state, 'Ricerca interrotta dal riavvio del servizio. Avvia una nuova ricerca.');
        await this.ports.write(record);
      }
      return structuredClone(record.state);
    });
  }

  replaceArticle(id: string, offerId: string, offers: GlobalOffer[]): Promise<GlobalSearchState> {
    return this.serialized(async () => {
      const record = await this.ports.read(id);
      if (!record || this.now() - record.createdAt >= this.ports.sessionLifetimeMs) throw new Error('Ricerca non più disponibile.');
      const site = record.state.sites.find(item => item.offers.some(offer => offer.id === offerId));
      const original = site?.offers.find(offer => offer.id === offerId);
      if (!site || !original) throw new Error('Articolo non più disponibile nella ricerca.');
      if (offers.some(offer => offer.siteId !== site.siteId || offer.articleUrl !== original.articleUrl)) throw new Error('Versioni di un altro articolo.');
      const first = site.offers.findIndex(offer => offer.articleUrl === original.articleUrl);
      const others = site.offers.filter(offer => offer.articleUrl !== original.articleUrl);
      others.splice(first, 0, ...offers);
      site.offers = mergeReference(record.state,site.siteId,others);
      if (site.status === 'complete' || site.status === 'empty') {
        site.status = others.length ? 'complete' : 'empty';
        delete site.message;
        if (!offers.length) site.message = 'Articolo riletto: nessuna versione compatibile con la ricerca e gli host supportati.';
        else if (others.some(offer => offer.identityUncertain)) site.message = 'Metadati incompleti: alcune offerte sono provvisorie.';
      }
      await this.ports.write(record);
      return structuredClone(record.state);
    });
  }

  resolveCollector(id: string, offerId: string, container: unknown, links: unknown, path: {type:string;entryUrl:string;lastUnlockedUrl:string}): Promise<GlobalSearchState> {
    return this.serialized(async () => {
      const record = await this.ports.read(id);
      if (!record || this.now() - record.createdAt >= this.ports.sessionLifetimeMs) throw new Error('Ricerca non più disponibile.');
      const offer = record.state.sites.flatMap(site => site.offers).find(item => item.id === offerId);
      if (!offer) throw new Error('Versione non più disponibile nella ricerca.');
      const collector = resolveCollector(container);
      const allowed = (offer.variant.collectors ?? []).map(resolveCollector).find(item => item?.url === collector?.url);
      if (!collector || !allowed) throw new Error('Contenitore non appartenente alla versione selezionata.');
      const archives = Array.isArray(links)
        ? [...new Set(links.map(normalizeArchiveUrl).filter((value): value is string => value !== null))] : [];
      if (!archives.length) throw new Error('Il contenitore non contiene archivi supportati.');
      if (!path || path.type !== collector.id || resolveCollector(path.entryUrl)?.url !== collector.url
        || resolveCollector(path.lastUnlockedUrl)?.url !== collector.url) {
        throw new Error('Provenienza del contenitore non valida.');
      }
      offer.variant.links = [...new Set([...(offer.variant.links ?? []).map(normalizeArchiveUrl)
        .filter((value): value is string => value !== null), ...archives])];
      offer.variant.linksLoaded = true;
      offer.variant.collectors = (offer.variant.collectors ?? []).filter(value => resolveCollector(value)?.url !== collector.url);
      delete offer.variant.linkError;
      offer.host = 'available';
      if (collector.id === 'controlc') {
        offer.deliveryPath = { type: 'controlc', entryUrl: normalizeFollowSourceUrl(path.entryUrl),
          lastUnlockedUrl: normalizeFollowSourceUrl(path.lastUnlockedUrl) };
      } else {
        offer.manualCollector = collector.id;
        delete offer.deliveryPath;
      }
      await this.ports.write(record);
      return structuredClone(record.state);
    });
  }

  claimComparisonUnlock(id:string,offerId:string):Promise<GlobalOffer|null>{
    return this.serialized(async()=>{
      const record=await this.ports.read(id);
      if(!record||this.now()-record.createdAt>=this.ports.sessionLifetimeMs)return null;
      const comparison=record.state.comparison,offer=record.state.sites.flatMap(site=>site.offers).find(offer=>offer.id===offerId);
      if(!comparison||!offer||!canAutoUnlock(record.state,offer)||Object.values(comparison.attempts).some(attempt=>attempt.status==='running'))return null;
      const key=unlockKey(offer),claim=id+'|'+offerId;
      comparison.attempts[key]={status:'running'};this.comparisonClaims.set(claim,key);
      try{await this.ports.write(record);}catch(error){this.comparisonClaims.delete(claim);throw error;}
      return structuredClone(offer);
    });
  }
  finishComparisonUnlock(id:string,offerId:string,error?:string):Promise<void>{
    return this.serialized(async()=>{
      const claim=id+'|'+offerId,key=this.comparisonClaims.get(claim);if(!key)return;
      try{
        const record=await this.ports.read(id);if(!record?.state.comparison)return;
        record.state.comparison.attempts[key]=error?{status:'failed',error}:{status:'done'};
        await this.ports.write(record);
      }finally{this.comparisonClaims.delete(claim);}
    });
  }
  stopComparison(id:string):Promise<void>{
    return this.serialized(async()=>{
      const record=await this.ports.read(id);if(!record?.state.comparison)return;
      record.state.comparison.stopped=true;await this.ports.write(record);
    });
  }
  async cancel(id: string): Promise<GlobalSearchState | null> {
    const execution = this.running.get(id);
    if (execution) { execution.cancelled = true; execution.controllers.forEach((controller) => controller.abort()); }
    await this.stopComparison(id);
    await this.finishPending(id, 'Ricerca annullata.');
    return this.get(id);
  }

  private completePending(state: GlobalSearchState, message: string): void {
    state.sites = state.sites.map((site) => activeStatuses.has(site.status) ? { ...site, status: 'error', offers: mergeReference(state,site.siteId,[]), message } : site);
    state.done = true;
  }
  private finishPending(id: string, message: string): Promise<void> {
    return this.serialized(async () => {
      const record = await this.ports.read(id);
      if (record) { this.completePending(record.state, message); await this.ports.write(record); }
    });
  }
  private updateSite(id: string, siteId: string, execution: Execution, update: Partial<SiteProgress>): Promise<void> {
    return this.serialized(async () => {
      if (execution.cancelled || this.running.get(id) !== execution) return;
      const record = await this.ports.read(id);
      if (!record || record.state.done) return;
      if (update.status === 'analyzing' && !record.state.sites.some((site) => site.siteId === siteId && (site.status === 'searching' || site.status === 'analyzing'))) return;
      record.state.sites = record.state.sites.map((site) => site.siteId === siteId ? { ...site, ...update, ...(update.offers?{offers:mergeReference(record.state,siteId,update.offers)}:{}), siteId, siteName: site.siteName } : site);
      record.state.done = record.state.sites.every((site) => !activeStatuses.has(site.status));
      await this.ports.write(record);
    });
  }
  private async execute(id: string, query: GlobalQuery, execution: Execution): Promise<void> {
    let cursor = 0;
    const worker = async () => {
      while (!execution.cancelled) {
        const site = this.ports.sites[cursor++];
        if (!site) return;
        await this.updateSite(id, site.siteId, execution, { status: 'searching' });
        if (execution.cancelled) return;
        const controller = new AbortController(); execution.controllers.add(controller);
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const result = await Promise.race([
            this.ports.runSite(site.siteId, query, controller.signal, () => { void this.updateSite(id, site.siteId, execution, { status: 'analyzing' }).catch(() => undefined); }),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => { reject(new Error('Tempo massimo di ricerca superato.')); controller.abort(); }, this.ports.siteTimeoutMs);
              controller.signal.addEventListener('abort', () => reject(new Error('Ricerca annullata.')), { once: true });
            }),
          ]);
          await this.updateSite(id, site.siteId, execution, result);
        } catch (error) {
          await this.updateSite(id, site.siteId, execution, { status: 'error', offers: [], message: errorMessage(error) });
        } finally { if (timer) clearTimeout(timer); execution.controllers.delete(controller); }
      }
    };
    await Promise.all(Array.from({ length: Math.min(this.ports.sites.length, Math.max(1, this.ports.parallelSites)) }, worker));
  }
}

const keyPrefix = 'jspider.globalSearch.';
let sessions: SearchSessions | undefined;
function browserSessions(): SearchSessions {
  sessions ??= new SearchSessions({
    sites: siteDefinitions,
    parallelSites: config.parallelSites, siteTimeoutMs: config.siteTimeoutMs, sessionLifetimeMs: config.sessionLifetimeMs,
    read: async (id) => (await chrome.storage.session.get(`${keyPrefix}${id}`))[`${keyPrefix}${id}`] as StoredSearchSession | undefined,
    write: async (record) => { await chrome.storage.session.set({ [`${keyPrefix}${record.state.id}`]: record }); },
    runSite: browserSearchSite,
  });
  return sessions;
}
export async function startGlobalSearch(query: unknown, reference?: GlobalOffer[]): Promise<GlobalSearchState> {
  // Reclaim expired result payloads before storing another potentially large search.
  validateGlobalQuery(query);
  await recoverOwnedSearchTabs();
  const stored = await chrome.storage.session.get(null);
  const expired = Object.entries(stored).filter(([key, value]) => {
    const record = value as Partial<StoredSearchSession> | undefined;
    return key.startsWith(keyPrefix) && record && typeof record.createdAt === 'number' && Date.now() - record.createdAt >= config.sessionLifetimeMs;
  }).map(([key]) => key);
  if (expired.length) await chrome.storage.session.remove(expired);
  return browserSessions().start(query,reference);
}
export async function getGlobalSearch(id: string): Promise<GlobalSearchState | null> { await recoverOwnedSearchTabs(); return browserSessions().get(id); }
export const getSearchState = getGlobalSearch;
export function replaceSearchArticle(id: string, offerId: string, offers: GlobalOffer[]): Promise<GlobalSearchState> { return browserSessions().replaceArticle(id, offerId, offers); }
export function resolveSearchCollector(id: string, offerId: string, container: unknown, links: unknown, path: {type:string;entryUrl:string;lastUnlockedUrl:string}): Promise<GlobalSearchState> {
  return browserSessions().resolveCollector(id, offerId, container, links, path);
}
export function cancelGlobalSearch(id: string): Promise<GlobalSearchState | null> { return browserSessions().cancel(id); }
export async function handleGlobalSearch(message: Record<string, unknown>): Promise<unknown> {
  switch (message.action) {
    case 'search.start': return startGlobalSearch(message.query);
    case 'search.get': return getGlobalSearch(String(message.id ?? ''));
    case 'search.cancel': return cancelGlobalSearch(String(message.id ?? ''));
    default: throw new Error('Azione di ricerca non supportata.');
  }
}

export const claimComparisonUnlock=(id:string,offerId:string)=>browserSessions().claimComparisonUnlock(id,offerId);
export const finishComparisonUnlock=(id:string,offerId:string,error?:string)=>browserSessions().finishComparisonUnlock(id,offerId,error);
export const stopComparison=(id:string)=>browserSessions().stopComparison(id);
