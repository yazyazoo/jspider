// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import markup from '../src/search/search.html?raw';
import config from '../src/search/config.json';
import type { TechnicalInfo } from '../src/domain/models';
import { recommendVersions } from '../src/domain/recommendations';
import type { GlobalOffer, GlobalQuery } from '../src/search/contracts';
import { archiveSignature, isOfferSelectable, rankGlobalOffers, reconcileGlobalSelection, setOfferSelected } from '../src/search/selection';

const query: GlobalQuery = { title: 'Film', year: '2026', mediaKind: 'movie', profile: '4k1080', limitMbps: 0 };
function offer(id: string, technical: Partial<TechnicalInfo> = {}, siteId = 'site-a'): GlobalOffer {
  return {
    id, siteId, siteName: siteId, articleUrl: `https://example.test/${id}`, sourceKey: 'same-local-key',
    snapshot: { title: 'Film', year: '2026', mediaKind: 'movie', imdbId: '' }, host: 'available',
    variant: {
      key: 'same-local-key', packageName: id, password: '', links: [], linksLoaded: true,
      technical: {
        codec: 'AVC', bitDepth: 8, resolution: 1080, videoBitrate: 8e6, overallBitrate: 10e6,
        videoBytes: 6e9, totalBytes: 8e9, duration: 6000, width: 1920, height: 1080,
        fps: 24, hdr: '', bitrateEstimated: false,
        ...technical,
      },
    },
  };
}

const engineVariants = (items: GlobalOffer[]) => items.map(item => ({ ...item.variant, key: item.id }));

