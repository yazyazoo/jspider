import config from './config.json';
import { requireSiteDefinition, siteDefinitions } from '../sites/catalog';
import type { GlobalQuery, SiteSearchResult } from './contracts';

interface TabOptions { signal?: AbortSignal; timeoutMs?: number; waitForCompletion?: boolean }
const progressRequests = new Map<string, { tabId: number; notify: () => void }>();
export function receiveSearchProgress(requestId: unknown, tabId: number | undefined): boolean {
  const request = typeof requestId === 'string' ? progressRequests.get(requestId) : undefined;
  if (!request || request.tabId !== tabId) return false;
  request.notify();
  return true;
}
const siteQueues = new Map<string, Promise<unknown>>();
interface OwnedTab { id: number; origin: string; initialUrl: string; userOwned?: boolean; initialLastAccessed?: number }
const ownedTabsKey = 'jspider.globalSearch.ownedTabs';
let ownershipReady: Promise<void> | undefined;
let ownershipWrites: Promise<unknown> = Promise.resolve();
const ownedTabs = new Map<number, OwnedTab>();
let activationListenerRegistered = false;
function registerActivationListener(): void {
  if (activationListenerRegistered || typeof chrome === 'undefined' || !chrome.tabs?.onActivated) return;
  activationListenerRegistered = true;
  chrome.tabs.onActivated.addListener(({ tabId }) => {
    const record = ownedTabs.get(tabId);
    if (record && !record.userOwned) {
      record.userOwned = true;
      void saveOwnership().catch(() => undefined);
    }
  });
}
registerActivationListener();
async function removeUntouchedTab(record: OwnedTab, recovering = false): Promise<void> {
  const tab = await chrome.tabs.get(record.id).catch(() => undefined);
  // Once focused or navigated, the temporary tab belongs to the user.
  const accessed = record.initialLastAccessed !== undefined && tab?.lastAccessed !== undefined && tab.lastAccessed > record.initialLastAccessed;
  if (tab && (!recovering || record.initialLastAccessed !== undefined) && !record.userOwned && !accessed && !tab.active && tab.url === record.initialUrl && new URL(tab.url).origin === record.origin) {
    await chrome.tabs.remove(record.id).catch(() => undefined);
  }
}
/** Recovers only unchanged inactive tabs owned by a previous worker instance. */
export function recoverOwnedSearchTabs(): Promise<void> {
  registerActivationListener();
  ownershipReady ??= (async () => {
    const value = (await chrome.storage.session.get(ownedTabsKey))[ownedTabsKey];
    if (!Array.isArray(value)) return;
    for (const candidate of value) {
      if (!candidate || typeof candidate !== 'object') continue;
      const record = candidate as Partial<OwnedTab>;
      if (typeof record.id !== 'number' || typeof record.origin !== 'string' || typeof record.initialUrl !== 'string') continue;
      // A persisted id alone is insufficient authority to close an arbitrary tab.
      try {
        const configured = requireSiteDefinitionForOrigin(record.origin);
        if (configured && record.initialUrl === `${record.origin}/`) await removeUntouchedTab(record as OwnedTab, true);
      } catch { /* Invalid or vanished tab ownership is discarded. */ }
    }
    await chrome.storage.session.remove(ownedTabsKey);
  })().catch((error) => { ownershipReady = undefined; throw error; });
  return ownershipReady;
}
function requireSiteDefinitionForOrigin(origin: string): boolean {
  return siteDefinitions.some((definition) => definition.origins.includes(origin));
}
function saveOwnership(): Promise<void> {
  const value = [...ownedTabs.values()];
  const next = ownershipWrites.catch(() => undefined).then(() => value.length
    ? chrome.storage.session.set({ [ownedTabsKey]: value })
    : chrome.storage.session.remove(ownedTabsKey));
  ownershipWrites = next;
  return next;
}

function abortError(): Error { return new Error('Ricerca annullata.'); }
function checkAbort(signal?: AbortSignal): void { if (signal?.aborted) throw abortError(); }
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return interruptible(new Promise((resolve) => setTimeout(resolve, ms)), signal);
}
function interruptible<T>(task: Promise<T>, signal?: AbortSignal, timeoutMs?: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => finish(() => reject(abortError()));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (done: () => void) => { if (timer) clearTimeout(timer); signal?.removeEventListener('abort', abort); done(); };
    if (signal?.aborted) { reject(abortError()); return; }
    signal?.addEventListener('abort', abort, { once: true });
    if (timeoutMs !== undefined) timer = setTimeout(() => finish(() => reject(new Error('Tempo massimo di ricerca superato.'))), timeoutMs);
    task.then((result) => finish(() => resolve(result)), (error) => finish(() => reject(error)));
  });
}

async function readyTab(tabId: number, origins: readonly string[], siteId: string, signal?: AbortSignal): Promise<void> {
  const deadline = Date.now() + config.tabReadyTimeoutMs;
  while (Date.now() < deadline) {
    checkAbort(signal);
    const tab = await chrome.tabs.get(tabId);
    const allowed = tab.url && origins.includes(new URL(tab.url).origin);
    if (tab.status === 'complete' && !allowed) throw new Error('Il sito ha reindirizzato a un indirizzo non autorizzato.');
    if (allowed) {
      try {
        const response = await interruptible(chrome.tabs.sendMessage(tabId, { target: 'content', action: 'search.ping', siteId }), signal, Math.min(config.requestTimeoutMs, Math.max(1, deadline - Date.now()))) as { ok?: boolean } | undefined;
        if (!response?.ok) throw new Error('Il contenuto del sito non supporta la ricerca. Ricarica la scheda.');
        return;
      } catch (error) {
        if (!/receiving end does not exist|could not establish connection/i.test(String(error))) throw error;
      }
    }
    await delay(config.pollIntervalMs, signal);
  }
  throw new Error('Tempo massimo di caricamento del sito superato.');
}

