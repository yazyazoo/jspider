import { describe, expect, it, vi, afterEach } from 'vitest';
import { SearchSessions, type StoredSearchSession } from '../src/search/background';
import { browserSearchSite, receiveSearchProgress, withSiteTab } from '../src/search/browser-transport';
import type { GlobalQuery, SiteSearchResult } from '../src/search/contracts';

const query: GlobalQuery = { title: 'Dune', year: '2021', mediaKind: 'movie', profile: '4k1080', limitMbps: 30 };
const sites = [{ siteId: 'one', siteName: 'One' }, { siteId: 'two', siteName: 'Two' }, { siteId: 'three', siteName: 'Three' }];
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>((done) => { resolve = done; }); return { promise, resolve }; }
const empty = (siteId: string): SiteSearchResult => ({ siteId, siteName: siteId, status: 'empty', offers: [] });
const storage = () => ({ session: { get: async () => ({}), set: async () => {}, remove: async () => {} } });
const settle = async () => { for (let index = 0; index < 100; index++) await Promise.resolve(); };
function setup(runSite: ConstructorParameters<typeof SearchSessions>[0]['runSite'], parallelSites = 2) {
  const records = new Map<string, StoredSearchSession>();
  let nextId = 0;
  const ports = {
    sites, parallelSites, siteTimeoutMs: 1000, sessionLifetimeMs: 10000,
    read: async (id: string) => structuredClone(records.get(id)),
    write: async (record: StoredSearchSession) => { records.set(record.state.id, structuredClone(record)); },
    runSite, createId: () => `session-${++nextId}`, now: () => 100,
  };
  return { sessions: new SearchSessions(ports), records, ports };
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('global search sessions', () => {

  it('persists links and delivery path only for the collector belonging to that offer', async () => {
    const { parseTechnicalReport } = await import('../src/domain/technical');
    const collector='https://www.keeplinks.org/p3/a9ps9cd2v242z';
    const offer={id:'with-collector',siteId:'one',siteName:'One',articleUrl:'https://titanhd.space/catalogo/1',sourceKey:'source',snapshot:{title:'Dune',year:'2021',mediaKind:'movie' as const,imdbId:''},host:'locked' as const,variant:{key:'source',packageName:'Dune',password:'',links:[],linksLoaded:false,collectors:[collector],technical:parseTechnicalReport('')}};
    const {sessions}=setup(async id=>id==='one'?{...empty(id),status:'complete',offers:[offer]}:empty(id));
    const initial=await sessions.start(query);await settle();
    await expect(sessions.resolveCollector(initial.id,offer.id,'https://evil.example',['https://filestore.me/abcdefghijkl'],{type:'keeplinks',entryUrl:collector,lastUnlockedUrl:collector})).rejects.toThrow(/contenitore/i);
    const updated=await sessions.resolveCollector(initial.id,offer.id,collector,['https://filestore.me/abcdefghijkl'],{type:'keeplinks',entryUrl:collector,lastUnlockedUrl:collector});
    const resolved=updated.sites[0]!.offers[0]!;
    expect(resolved.host).toBe('available');expect(resolved.variant.links).toEqual(['https://filestore.me/abcdefghijkl']);expect(resolved.variant.collectors).toEqual([]);expect(resolved.manualCollector).toBe('keeplinks');
  });

  it('replaces only the unlocked article while concurrent sites finish', async () => {
    const { offersFromSnapshot } = await import('../src/search/offers');
    const { parseTechnicalReport } = await import('../src/domain/technical');
    const article = 'https://titanhd.space/catalogo/1';
    const snapshot = { siteId: 'one', siteName: 'One', sourceUrl: article, title: 'Dune', year: '2021', mediaKind: 'movie' as const,
      imdbId: '', supportsThanks: true, variants: [{ key: 'old', packageName: 'Dune', password: '', links: [],
      linksLoaded: false, locked: true, technical: parseTechnicalReport('') }] };
    const hidden = offersFromSnapshot(query, snapshot, article)[0]!;
    const task = deferred<SiteSearchResult>();
    const { sessions } = setup(async id => id === 'one' ? { ...empty(id), status: 'complete', offers: [hidden] } : task.promise);
    const initial = await sessions.start(query); await settle();
    const fresh = { ...hidden, id: 'fresh', sourceKey: 'fresh', metadataLocked: false };
    const update = sessions.replaceArticle(initial.id, hidden.id, [fresh]);
    task.resolve(empty('two'));
    await update; await settle();
    const state = await sessions.get(initial.id);
    expect(state?.sites[0]?.offers.map(offer => offer.id)).toEqual(['fresh']);
    expect(state?.sites[1]?.status).toBe('empty');
    await expect(sessions.replaceArticle(initial.id, 'forged', [])).rejects.toThrow(/Articolo/);
    await expect(sessions.replaceArticle(initial.id, fresh.id, [{ ...fresh, articleUrl: article + '99' }])).rejects.toThrow(/altro articolo/);
  });

  it('persists progressive results and bounds concurrent sites', async () => {
    const tasks = new Map(sites.map((site) => [site.siteId, deferred<SiteSearchResult>()]));
    const started: string[] = [];
    const { sessions } = setup(async (id) => { started.push(id); return tasks.get(id)!.promise; });
    const first = await sessions.start(query);
    expect(first.sites.map((site) => site.status)).toEqual(['queued', 'queued', 'queued']);
    await settle();
    expect(started).toEqual(['one', 'two']);
    tasks.get('one')!.resolve(empty('one'));
    await settle();
    expect(started).toEqual(['one', 'two', 'three']);
    expect((await sessions.get(first.id))?.sites.map((site) => site.status)).toEqual(['empty', 'searching', 'searching']);
    tasks.get('two')!.resolve(empty('two')); tasks.get('three')!.resolve(empty('three'));
    await settle();
    expect((await sessions.get(first.id))?.done).toBe(true);
  });

  it('invalidates cancelled work before late results arrive', async () => {
    const task = deferred<SiteSearchResult>();
    const { sessions } = setup(async () => task.promise, 1);
    const first = await sessions.start(query);
    await settle();
    await sessions.cancel(first.id);
    task.resolve(empty('one'));
    await settle();
    const state = await sessions.get(first.id);
    expect(state?.done).toBe(true);
    expect(state?.sites.every((site) => site.status === 'error')).toBe(true);
    const next = await sessions.start({ ...query, title: 'Arrival' });
    await sessions.cancel(first.id);
    expect((await sessions.get(next.id))?.query.title).toBe('Arrival');
    await sessions.cancel(next.id);
  });

  it('reports unfinished persisted sessions after a worker restart', async () => {
    const task = deferred<SiteSearchResult>();
    const { sessions, ports } = setup(async () => task.promise);
    const state = await sessions.start(query);
    await settle();
    const restarted = new SearchSessions(ports);
    const restored = await restarted.get(state.id);
    expect(restored?.done).toBe(true);
    expect(restored?.sites.every((site) => site.status === 'error')).toBe(true);
    expect(restored?.sites[0]?.message).toMatch(/interrott/i);
    await sessions.cancel(state.id); task.resolve(empty('one'));
  });

  it('settles timed out sites and continues the queue', async () => {
    vi.useFakeTimers();
    const { sessions } = setup(async () => new Promise(() => {}), 1);
    const state = await sessions.start(query);
    await settle();
    await vi.advanceTimersByTimeAsync(3001);
    const result = await sessions.get(state.id);
    expect(result?.done).toBe(true);
    expect(result?.sites.every((site) => site.status === 'error' && /tempo/i.test(site.message ?? ''))).toBe(true);
  });

  it.each([
    { ...query, title: ' ' }, { ...query, title: 'a'.repeat(201) }, { ...query, year: 'oops' },
    { ...query, mediaKind: 'other' }, { ...query, profile: 'other' }, { ...query, limitMbps: -1 },
    { ...query, season: 0 }, { ...query, imdbId: 'garbage' },
  ])('rejects malformed query %# before storing a session', async (invalid) => {
    const { sessions, records } = setup(async (id) => empty(id));
    await expect(sessions.start(invalid)).rejects.toThrow();
    expect(records.size).toBe(0);
  });
});

describe('browser site transport', () => {
  function browser(existing = true) {
    const removed: number[] = [];
    const created: unknown[] = [];
    vi.stubGlobal('chrome', { storage: storage(), tabs: {
      sendMessage: async () => ({ ok: true, data: true }),
      query: async () => existing ? [{ id: 7, url: 'https://titanhd.space/catalogo/123', status: 'complete' }] : [],
      create: async (options: unknown) => { created.push(options); return { id: 8, url: 'https://titanhd.space/', status: 'complete' }; },
      get: async (id: number) => ({ id, url: 'https://titanhd.space/', status: 'complete' }),
      remove: async (id: number) => { removed.push(id); },
    } });
    return { removed, created };
  }

  it('retains the site queue while a paid action is still running beyond the search timeout', async () => {
    vi.useFakeTimers();
    const fake = browser(false);
    const gate = deferred<number>(); const started: string[] = [];
    let finished = false;
    const paid = withSiteTab('titanhd', async () => { started.push('paid'); return gate.promise; }, { waitForCompletion: true });
    paid.then(() => { finished = true; });
    const next = withSiteTab('titanhd', async () => { started.push('next'); return 2; });
    await settle();
    await vi.advanceTimersByTimeAsync(120001);
    expect(started).toEqual(['paid']); expect(finished).toBe(false); expect(fake.removed).toEqual([]);
    gate.resolve(1); expect(await paid).toBe(1); expect(await next).toBe(2);
    expect(started).toEqual(['paid', 'next']);
  });

  it('uses an existing site tab without closing or navigating it', async () => {
    const fake = browser();
    expect(await withSiteTab('titanhd', async (tabId) => tabId)).toBe(7);
    expect(fake.created).toEqual([]); expect(fake.removed).toEqual([]);
  });
  it('opens an inactive tab only when needed and closes it on failure', async () => {
    const fake = browser(false);
    await expect(withSiteTab('titanhd', async () => { throw new Error('failed'); })).rejects.toThrow('failed');
    expect(fake.created).toEqual([{ url: 'https://titanhd.space/', active: false }]);
    expect(fake.removed).toEqual([8]);
  });
  it('serializes site work across searches and article operations', async () => {
    browser();
    const gate = deferred<number>(); const started: string[] = [];
    const one = withSiteTab('titanhd', async () => { started.push('one'); return gate.promise; });
    const two = withSiteTab('titanhd', async () => { started.push('two'); return 2; });
    await settle(); expect(started).toEqual(['one']);
    gate.resolve(1); expect(await one).toBe(1); expect(await two).toBe(2);
    expect(started).toEqual(['one', 'two']);
  });
  it('cleans up an owned tab when cancellation interrupts a callback', async () => {
    const fake = browser(false); const controller = new AbortController();
    const work = withSiteTab('titanhd', async () => new Promise(() => {}), { signal: controller.signal });
    await settle(); controller.abort();
    await expect(work).rejects.toThrow(); await settle();
    expect(fake.removed).toEqual([8]);
  });
});

describe('session lifecycle edges', () => {
  it('keeps another site progressing after one provider fails', async () => {
    const { sessions } = setup(async (id) => { if (id === 'one') throw new Error('Offline'); return empty(id); }, 1);
    const state = await sessions.start(query); await settle();
    const result = await sessions.get(state.id);
    expect(result?.done).toBe(true);
    expect(result?.sites.map((site) => site.status)).toEqual(['error', 'empty', 'empty']);
    expect(result?.sites[0]?.message).toBe('Offline');
  });
  it('does not turn a finished site back into analyzing after late progress', async () => {
    const gate = deferred<SiteSearchResult>(); let progress: (() => void) | undefined;
    const { sessions } = setup(async (id, _query, _signal, onProgress) => {
      if (id === 'one') { progress = onProgress; return empty(id); }
      return gate.promise;
    });
    const state = await sessions.start(query); await settle(); progress?.(); await settle();
    expect((await sessions.get(state.id))?.sites[0]?.status).toBe('empty');
    await sessions.cancel(state.id); gate.resolve(empty('two'));
  });
  it('retains authentication status separately from an empty search', async () => {
    const { sessions } = setup(async (id) => ({ ...empty(id), status: 'authentication-required', message: 'Login richiesto' }));
    const state = await sessions.start(query); await settle();
    const result = await sessions.get(state.id);
    expect(result?.done).toBe(true);
    expect(result?.sites.every((site) => site.status === 'authentication-required')).toBe(true);
  });
  it('expires persisted state after the configured lifetime', async () => {
    const { sessions, ports } = setup(async (id) => empty(id));
    const state = await sessions.start(query); await settle();
    const later = new SearchSessions({ ...ports, now: () => 10101 });
    expect(await later.get(state.id)).toBeNull();
  });
});


describe('search input defaults', () => {
  it('accepts a zero bitrate limit as unlimited', async () => {
    const { sessions } = setup(async (id) => empty(id));
    const state = await sessions.start({ ...query, limitMbps: 0 });
    expect(state.query.limitMbps).toBe(0);
    await settle(); expect((await sessions.get(state.id))?.done).toBe(true);
  });
});

describe('content readiness', () => {
  it('uses a fresh temporary context when an old page has no current receiver', async () => {
    vi.useFakeTimers(); let probes = 0; let callbackRan = false;
    vi.stubGlobal('chrome', { storage: storage(), tabs: {
      query: async () => [{ id: 7, url: 'https://titanhd.space/', status: 'complete' }],
      get: async (id: number) => ({ id, url: 'https://titanhd.space/', status: 'complete' }),
      create: async () => ({ id: 8, url: 'https://titanhd.space/', active: false }),
      remove: async () => undefined,
      sendMessage: async (_id: number, message: { action: string }) => {
        expect(message.action).toBe('search.ping'); probes++;
        if (probes === 1) throw new Error('Could not establish connection. Receiving end does not exist.');
        return { ok: true, data: true };
      },
    } });
    const task = withSiteTab('titanhd', async () => { callbackRan = true; return 42; });
    await settle();
    expect(await task).toBe(42); expect(callbackRan).toBe(true); expect(probes).toBe(2);
  });
});


describe('temporary tab ownership', () => {
  it.each([{ active: true, url: 'https://titanhd.space/' }, { active: false, url: 'https://titanhd.space/catalogo/user-page' }])('keeps an owned tab that the user has taken over: %j', async (changed) => {
    const stored: Record<string, unknown> = {};
    let reads = 0; const removed: number[] = [];
    vi.stubGlobal('chrome', { storage: { session: {
      get: async (key: string) => ({ [key]: stored[key] }),
      set: async (values: Record<string, unknown>) => { Object.assign(stored, values); },
      remove: async (key: string) => { delete stored[key]; },
    } }, tabs: {
      query: async () => [],
      create: async () => ({ id: 8, url: 'https://titanhd.space/', active: false, status: 'complete' }),
      get: async () => ({ id: 8, status: 'complete', ...(reads++ === 0 ? { url: 'https://titanhd.space/', active: false } : changed) }),
      sendMessage: async () => ({ ok: true, data: true }),
      remove: async (id: number) => { removed.push(id); },
    } });
    expect(await withSiteTab('titanhd', async () => 42)).toBe(42);
    expect(removed).toEqual([]);
  });
});


describe('worker-owned tab recovery', () => {
  it('recovers only untouched inactive root tabs and forgets user-owned tabs', async () => {
    vi.resetModules();
    const ledger = [
      { id: 8, origin: 'https://titanhd.space', initialUrl: 'https://titanhd.space/', initialLastAccessed: 10 },
      { id: 9, origin: 'https://titanhd.space', initialUrl: 'https://titanhd.space/' },
      { id: 10, origin: 'https://titanhd.space', initialUrl: 'https://titanhd.space/' },
      { id: 11, origin: 'https://titanhd.space', initialUrl: 'https://titanhd.space/', initialLastAccessed: 10 },
      { id: 12, origin: 'https://titanhd.space', initialUrl: 'https://titanhd.space/', userOwned: true },
      { id: 13, origin: 'https://unrelated.example', initialUrl: 'https://unrelated.example/' }, null,
    ];
    const removed: number[] = []; const discarded: string[] = []; let storageReads = 0;
    vi.stubGlobal('chrome', { storage: { session: {
      get: async (key: string) => { storageReads++; return { [key]: ledger }; },
      remove: async (key: string) => { discarded.push(key); },
    } }, tabs: {
      get: async (id: number) => ({ id, active: id === 9, url: id === 10 ? 'https://titanhd.space/catalogo/user' : 'https://titanhd.space/', lastAccessed: id === 8 ? 10 : 20 }),
      remove: async (id: number) => { removed.push(id); },
    } });
    const { recoverOwnedSearchTabs } = await import('../src/search/browser-transport');
    await recoverOwnedSearchTabs(); await recoverOwnedSearchTabs();
    expect(removed).toEqual([8]); expect(storageReads).toBe(1);
    expect(discarded).toEqual(['jspider.globalSearch.ownedTabs']);
  });
});


describe('real content progress routing', () => {
  it('accepts progress only from the current request and its borrowed tab', async () => {
    const gate = deferred<SiteSearchResult>();
    let requestId = '';
    const progress = vi.fn();
    vi.stubGlobal('chrome', { storage: storage(), tabs: {
      query: async () => [{ id: 71, url: 'https://titanhd.space/', status: 'complete' }],
      get: async () => ({ id: 71, url: 'https://titanhd.space/', status: 'complete' }),
      sendMessage: async (_tabId: number, message: { action: string; requestId?: string }) => {
        if (message.action === 'search.ping') return { ok: true, data: true };
        requestId = message.requestId!;
        return { ok: true, data: await gate.promise };
      },
    } });
    const task = browserSearchSite('titanhd', query, undefined, progress);
    await settle();
    expect(requestId).not.toBe('');
    expect(receiveSearchProgress(requestId, 72)).toBe(false);
    expect(receiveSearchProgress('another-request', 71)).toBe(false);
    expect(receiveSearchProgress(requestId, 71)).toBe(true);
    expect(progress).toHaveBeenCalledTimes(1);
    gate.resolve(empty('titanhd')); await task;
    expect(receiveSearchProgress(requestId, 71)).toBe(false);
  });
});

describe('stale user tab recovery',()=>{
 it('does not wait for the full site timeout when an existing content context never answers',async()=>{
  vi.useFakeTimers();const created:unknown[]=[],removed:number[]=[];
  vi.stubGlobal('chrome',{storage:storage(),tabs:{
   query:async()=>[{id:7,url:'https://titanhd.space/',status:'complete'}],
   get:async(id:number)=>({id,url:'https://titanhd.space/',status:'complete',active:false}),
   create:async(options:unknown)=>{created.push(options);return{id:8,url:'https://titanhd.space/',status:'complete',active:false};},
   remove:async(id:number)=>{removed.push(id);},
   sendMessage:async(id:number)=>id===7?new Promise(()=>{}):{ok:true,data:true}
  }});
  const task=withSiteTab('titanhd',async id=>id);
  await settle();
  await vi.advanceTimersByTimeAsync(2001);
  expect(await task).toBe(8);expect(created).toEqual([{url:'https://titanhd.space/',active:false}]);expect(removed).toEqual([8]);
 });
 it('tries another responsive user tab before opening a temporary one',async()=>{
  const create=vi.fn();
  vi.stubGlobal('chrome',{storage:storage(),tabs:{
   query:async()=>[7,9].map(id=>({id,url:'https://titanhd.space/',status:'complete'})),
   get:async(id:number)=>({id,url:'https://titanhd.space/',status:'complete'}),
   sendMessage:async(id:number)=>({ok:id===9,data:id===9}),create
  }});
  expect(await withSiteTab('titanhd',async id=>id)).toBe(9);expect(create).not.toHaveBeenCalled();
 });
});

describe('document readiness rather than tracking resource load',()=>{
 it('reads a responsive document while ads keep its tab loading',async()=>{
  const create=vi.fn();
  vi.stubGlobal('chrome',{storage:storage(),tabs:{
   query:async()=>[{id:7,url:'https://oltreilparadiso.fans/serie-tv/',status:'loading'}],
   get:async()=>({id:7,url:'https://oltreilparadiso.fans/serie-tv/',status:'loading'}),
   sendMessage:async()=>({ok:true,data:true}),create
  }});
  expect(await withSiteTab('oltreilparadiso',async id=>id)).toBe(7);expect(create).not.toHaveBeenCalled();
 });
});