describe('global search recommendations', () => {
  it('does not mix different release years into automatic recommendations without a year filter', () => {
    const original = offer('a:original');original.snapshot.year='1979';
    const remake = offer('b:remake', {resolution:2160},'site-b');remake.snapshot.year='2026';
    const ranking=rankGlobalOffers([original,remake],{...query,year:''});
    expect(ranking.global.keys).toEqual([]);
    expect(ranking.global.notes.join(' ')).toMatch(/1979.*2026/);
  });
  it('still recommends matching known versions when the optional year is omitted', () => {
    const a=offer('a:4k',{resolution:2160});a.snapshot.year='1979';
    const b=offer('b:1080',{},'site-b');b.snapshot.year='1979';
    expect(rankGlobalOffers([a,b],{...query,year:''}).global.keys).toEqual([a.id,b.id]);
  });
  it.each(['4k1080', 'manual'] as const)('uses the existing %s engine for each site and the global pool', profile => {
    const first = offer('a:1080', { codec: 'HEVC', bitDepth: 10, videoBitrate: 5e6 });
    const second = offer('b:1080', { videoBitrate: 9e6 }, 'site-b');
    const third = offer('b:4k', { resolution: 2160, videoBitrate: 40e6, overallBitrate: 45e6 }, 'site-b');
    const encode = offer('a:encode', { videoBitrate: 7e6 });
    const items = [first, second, third, encode];
    const input = { ...query, profile, limitMbps: 30 };
    const ranking = rankGlobalOffers(items, input);
    expect(ranking.global).toEqual(recommendVersions(engineVariants(items), profile, 30));
    expect(ranking.bySite['site-a']).toEqual(recommendVersions(engineVariants([first, encode]), profile, 30));
    expect(ranking.bySite['site-b']).toEqual(recommendVersions(engineVariants([second, third]), profile, 30));
    expect(items.every(item => item.variant.key === 'same-local-key')).toBe(true);
  });

  it('keeps namespaced IDs distinct when local provider keys collide', () => {
    const a = offer('site-a:same', { resolution: 2160 });
    const b = offer('site-b:same', {}, 'site-b');
    expect(rankGlobalOffers([a, b], query).global.keys).toEqual(['site-a:same', 'site-b:same']);
  });

  it('deduplicates identical Terabytez archive sets across sites while keeping site recommendations', () => {
    const a = offer('a:1080');
    const b = offer('b:4k', { resolution: 2160 }, 'site-b');
    a.variant.links = ['https://terabytez.org/abcdefghijkl/Film.part1.rar', 'https://terabytez.org/mnopqrstuvwx/Film.part2.rar'];
    b.variant.links = [...a.variant.links].reverse().concat(a.variant.links[0]!);
    const fallback = offer('c:4k', { resolution: 2160, videoBitrate: 2e6 }, 'site-c');
    const ranking = rankGlobalOffers([b, a, fallback], query);
    expect(ranking.global.keys).toEqual(['c:4k', 'a:1080']);
    expect(ranking.bySite['site-b']?.keys).toEqual(['b:4k']);
    expect(ranking.duplicateOf).toEqual({ 'b:4k': 'a:1080' });
    expect(archiveSignature(a)).toBe(archiveSignature(b));
  });

  it('does not merge locked offers whose archive sets are still unknown', () => {
    const a = offer('a:1080');
    const b = offer('b:4k', { resolution: 2160 }, 'site-b');
    a.host = b.host = 'locked';
    a.variant.links = b.variant.links = ['https://filestore.me/abcdefghijkl/Film.rar'];
    const ranking = rankGlobalOffers([a, b], query);
    expect(ranking.global.keys).toEqual(['b:4k', 'a:1080']);
    expect(ranking.duplicateOf).toEqual({});
    expect(archiveSignature(a)).toBeNull();
  });

  it('requires an explicit manual choice when title or season identity is uncertain', () => {
    const uncertain = offer('a:uncertain', { });
    uncertain.identityUncertain = true;
    const confirmed = offer('b:confirmed', {}, 'site-b');
    const items = [uncertain, confirmed];
    const ranking = rankGlobalOffers(items, query);
    const automatic = reconcileGlobalSelection(null, items, ranking);
    expect(ranking.global.keys).toEqual([confirmed.id]);
    expect(ranking.bySite['site-a']?.keys).toEqual([]);
    expect(automatic.selectedIds).toEqual([confirmed.id]);
    expect(setOfferSelected(automatic, items, uncertain.id, true).selectedIds).toEqual([confirmed.id, uncertain.id]);
  });

  it('never recommends or selects a confirmed absent host', () => {
    const absent = offer('a:absent', { });
    absent.host = 'absent';
    const present = offer('b:present', {}, 'site-b');
    const ranking = rankGlobalOffers([absent, present], query);
    expect(isOfferSelectable(absent)).toBe(false);
    expect(ranking.global.keys).toEqual(['b:present']);
    expect(ranking.bySite['site-a']?.keys).toEqual([]);
    expect(setOfferSelected({ selectedIds: [], manuallyAdjusted: false }, [absent], absent.id, true).selectedIds).toEqual([]);
  });
});