async function probeExistingTab(tabId: number, siteId: string, origins: readonly string[], signal?: AbortSignal): Promise<boolean> {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab.discarded || (tab as chrome.tabs.Tab & { frozen?: boolean }).frozen
      || !tab.url || !origins.includes(new URL(tab.url).origin)) return false;
    const reply = await interruptible(chrome.tabs.sendMessage(tabId, { target: 'content', action: 'search.ping', siteId }), signal, config.existingTabProbeTimeoutMs) as { ok?: boolean; data?: unknown } | undefined;
    return reply?.ok === true && reply.data === true;
  } catch {
    checkAbort(signal);
    return false;
  }
}

/** Borrows a responsive site tab; stale content contexts use one inactive temporary tab. */
export async function withSiteTab<T>(siteId: string, callback: (tabId: number) => Promise<T>, options: TabOptions = {}): Promise<T> {
  const definition = requireSiteDefinition(siteId);
  const previous = siteQueues.get(siteId) ?? Promise.resolve();
  const task = previous.catch(() => undefined).then(async () => {
    checkAbort(options.signal);
    await recoverOwnedSearchTabs();
    let owned: OwnedTab | undefined;
    try {
      const tabs = await chrome.tabs.query({ url: definition.origins.map((origin) => `${origin}/*`) });
      let tabId: number | undefined;
      for (const candidate of tabs) {
        if (candidate.id !== undefined && candidate.url && definition.origins.includes(new URL(candidate.url).origin)
          && await probeExistingTab(candidate.id, siteId, definition.origins, options.signal)) {
          tabId = candidate.id; break;
        }
      }
      if (tabId === undefined) {
        checkAbort(options.signal);
        const origin = definition.origins[0];
        if (!origin) throw new Error('Nessuna origine configurata per il sito.');
        const created = await chrome.tabs.create({ url: `${origin}/`, active: false });
        if (created.id !== undefined) {
          owned = { id: created.id, origin, initialUrl: `${origin}/`, ...(created.lastAccessed !== undefined ? { initialLastAccessed: created.lastAccessed } : {}) };
          ownedTabs.set(created.id, owned);
          await saveOwnership();
        }
        tabId = created.id;
      }
      if (tabId === undefined) throw new Error('Impossibile aprire la scheda del sito.');
      await readyTab(tabId, definition.origins, siteId, options.signal);
      checkAbort(options.signal);
      // A paid action keeps ownership until its response settles; a search timeout cannot cancel it.
      if (options.waitForCompletion) return await callback(tabId);
      return await interruptible(callback(tabId), options.signal, options.timeoutMs ?? config.siteTimeoutMs);
    } finally {
      if (owned) {
        await removeUntouchedTab(owned);
        ownedTabs.delete(owned.id);
        await saveOwnership();
      }
    }
  });
  siteQueues.set(siteId, task);
  void task.finally(() => { if (siteQueues.get(siteId) === task) siteQueues.delete(siteId); }).catch(() => undefined);
  // A cancelled queued operation is rejected immediately but still retains its place
  // until its predecessor finishes, so operations for one site cannot overlap.
  return interruptible(task, options.signal);
}

export async function browserSearchSite(siteId: string, query: GlobalQuery, signal?: AbortSignal, onProgress: () => void = () => undefined): Promise<SiteSearchResult> {
  const definition = requireSiteDefinition(siteId);
  const requestId = crypto.randomUUID();
  return withSiteTab(siteId, async (tabId) => {
    progressRequests.set(requestId, { tabId, notify: onProgress });
    const cancel = () => { void chrome.tabs.sendMessage(tabId, { target: 'content', action: 'search.cancel', requestId }).catch(() => undefined); };
    signal?.addEventListener('abort', cancel, { once: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      timer = setTimeout(cancel, config.siteTimeoutMs);
      const deadline = Date.now() + config.tabReadyTimeoutMs;
      let response: unknown;
      // document_idle injection may finish just after the tab's complete event.
      while (true) {
        checkAbort(signal);
        try { response = await chrome.tabs.sendMessage(tabId, { target: 'content', action: 'search.run', siteId, query, requestId }); break; }
        catch (error) {
          if (!/receiving end does not exist|could not establish connection/i.test(String(error)) || Date.now() >= deadline) throw error;
          await delay(config.pollIntervalMs, signal);
        }
      }
      const envelope = response as { ok?: boolean; data?: SiteSearchResult; error?: { message?: string } | string } | undefined;
      if (!envelope?.ok || !envelope.data) {
        const message = typeof envelope?.error === 'string' ? envelope.error : envelope?.error?.message;
        throw new Error(message || 'Il sito non ha restituito una risposta valida.');
      }
      if (envelope.data.siteId !== siteId || !['complete', 'empty', 'error', 'authentication-required'].includes(envelope.data.status) || !Array.isArray(envelope.data.offers)) throw new Error('Risultato del sito non valido.');
      return { ...envelope.data, siteId, siteName: definition.siteName };
    } finally { progressRequests.delete(requestId); if (timer) clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
  }, signal ? { signal } : {});
}
