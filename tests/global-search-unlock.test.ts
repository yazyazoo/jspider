// @vitest-environment jsdom
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { parseTechnicalReport } from '../src/domain/technical';
import type { PageSnapshot } from '../src/domain/models';
import type { GlobalSearchState } from '../src/search/contracts';
import { offersFromSnapshot } from '../src/search/offers';
import { rankGlobalOffers, isOfferSelectable } from '../src/search/selection';
import { renderSearchResults } from '../src/search/results';
const mocks = vi.hoisted(() => ({ get: vi.fn(), replace: vi.fn(), tab: vi.fn() }));
vi.mock('../src/search/background', () => ({ getGlobalSearch: mocks.get, replaceSearchArticle: mocks.replace }));
vi.mock('../src/search/browser-transport', () => ({ withSiteTab: mocks.tab }));
import { unlockSearchArticle } from '../src/search/article-unlock';

const query = { title: 'Whalefall', year: '2026', mediaKind: 'movie' as const, profile: '4k1080' as const, limitMbps: 0 };
const url = 'https://laforestaincantata.me/index.php?newsid=123';
function snapshot(): PageSnapshot {
 return { siteId: 'laforestaincantata', siteName: 'Foresta', sourceUrl: url, title: 'Whalefall', year: '2026', mediaKind: 'movie', imdbId: '',
 supportsThanks: true, thanksMode: 'unlock-container', variants: [{ key: 'article', packageName: 'Whalefall tutte le codifiche', password: '',
 links: [], linksLoaded: false, locked: true, technical: parseTechnicalReport('') }] };
}
let state: GlobalSearchState;
let send: ReturnType<typeof vi.fn>;
beforeEach(() => {
 const page = snapshot();
 state = { id: 'session', query, done: true, sites: [{ siteId: page.siteId, siteName: page.siteName, status: 'complete',
 offers: offersFromSnapshot(query, page, url) }] };
 send = vi.fn();
 vi.stubGlobal('chrome', { tabs: { sendMessage: send } });
 mocks.get.mockResolvedValue(state);
 mocks.tab.mockImplementation(async (_site: string, fn: (tabId: number) => Promise<unknown>) => fn(12));
 mocks.replace.mockImplementation(async (_id, _offerId, offers) => ({ ...state, sites: [{ ...state.sites[0], offers }] }));
});
afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); });
describe('explicit global article unlock', () => {
 it('keeps hidden MediaInfo outside the version comparison and renders an explicit action', () => {
  const offer = state.sites[0]!.offers[0]!;
  expect(offer.metadataLocked).toBe(true);
  expect(isOfferSelectable(offer)).toBe(false);
  const ranking = rankGlobalOffers([offer], query);
  expect(ranking.global.keys).toEqual([]);
  const target = document.createElement('div'); const unlock = vi.fn();
  renderSearchResults(document, target, { sites: state.sites, ranking, selected: new Set(), presentation: { view: 'quality', columns: 4 },
   importing: false, onToggle: vi.fn(), onUnlock: unlock });
  expect(target.querySelector('.version-technical')).toBeNull();
  expect(target.querySelector('input')).toBeNull();
  const button = target.querySelector('button')!;
  expect(button.textContent).toBe('Ringrazia e carica le versioni');
  expect(target.querySelector('[data-group="locked"]')).not.toBeNull();
  button.click(); expect(unlock).toHaveBeenCalledWith(offer.id);
  expect(send).not.toHaveBeenCalled();
 });
 it('thanks only the clicked source and replaces its placeholder with real filtered variants', async () => {
  const offer = state.sites[0]!.offers[0]!;
  const fresh = snapshot(); fresh.thanksMode = 'validate-selection';
  fresh.variants = [1080,2160].map(resolution => ({ ...fresh.variants[0]!, key: String(resolution), locked: false, linksLoaded: true,
   links: ['https://terabytez.org/abcdefghijkl/Film' + resolution + '.rar'], technical: parseTechnicalReport('', resolution + 'p HEVC') }));
  fresh.variants.push({ ...fresh.variants[0]!, key: 'filestore', links: ['https://filestore.me/abcdefghijkl/Film.rar'] });
  send.mockResolvedValue({ ok: true, data: { context: fresh, thanks: { thanked: ['article'], already: [], failed: [], replacements: { article: ['1080','2160'] } } } });
  const result = await unlockSearchArticle(state.id, offer.id);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0]).toEqual([12, { target: 'content', action: 'search.article', siteId: offer.siteId, url, thank: true,
   variantKeys: ['article'], expectedQuery: query, expandContainer: true }]);
  expect(mocks.tab.mock.calls[0]?.[2]).toEqual({ waitForCompletion: true });
  expect(result.sites[0]!.offers.map(item => item.sourceKey)).toEqual(['1080', '2160', 'filestore']);
  expect(result.sites[0]!.offers.every(item => !item.metadataLocked && item.host === 'available')).toBe(true);
 });
 it('retains the article publication date when refreshed adapter data omit it', async () => {
  const offer = state.sites[0]!.offers[0]!;
  offer.snapshot.articlePublishedOn = '2026-12-07';
  const fresh = snapshot();
  fresh.thanksMode = 'validate-selection'; fresh.variants[0]!.locked = false; fresh.variants[0]!.linksLoaded = true;
  fresh.variants[0]!.links = ['https://terabytez.org/abcdefghijkl/Film.rar'];
  send.mockResolvedValue({ ok: true, data: { context: fresh, thanks: { thanked: ['article'], already: [], failed: [] } } });

  const result = await unlockSearchArticle(state.id, offer.id);

  expect(result.sites[0]!.offers[0]!.snapshot.articlePublishedOn).toBe('2026-12-07');
 });
 it.each(['forged', 'collector'])('rejects %s actions before contacting the site', async mode => {
  const offer = state.sites[0]!.offers[0]!;
  if (mode === 'collector') { offer.canThank = false; offer.variant.locked = false; }
  await expect(unlockSearchArticle(state.id, mode === 'forged' ? 'foreign' : offer.id)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled(); expect(mocks.replace).not.toHaveBeenCalled();
 });
 it.each(['failed', 'wrong-source', 'wrong-title', 'still-locked'])('preserves stored data after %s and allows retry', async mode => {
  const fresh = snapshot();
  fresh.thanksMode = 'validate-selection'; fresh.variants[0]!.locked = false; fresh.variants[0]!.linksLoaded = true;
  fresh.variants[0]!.links = ['https://terabytez.org/abcdefghijkl/Film.rar'];
  if (mode === 'wrong-source') fresh.sourceUrl = url.replace('123','999');
  if (mode === 'wrong-title') fresh.title = 'Other film';
  if (mode === 'still-locked') fresh.variants[0]!.locked = true;
  send.mockResolvedValue({ ok: true, data: { context: fresh,
   thanks: { thanked: [], already: [], failed: mode === 'failed' ? [{ key: 'article', error: 'Crediti insufficienti' }] : [] } } });
  const id = state.sites[0]!.offers[0]!.id;
  await expect(unlockSearchArticle(state.id, id)).rejects.toThrow();
  expect(mocks.replace).not.toHaveBeenCalled();
  send.mockRejectedValue(new Error('Rete non disponibile'));
  await expect(unlockSearchArticle(state.id, id)).rejects.toThrow(/Rete/);
 });

 it('uses the real Foresta adapter to expand an all-codings article after one explicit thanks', async () => {
  const { siteModules } = await import('../src/sites/registry');
  const { handleSearchContent } = await import('../src/search/content-transport');
  const title = 'Whalefall (2026) WebDL Tutte Le Codifiche Disponibili';
  const locked = '<meta property="og:title" content="' + title + '"><div id="full-story"><div id="thx"><a onclick="tanksForNews(123)">Ringrazia</a></div></div>';
  const card = (resolution: number) => '<article data-film-version-card><div class="film-version-card-read__badge">WebDL ' + resolution
   + 'p HEVC</div><a href="https://terabytez.org/abcdefghijkl/film' + resolution + '.rar">Link</a><div data-report-panel>'
   + 'General<br>Duration : 2 h<br>Video<br>Format : HEVC<br>Width : ' + (resolution === 1080 ? 1920 : 3840)
   + ' pixels<br>Height : ' + resolution + ' pixels<br>Bit rate : 10 Mb/s</div></article>';
  const unlocked = '<meta property="og:title" content="' + title + '"><div id="full-story">' + card(1080) + card(2160) + '</div>';
  let posted = false;
  const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
   if (init?.method === 'POST') { posted = true; return new Response('ok'); }
   return new Response(posted ? unlocked : locked);
  });
  vi.stubGlobal('fetch', fetcher);
  const adapter = siteModules.find(site => site.definition.siteId === 'laforestaincantata')!.article!;
  const original = adapter.readPage(new DOMParser().parseFromString(locked, 'text/html'), url);
  state.sites[0]!.offers = offersFromSnapshot(query, original, url);
  expect(state.sites[0]!.offers[0]!.metadataLocked).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
  send.mockImplementation(async (_tab: number, message) => ({ ok: true,
   data: await handleSearchContent(message, new URL(url).origin) }));
  const result = await unlockSearchArticle(state.id, state.sites[0]!.offers[0]!.id);
  expect(fetcher.mock.calls.filter(call => call[1]?.method === 'POST')).toHaveLength(1);
  const offers = result.sites[0]!.offers;
  expect(offers.map(offer => offer.variant.technical.resolution)).toEqual([1080,2160]);
  expect(offers.every(offer => !offer.metadataLocked && !offer.canThank)).toBe(true);
  expect(rankGlobalOffers(offers, query).global.keys).toHaveLength(2);
 });

 it('coalesces repeated clicks on the same article', async () => {
  let finish!: (value: unknown) => void;
  send.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const id = state.sites[0]!.offers[0]!.id;
  const a = unlockSearchArticle(state.id, id); const b = unlockSearchArticle(state.id, id);
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  const fresh = snapshot(); fresh.thanksMode = 'validate-selection'; fresh.variants[0]!.locked = false;
  fresh.variants[0]!.linksLoaded = true; fresh.variants[0]!.links = ['https://terabytez.org/abcdefghijkl/Film.rar'];
  finish({ ok: true, data: { context: fresh, thanks: { thanked: ['article'], already: [], failed: [] } } });
  await Promise.all([a,b]); expect(mocks.replace).toHaveBeenCalledTimes(1);
 });

 it('thanks the related DDLItalia article chosen in the sidebar comparison', async () => {
  const { ddlItaliaAdapter } = await import('../src/sites/ddlitalia/article');
  const { createComparisonReference } = await import('../src/search/comparison/reference');
  const { handleSearchContent } = await import('../src/search/content-transport');
  const origin = 'https://www.ddlitalia.biz';
  const primaryUrl = origin + '/331787-whalefall-1080p.html';
  const relatedUrl = origin + '/328751-whalefall-2160p.html';
  const page = (resolution: number, articleId: number, locked: boolean) =>
   `<h1 id="news-title">Whalefall (2026) WEB-DL ${resolution}p HEVC</h1><div id="full-story">
    <pre>Video\nFormat : HEVC\nHeight : ${resolution} pixels\nBit rate : 10 Mb/s</pre><div id="thx">
    ${locked ? `<a onclick="tanksForNews(${articleId})">Ringrazia</a>` : '<a href="https://terabytez.org/abcdefghijkl/film.rar">RAR</a>'}</div></div>`;
  const read = (url: string, html: string) => ddlItaliaAdapter.readPage(new DOMParser().parseFromString(html, 'text/html'), url);
  const primaryHtml = page(1080, 331787, true);
  const relatedHtml = page(2160, 328751, true);
  const source = read(primaryUrl, primaryHtml);
  source.variants.push(...read(relatedUrl, relatedHtml).variants);
  const [reference] = createComparisonReference(query, source, ['ddlitalia:328751']);
  state.sites = [{ siteId: source.siteId, siteName: source.siteName, status: 'complete', offers: [reference!] }];
  mocks.get.mockResolvedValue(state);
  let posted = false;
  const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
   if (options?.method === 'POST') {
    expect(url).toBe(origin + '/engine/ajax/thankspro.php');
    expect(new URLSearchParams(String(options.body)).get('news_id')).toBe('328751');
    posted = true;
    return new Response('ok');
   }
   return new Response(url === relatedUrl ? page(2160, 328751, !posted) : primaryHtml);
  });
  vi.stubGlobal('fetch', fetcher);
  send.mockImplementation(async (_tab: number, message) => ({ ok: true, data: await handleSearchContent(message, origin) }));

  const result = await unlockSearchArticle(state.id, reference!.id);

  expect(result.sites[0]!.offers[0]).toMatchObject({ articleUrl: relatedUrl, sourceKey: 'ddlitalia:328751', host: 'available' });
  expect(fetcher.mock.calls.filter(call => call[1]?.method === 'POST')).toHaveLength(1);
  expect(fetcher.mock.calls.some(([url]) => url === primaryUrl)).toBe(false);
 });
});