describe('progressive global selection', () => {
  it('updates automatic proposals as a better site arrives before any manual change', () => {
    const first = offer('a:first');
    const better = offer('b:better', { videoBitrate: 20e6 }, 'site-b');
    const initial = reconcileGlobalSelection(null, [first], rankGlobalOffers([first], query));
    expect(initial.selectedIds).toEqual(['a:first']);
    const late = [first, better];
    expect(reconcileGlobalSelection(initial, late, rankGlobalOffers(late, query)).selectedIds).toEqual(['b:better']);
  });

  it('preserves a manual deselection and does not silently add late global winners', () => {
    const first = offer('a:first');
    const initial = reconcileGlobalSelection(null, [first], rankGlobalOffers([first], query));
    const manual = setOfferSelected(initial, [first], first.id, false);
    const late = [first, offer('b:better', { }, 'site-b'), offer('b:4k', { resolution: 2160 }, 'site-b')];
    expect(reconcileGlobalSelection(manual, late, rankGlobalOffers(late, query))).toEqual({ selectedIds: [], manuallyAdjusted: true });
  });

  it('preserves a manually selected alternative even after the recommendation changes', () => {
    const first = offer('a:first');
    const alternative = offer('a:alternative', { videoBitrate: 4e6 });
    const initialItems = [first, alternative];
    let manual = reconcileGlobalSelection(null, initialItems, rankGlobalOffers(initialItems, query));
    manual = setOfferSelected(manual, initialItems, first.id, false);
    manual = setOfferSelected(manual, initialItems, alternative.id, true);
    const late = [...initialItems, offer('b:better', { }, 'site-b')];
    expect(reconcileGlobalSelection(manual, late, rankGlobalOffers(late, query)).selectedIds).toEqual(['a:alternative']);
  });

  it('drops disappeared, absent, duplicate, and unknown selected keys without adding new ones', () => {
    const present = offer('a:present');
    const absent = offer('a:absent');
    absent.host = 'absent';
    const current = { selectedIds: ['gone', present.id, present.id, absent.id, 'unknown'], manuallyAdjusted: true };
    expect(reconcileGlobalSelection(current, [present, absent], rankGlobalOffers([present, absent], query)).selectedIds).toEqual([present.id]);
    expect(setOfferSelected(current, [present, absent], 'unknown', true).selectedIds).toEqual([present.id]);
  });

  it('allows an explicit manual archive duplicate while keeping automatic selection unique', () => {
    const a = offer('a:copy');
    const b = offer('b:copy', {}, 'site-b');
    a.variant.links = b.variant.links = ['https://terabytez.org/abcdefghijkl/Film.rar'];
    const items = [a, b];
    const initial = reconcileGlobalSelection(null, items, rankGlobalOffers(items, query));
    expect(initial.selectedIds).toEqual([a.id]);
    expect(setOfferSelected(initial, items, b.id, true).selectedIds).toEqual([a.id, b.id]);
  });
});



describe('global search page behavior', () => {

  const result = (id: string, items: GlobalOffer[], done = false) => ({
    id, query: { ...query, title: id }, done,
    sites: [{ siteId: 'site-a', siteName: 'Site A', status: 'complete', offers: items }],
  });
  let send: ReturnType<typeof vi.fn>;
  const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  async function loadPage(): Promise<void> {
    await import('../src/search/page');
  }
  async function submit(title: string): Promise<void> {
    get<HTMLInputElement>('title').value = title;
    get<HTMLFormElement>('search-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await Promise.resolve();
    await Promise.resolve();
  }
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    localStorage.clear();
    localStorage.setItem('jspider.globalSearch.display',JSON.stringify({resolutions:['4k','1080','720','sd']}));
    window.history.replaceState(null, '', '/');
    document.documentElement.innerHTML = markup;
    send = vi.fn();
    vi.stubGlobal('chrome', { runtime: { sendMessage: send, getURL: (path: string) => `chrome-extension://fixture/${path}` } });
  });
  afterEach(() => {
    window.dispatchEvent(new Event('pagehide'));
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });


  it('reranks after unlock while retaining manual flags and importing those same IDs', async () => {
    const known = offer('a:known');
    const hidden = { ...offer('a:hidden'), host: 'locked' as const, metadataLocked: true, canThank: true };
    hidden.variant.locked = true;
    const fresh = offer('a:4k', { resolution: 2160 });
    let finish!: (value: unknown) => void;
    send.mockImplementation(async (request: { action: string }) => {
      if (request.action === 'search.unlock') return new Promise(resolve => { finish = resolve; });
      return { ok: true, data: result('Film', [known, hidden], true) };
    });
    await loadPage(); await submit('Film');
    const checkbox = document.querySelector<HTMLInputElement>('.offer-checkbox')!;
    checkbox.click(); document.querySelector<HTMLInputElement>('.offer-checkbox')!.click();
    document.querySelector<HTMLButtonElement>('.unlock-article')!.click();
    expect(get<HTMLButtonElement>('import-selected').disabled).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('.unlock-article')!.disabled).toBe(true);
    expect(send.mock.calls.at(-1)?.[0]).toMatchObject({ action: 'search.unlock', id: 'Film', offerId: hidden.id });
    finish({ ok: true, data: result('Film', [known, fresh], true) });
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector('.metadata-locked')).toBeNull();
    expect([...document.querySelectorAll<HTMLInputElement>('.offer-checkbox')].filter(node => node.checked)).toHaveLength(1);
    expect(document.querySelector<HTMLInputElement>('.offer-checkbox')!.checked).toBe(true);
    expect(document.querySelector('[data-offer-id="a:4k"]')?.classList.contains('recommended-global')).toBe(true);
    expect(get<HTMLButtonElement>('import-selected').disabled).toBe(false);
    get<HTMLButtonElement>('import-selected').click(); await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls.find(call => call[0].action === 'search.import')?.[0].offerIds).toEqual([known.id]);
  });

  it('keeps the best 4K and 1080p releases visibly marked in the table after deselection', async () => {
    const best4k = offer('best:4k', { resolution: 2160, videoBitrate: 18e6 });
    const best1080 = offer('best:1080', { resolution: 1080, videoBitrate: 9e6 });
    send.mockResolvedValue({ ok: true, data: result('Film', [best4k, best1080], true) });
    await loadPage(); await submit('Film');

    const renderer = get<HTMLSelectElement>('result-renderer');
    renderer.value = 'table';
    renderer.dispatchEvent(new Event('change'));
    document.querySelector<HTMLInputElement>(`[data-offer-id="${best4k.id}"] input`)!.click();
    document.querySelector<HTMLInputElement>(`[data-offer-id="${best1080.id}"] input`)!.click();

    expect(get('selection-count').textContent).toContain('0 versioni selezionate');
    const row4k = document.querySelector(`[data-offer-id="${best4k.id}"]`)!;
    const row1080 = document.querySelector(`[data-offer-id="${best1080.id}"]`)!;
    expect(row4k.classList.contains('recommended-global')).toBe(true);
    expect(row1080.classList.contains('recommended-global')).toBe(true);
    expect(row4k.querySelector('.global-recommendation-mark')?.textContent).toBe('★ Migliore 4K');
    expect(row1080.querySelector('.global-recommendation-mark')?.textContent).toBe('★ Migliore 1080p');
  });


  it('reselects the best global versions after each successful article unlock', async () => {
    const known = offer('known:1080');
    const hiddenA = { ...offer('hidden:a'), host:'locked' as const, metadataLocked:true, canThank:true };
    const hiddenB = { ...offer('hidden:b'), host:'locked' as const, metadataLocked:true, canThank:true };
    hiddenA.variant.locked = hiddenB.variant.locked = true;
    const first = offer('first:4k', { resolution:2160 });
    const better = offer('better:4k', { resolution:2160, videoBitrate:20e6 }, 'site-b');
    send.mockImplementation(async (request: {action:string;offerId?:string}) => ({ok:true,data: request.action==='search.unlock'
      ? result('Film',request.offerId===hiddenA.id?[known,first,hiddenB]:[known,first,better],true)
      : result('Film',[known,hiddenA,hiddenB],true)}));
    await loadPage(); await submit('Film');
    document.querySelector<HTMLButtonElement>('[data-offer-id="hidden:a"] .unlock-article')!.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector<HTMLInputElement>('[data-offer-id="first:4k"] input')!.checked).toBe(true);
    expect(document.querySelector<HTMLInputElement>('[data-offer-id="known:1080"] input')!.checked).toBe(true);
    document.querySelector<HTMLButtonElement>('[data-offer-id="hidden:b"] .unlock-article')!.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector<HTMLInputElement>('[data-offer-id="better:4k"] input')!.checked).toBe(true);
    expect(document.querySelector<HTMLInputElement>('[data-offer-id="first:4k"] input')!.checked).toBe(false);
    expect(document.querySelector<HTMLInputElement>('[data-offer-id="known:1080"] input')!.checked).toBe(true);
    expect(get('selection-mode').textContent).toContain('aggiornate');
  });


  it.each(['tt1234567','https://www.themoviedb.org/tv/42-title'])('resolves %s without requiring title/year before searching sites',async(identifier)=>{
    const candidate={id:42,title:'Resolved series',year:'2025',mediaKind:'tv',overview:'Plot',poster:'',voteAverage:null,voteCount:0,url:'https://www.themoviedb.org/tv/42',imdbUrl:'https://www.imdb.com/title/tt1234567/'};
    send.mockImplementation(async(request:{action:string})=>({ok:true,data:request.action==='tmdb.search'
      ?{method:'imdb',candidates:[candidate]}:result('Resolved series',[],true)}));
    await loadPage();
    get<HTMLInputElement>('media-id').value=identifier;get('media-id').dispatchEvent(new Event('input'));
    get<HTMLFormElement>('search-form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls.map(call=>call[0].action)).toEqual(['tmdb.search','search.start']);
    expect(send.mock.calls[0]?.[0]).toMatchObject({input:{identifier,title:'',year:''}});
    expect(send.mock.calls[1]?.[0]).toMatchObject({query:{title:'Resolved series',year:'2025',mediaKind:'tv',imdbId:'tt1234567'}});
    expect([get<HTMLInputElement>('title').value,get<HTMLInputElement>('year').value,get<HTMLSelectElement>('media-kind').value]).toEqual(['Resolved series','2025','tv']);
  });
  it('does not contact sites when an ID lookup fails',async()=>{
    send.mockResolvedValue({ok:false,error:{message:'ID non trovato'}});
    await loadPage();get<HTMLInputElement>('media-id').value='tt1234567';
    get('media-id').dispatchEvent(new Event('input'));get<HTMLFormElement>('search-form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls.map(call=>call[0].action)).toEqual(['tmdb.search']);
    expect(get('page-error').textContent).toBe('ID non trovato');
  });

  it.each(['media-id', 'title', 'year', 'media-kind'])('discards a late ID lookup after editing %s', async field => {
    let finish!: (value: unknown) => void;
    send.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    await loadPage();
    get<HTMLInputElement>('media-id').value = 'tt1234567';
    get('media-id').dispatchEvent(new Event('input'));
    get<HTMLFormElement>('search-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    get<HTMLInputElement>(field).value = field === 'media-kind' ? 'tv' : 'edited';
    get(field).dispatchEvent(new Event('input'));
    finish({ ok: true, data: { method: 'imdb', candidates: [{ id: 42, title: 'Old response', year: '2025', mediaKind: 'movie', imdbUrl: '' }] } });
    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls.map(call => call[0].action)).toEqual(['tmdb.search']);
    expect(get('page-error').textContent).toContain('Dati modificati');
    expect(get<HTMLInputElement>('title').value).not.toBe('Old response');
    expect(get<HTMLButtonElement>('start-search').disabled).toBe(false);
  });

  it('rejects malformed links before any request and retains normal title-only validation', async () => {
    await loadPage();
    get<HTMLInputElement>('media-id').value = 'https://other.example/movie/42';
    get('media-id').dispatchEvent(new Event('input'));
    get<HTMLFormElement>('search-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.advanceTimersByTimeAsync(0);
    expect(send).not.toHaveBeenCalled();
    expect(get('page-error').textContent).toContain('Inserisci un ID');
    get<HTMLInputElement>('media-id').value = '';
    get('media-id').dispatchEvent(new Event('input'));
    get<HTMLFormElement>('search-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(send).not.toHaveBeenCalled();
  });

  it('automatically resolves a full ID link passed without a title from the sidebar', async () => {
    window.history.replaceState(null, '', '/?identifier=' + encodeURIComponent('https://www.themoviedb.org/movie/348-alien'));
    send.mockImplementation(async (request: { action: string }) => ({ ok: true, data: request.action === 'tmdb.search'
      ? { method: 'tmdb', candidates: [{ id: 348, title: 'Alien', year: '1979', mediaKind: 'movie', imdbUrl: 'https://www.imdb.com/title/tt0078748/' }] }
      : result('Alien', [], true) }));
    await loadPage();
    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls.map(call => call[0].action)).toEqual(['tmdb.search', 'search.start']);
    expect(send.mock.calls[1]?.[0]).toMatchObject({ query: { title: 'Alien', year: '1979', imdbId: 'tt0078748' } });
  });

  it('keeps the page-derived IMDb as a title-search filter without making it an explicit ID lookup', async () => {
    window.history.replaceState(null, '', '/?title=Alien&year=1979&sourceImdbId=tt0078748');
    send.mockResolvedValue({ ok: true, data: result('Alien', [], true) });
    await loadPage();
    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls.map(call => call[0].action)).toEqual(['search.start']);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ query: { title: 'Alien', imdbId: 'tt0078748' } });
    expect(get<HTMLInputElement>('media-id').value).toBe('');
    get<HTMLInputElement>('title').value = 'New title';
    get('title').dispatchEvent(new Event('input'));
    await submit('New title');
    expect(send.mock.calls.at(-1)?.[0].query).not.toHaveProperty('imdbId');
  });

  it('shows thanks failures inside the original card and permits retry', async () => {
    const hidden = { ...offer('a:hidden'), host: 'locked' as const, metadataLocked: true, canThank: true };
    hidden.variant.locked = true;
    send.mockImplementation(async (request: { action: string }) => request.action === 'search.unlock'
      ? { ok: false, error: { message: 'Crediti insufficienti' } } : { ok: true, data: result('Film', [hidden], true) });
    await loadPage(); await submit('Film');
    document.querySelector<HTMLButtonElement>('.unlock-article')!.click();
    await vi.advanceTimersByTimeAsync(0);
    const row = document.querySelector('[data-offer-id="a:hidden"]')!;
    expect(row.querySelector('[role="alert"]')?.textContent).toBe('Crediti insufficienti');
    expect(row.querySelector<HTMLButtonElement>('button')!.disabled).toBe(false);
    expect(get('page-error').hidden).toBe(true);
    expect(get<HTMLButtonElement>('import-selected').disabled).toBe(true);
  });

  it('keeps queued, login, error and unavailable cards while hiding truly empty sites', async () => {
    const unavailable = offer('a:absent');
    unavailable.host = 'absent';
    const state = result('Film', [unavailable]);
    const sites = [
      ...state.sites,
      { siteId: 'waiting', siteName: 'Waiting Site', status: 'queued', offers: [] },
      { siteId: 'login', siteName: 'Login Site', status: 'authentication-required', offers: [], message: 'Accesso richiesto' },
      { siteId: 'error', siteName: 'Timeout Site', status: 'error', offers: [], message: 'Timeout esplicito' },
      { siteId: 'empty', siteName: 'Empty Site', status: 'empty', offers: [] },
    ];
    send.mockResolvedValue({ ok: true, data: { ...state, sites } });
    await loadPage();
    await submit('Film');
    expect(get('sites').textContent).toContain('Waiting Site');
    expect(get('sites').textContent).toContain('Login Site');
    expect(get('sites').textContent).toContain('Timeout esplicito');
    expect(get('sites').textContent).not.toContain('Empty Site');
    expect(document.querySelector<HTMLInputElement>('.offer-checkbox')?.disabled).toBe(true);
    expect(get<HTMLButtonElement>('import-selected').disabled).toBe(true);
    get<HTMLSelectElement>('result-view').value='quality';get('result-view').dispatchEvent(new Event('change'));
    expect(get('sites').textContent).toContain('Waiting Site');expect(get('sites').textContent).toContain('Login Site');
    expect(get('sites').textContent).toContain('Timeout esplicito');
    expect((get('sites').lastElementChild as HTMLElement).dataset.group).toBe('empty');
  });

  it('preserves a manual checkbox choice and edited query while late sites change ranking', async () => {
    const first = offer('a:first');
    const better = offer('b:better', { });
    send.mockImplementation(async (request: { action: string }) => ({ ok: true, data: request.action === 'search.start' ? result('First search', [first]) : result('First search', [first, better], true) }));
    await loadPage();
    await submit('First search');
    const checkbox = document.querySelector<HTMLInputElement>('.offer-checkbox')!;
    expect(checkbox.checked).toBe(true);
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));
    get<HTMLInputElement>('title').value = 'Unsaved next title';
    await vi.advanceTimersByTimeAsync(config.pollIntervalMs);
    expect([...document.querySelectorAll<HTMLInputElement>('.offer-checkbox')].every(item => !item.checked)).toBe(true);
    expect(get<HTMLInputElement>('title').value).toBe('Unsaved next title');
    expect(get('selection-mode').textContent).toContain('Scelta manuale conservata');
    expect(get<HTMLButtonElement>('import-selected').disabled).toBe(true);
  });

  it('ignores an old polling response after a newer query starts', async () => {
    let resolveOld!: (response: unknown) => void;
    const oldResponse = new Promise(resolve => { resolveOld = resolve; });
    send.mockImplementation((request: { action: string; query?: GlobalQuery; id?: string }) => {
      if (request.action === 'search.get') return oldResponse;
      if (request.action === 'search.cancel') return Promise.resolve({ ok: true, data: result('Old title', [], true) });
      return Promise.resolve({ ok: true, data: result(request.query!.title, [offer(request.query!.title)], request.query!.title === 'New title') });
    });
    await loadPage();
    await submit('Old title');
    await vi.advanceTimersByTimeAsync(config.pollIntervalMs);
    await submit('New title');
    resolveOld({ ok: true, data: result('Old title', [offer('old:late')], true) });
    await Promise.resolve();
    await Promise.resolve();
    expect(get('results-title').textContent).toBe('Risultati per New title');
    expect(get('sites').textContent).not.toContain('old:late');
    expect(send).toHaveBeenCalledWith({ target: 'background', action: 'search.cancel', id: 'Old title' });
  });

  it('shows a polling error and recovers on the next configured interval', async () => {
    send.mockResolvedValueOnce({ ok: true, data: result('Film', [offer('a:first')]) })
      .mockRejectedValueOnce(new Error('Connessione interrotta'))
      .mockResolvedValueOnce({ ok: true, data: result('Film', [offer('a:first')], true) });
    await loadPage();
    await submit('Film');
    await vi.advanceTimersByTimeAsync(config.pollIntervalMs);
    expect(get('page-error').hidden).toBe(false);
    expect(get('page-error').textContent).toContain('Connessione interrotta');
    await vi.advanceTimersByTimeAsync(config.pollIntervalMs);
    expect(get('page-error').hidden).toBe(true);
    expect(get('search-status').textContent).toContain('Ricerca terminata');
    expect(get<HTMLButtonElement>('cancel-search').disabled).toBe(true);
  });

  it('switches between site/quality views and columns without changing selection or repeating the search', async () => {
    const global4k = offer('a:global4k', {resolution:2160,width:3840,height:2160,videoBitrate:30e6});
    const global1080 = offer('a:global1080', {});
    const local = offer('b:local', {}, 'site-b');
    local.variant.collectors=['https://www.keeplinks.org/p32/abcdefghijkl','https://filecrypt.cc/Container/ABCDEF1234.html','https://lficrypt.org/abcdef1234.html'];
    const alternative = offer('b:other', {resolution:720,width:1280,height:720,}, 'site-b');
    send.mockResolvedValue({ok:true,data:{...result('Film',[global4k,global1080],true),
      sites:[{siteId:'site-a',siteName:'Site A',status:'complete',offers:[global4k,global1080]},
      {siteId:'site-b',siteName:'Site B',status:'complete',offers:[local,alternative]},
      {siteId:'empty',siteName:'Empty Site',status:'empty',offers:[]}]}});
    await loadPage(); await submit('Film');
    const initial=[...document.querySelectorAll<HTMLInputElement>('.offer-checkbox')].filter(node=>node.checked).map(node=>node.dataset.focusKey);
    get<HTMLSelectElement>('result-view').value='quality';get('result-view').dispatchEvent(new Event('change'));
    get<HTMLSelectElement>('result-columns').value='4';get('result-columns').dispatchEvent(new Event('change'));
    expect(get('sites').dataset.view).toBe('quality');expect(get('sites').dataset.columns).toBe('4');
    expect([...document.querySelectorAll('.quality-group h3')].map(node=>node.textContent)).toEqual(['Migliori globali','Migliori dei singoli siti','Altre versioni']);
    expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(4);
    expect([...get('sites').children].map(node=>(node as HTMLElement).dataset.group)).toEqual(['global','site','alternative','empty']);
    expect([...document.querySelectorAll<HTMLInputElement>('.offer-checkbox')].filter(node=>node.checked).map(node=>node.dataset.focusKey)).toEqual(initial);
    const localRow=[...document.querySelectorAll<HTMLElement>('.offer-row')].find(node=>node.dataset.offerId===local.id)!;
    for(const text of ['Keeplinks','Filecrypt','LFiCrypt'])expect(localRow.textContent).toContain(text);
    const check=localRow.querySelector<HTMLInputElement>('input')!;check.checked=true;check.dispatchEvent(new Event('change'));
    get<HTMLSelectElement>('result-view').value='site';get('result-view').dispatchEvent(new Event('change'));
    expect(document.querySelectorAll('.site-card')).toHaveLength(2);
    expect([...document.querySelectorAll<HTMLInputElement>('.offer-checkbox')].filter(node=>node.checked)).toHaveLength(3);
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem('jspider.globalSearch.presentation')!)).toEqual({view:'site',columns:4});
  });

  it('restores only visual preferences on an empty global search page',async()=>{
    localStorage.setItem('jspider.globalSearch.presentation',JSON.stringify({view:'quality',columns:3}));
    await loadPage();
    expect(get<HTMLSelectElement>('result-view').value).toBe('quality');
    expect(get<HTMLSelectElement>('result-columns').value).toBe('3');
    expect(get<HTMLInputElement>('title').value).toBe('');expect(send).not.toHaveBeenCalled();
  });
  it('groups 4K and 1080p in fixed columns and preserves manual picks through view changes and import',async()=>{
    const four=offer('4k',{resolution:2160}),full=offer('1080'),low=offer('720',{resolution:720}),unknown=offer('unknown',{resolution:null});
    send.mockResolvedValue({ok:true,data:result('Film',[low,full,unknown,four],true)});
    await loadPage();await submit('Film');
    document.querySelector<HTMLInputElement>('[data-offer-id="1080"] input')!.click();
    document.querySelector<HTMLInputElement>('[data-offer-id="720"] input')!.click();
    get<HTMLSelectElement>('result-columns').value='4';get('result-columns').dispatchEvent(new Event('change'));
    get<HTMLSelectElement>('result-view').value='resolution';get('result-view').dispatchEvent(new Event('change'));
    expect(get('sites').dataset.view).toBe('resolution');expect(get('sites').dataset.columns).toBe('2');
    expect(get<HTMLSelectElement>('result-columns').disabled).toBe(true);
    expect([...get('sites').children].map(node=>(node as HTMLElement).dataset.group)).toEqual(['resolution-2160','resolution-1080','resolution-other']);
    expect(document.querySelector('[data-group="resolution-2160"] [data-offer-id="4k"]')).not.toBeNull();
    expect(document.querySelector('[data-group="resolution-1080"] [data-offer-id="1080"]')).not.toBeNull();
    expect(document.querySelector('[data-group="resolution-other"] [data-offer-id="720"]')).not.toBeNull();
    expect(document.querySelectorAll('.offer-checkbox')).toHaveLength(4);
    get<HTMLSelectElement>('result-view').value='site';get('result-view').dispatchEvent(new Event('change'));
    expect(get<HTMLSelectElement>('result-columns').value).toBe('4');expect(get<HTMLSelectElement>('result-columns').disabled).toBe(false);
    get<HTMLButtonElement>('import-selected').click();await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls.find(call=>call[0].action==='search.import')?.[0].offerIds).toEqual(['4k','720']);
  });

});
