// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buildSearchUrl, searchSite } from '../src/search/providers';
import type { GlobalQuery } from '../src/search/contracts';
import { siteModules } from '../src/sites/registry';
import bounds from '../src/search/config.json';

const query: GlobalQuery = { title: 'A Film', year: '2026', mediaKind: 'movie', profile: '4k1080', limitMbps: 30 };
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const link = 'https://terabytez.org/a/film.part1.rar';
const report = '<pre>General\nDuration : 1 h 40 min\nVideo\nFormat : HEVC\nWidth : 3840 pixels\nHeight : 2160 pixels\nBit rate : 20 Mb/s</pre>';
const sites = [
  ['titanhd', 'https://titanhd.space', '/catalogo/123'],
  ['laforestaincantata', 'https://laforestaincantata.me', '/index.php?newsid=123'],
  ['ddlitalia', 'https://www.ddlitalia.biz', '/123-a-film.html'],
  ['oltreilparadiso', 'https://oltreilparadiso.foo', '/film/123-a-film.html'],
  ['clubnews', 'https://clubnews.biz', '/film/123-a-film.html'],
  ['ctrlhits', 'https://ctrlhits.online', '/films-hd/123-a-film.html'],
  ['mondowarezz', 'https://mondowarezz.cz', '/films/123-a-film.html'],
  ['lostplanet', 'https://lostplanet.online', '/films-hd/123-a-film.html'],
  ['hditaliabits', 'https://hditaliabits.online', '/film/123-a-film.html'],
] as const;
function article(site: string, label = 'A Film (2026) WEB-DL 2160p HEVC', links = `<a href="${link}">download</a>`) {
  const body = `${report}${links}`;
  switch (site) {
    case 'titanhd': return `<script type="application/ld+json">{"@type":"Movie","name":"A Film","datePublished":"2026"}</script><div data-rel-panel><div data-hl data-hl-key="4k" data-hl-package="${label}">${report}<div data-hl-links="${links.includes('terabytez') ? link : 'https://filestore.me/a/film.rar'}"></div></div></div>`;
    case 'laforestaincantata': return `<meta property="og:title" content="${label}"><div id="full-story">${body}</div>`;
    case 'ddlitalia': return `<h1 id="news-title">${label}</h1><div id="full-story">${body}</div>`;
    case 'oltreilparadiso': return `<article class="page"><header class="page__header"><h1>${label}</h1></header><div class="page__text">${body}</div></article>`;
    case 'clubnews': return `<div id="dle-content"><div class="Dwrapper"><h1 id="news-title">${label}</h1><div class="entry-content">${body}</div></div></div>`;
    case 'ctrlhits': return `<div id="maincontent"><h1 id="news-title">${label}</h1><div class="postpadding"><div id="thx">${body}</div></div></div>`;
    case 'mondowarezz': return `<div id="dle-content"><article class="full"><h1 class="fone">${label}</h1><div class="locandina-short"><div id="thx">${body}</div></div></article></div>`;
    case 'lostplanet': return `<div id="dle-content"><article class="story full"><h1 id="news-title">${label}</h1><div class="story_c">${body}</div></article></div>`;
    case 'hditaliabits': return `<article class="short-item"><header class="short-head"><h1>${label}</h1></header><div class="full-text">${body}</div></article>`;
    default: throw new Error('Unknown fixture site');
  }
}
function result(url: string, label = 'A Film (2026) WEB-DL 2160p') {
  return `<main><div id="dle-content"><h2 class="card__title basetitle story_h short-title"><span class="titledefault"><a class="cc__title" href="${url}">${label}</a></span></h2></div></main>`;
}
function reader(search: string, documents: Record<string, string>, requested: string[] = []) {
  return async (url: string) => {
    requested.push(url);
    return { document: parse(documents[url] ?? search), url };
  };
}

describe('global internal title providers', () => {

  it('uses the editable site query without replacing the validated identity', () => {
    const manual = { ...query, searchText: 'Film versione restaurata 2026' };
    const url = new URL(buildSearchUrl('hditaliabits', manual));
    expect(url.searchParams.get('story')).toBe('Film versione restaurata 2026');
    expect(manual.title).toBe('A Film');
  });

  it('searches DDLItalia without the confirmed year and still checks the article year', async () => {
    const ddlQuery = { ...query, searchText: 'A Film 2026' };
    const origin = 'https://www.ddlitalia.biz';
    const correct = origin + '/123-a-film.html', wrongYear = origin + '/124-a-film.html';
    const requests: string[] = [];
    const found = await searchSite('ddlitalia', ddlQuery, reader(result(correct) + result(wrongYear, 'A Film'), {
      [correct]: article('ddlitalia'),
      [wrongYear]: article('ddlitalia', 'A Film (2025) WEB-DL 2160p'),
    }, requests));
    expect(new URL(requests[0]!).searchParams.get('story')).toBe('A Film');
    expect(requests.slice(1)).toEqual([correct, wrongYear]);
    expect(found.offers.map(offer => offer.articleUrl)).toEqual([correct]);
    for (const [site] of sites.filter(([id]) => id !== 'ddlitalia' && id !== 'titanhd')) {
      const request = new URL(buildSearchUrl(site, ddlQuery));
      expect(request.searchParams.get('story')).toBe(ddlQuery.searchText);
    }
  });

  it('searches TitanHD by title and rejects articles from the wrong year', async () => {
    const titanQuery = { ...query, searchText: 'A Film 2026' };
    const correct = 'https://titanhd.space/catalogo/123', wrongYear = 'https://titanhd.space/catalogo/124';
    const requests: string[] = [];
    const found = await searchSite('titanhd', titanQuery, reader(result(correct) + result(wrongYear, 'A Film'), {
      [correct]: article('titanhd'),
      [wrongYear]: article('titanhd').replace('"datePublished":"2026"', '"datePublished":"2025"'),
    }, requests));
    expect(new URL(requests[0]!).searchParams.get('q')).toBe('A Film');
    expect(requests.slice(1)).toEqual([correct, wrongYear]);
    expect(found.offers.map(offer => offer.articleUrl)).toEqual([correct]);
  });

  it.each([
    ['A Film', 'A Film restaurato (2026)', 'A Film restaurato'],
    ['It', 'It 2026', 'It'],
    ['A Film 2026', 'A Film 2026', 'A Film 2026'],
  ])('preserves the intended DDLItalia title when the validated title is %s', (title, searchText, expected) => {
    const url = new URL(buildSearchUrl('ddlitalia', { ...query, title, searchText }));
    expect(url.searchParams.get('story')).toBe(expected);
  });

  it.each(['ctrlhits', 'mondowarezz', 'lostplanet'])('finds composite titles using term search on %s and filters unrelated results', async site => {
    const composite = { ...query, title: 'Tony - Diario di un giovane cuoco' };
    const entry = sites.find(item => item[0] === site)!;
    const url = entry[1] + '/films-hd/123-tony.html';
    const calls: string[] = [];
    const found = await searchSite(site, composite, async value => {
      calls.push(value);
      if (value === url) return { url: value, document: parse(article(site, 'Tony - Diario di un giovane cuoco (2026) WEB-DL 2160p HEVC')) };
      const target = new URL(value);
      expect(target.searchParams.get('titleonly')).toBe('3');
      expect(target.searchParams.get('story')).toBe(composite.title);
      return { url: value, document: parse(target.searchParams.get('all_word_seach') === '0'
        ? result(url, 'Tony - Diario di un giovane cuoco (2026) WEB-DL 2160p') + result(entry[1] + '/films-hd/124-other.html', 'Tony Arzenta (2026) WEB-DL 2160p')
        : '<div class="berror">La ricerca non ha prodotto nessun risultato.</div>') };
    });
    expect(found.status).toBe('complete');
    expect(found.offers).toHaveLength(1);
    expect(calls.slice(1)).toEqual([url]);
  });

  it('uses non-exact title terms on HDItaliaBits so composite localized titles remain discoverable', async () => {
    const composite = { ...query, title:'Whalefall - Nella balena' };
    const url = new URL(buildSearchUrl('hditaliabits',composite));
    expect(url.searchParams.get('story')).toBe(composite.title);
    expect(url.searchParams.get('titleonly')).toBe('3');
    expect(url.searchParams.get('all_word_seach')).toBe('0');
    const path='https://hditaliabits.online/595164-whalefall-nella-balena.html';
    const requests:string[]=[];
    const found=await searchSite('hditaliabits',composite,async value=>{
      requests.push(value);
      if(value===path)return {url:value,document:parse(article('hditaliabits','Whalefall - Nella balena (2026) WebDL 2160p HEVC'))};
      return {url:value,document:parse(new URL(value).searchParams.get('all_word_seach')==='0'
        ? '<div id="dle-content"><a class="sres-wrap" href="'+path+'"><div class="sres-date">Today</div><h2>Whalefall - Nella balena (2026) 2160p</h2></a></div>'
        : '<main>No results found</main>')};
    });
    expect(found.status).toBe('complete');expect(found.offers).toHaveLength(1);expect(requests).toContain(path);
  });

  it('recognizes the localized Oltre il Paradiso empty notice and preserves restriction errors', async () => {
    const notice = (text: string) => '<main><div class="message"><h3>Informazioni</h3><div>' + text + '</div></div><form id="fullsearch"><input name="story"></form></main>';
    const missing = await searchSite('oltreilparadiso', { ...query, title: 'Mis muertos tristes', mediaKind: 'tv', season: 1 },
      reader(notice('Spiacenti, la ricerca nel sito non ha prodotto risultati. Prova a modificare o abbreviare la tua richiesta.'), {}));
    expect(missing.status).toBe('empty');
    expect(missing.message).toBeUndefined();
    expect(missing.offers).toHaveLength(0);
    const limited = await searchSite('oltreilparadiso', query, reader(notice('La ricerca nel sito non è al momento consentita. Riprova più tardi.'), {}));
    expect(limited.status).toBe('error');
  });

  it('recognizes the DDLItalia empty notice outside dle-content without hiding site errors', async () => {
    const notice = (text: string) => '<div class="box7"><div class="module-title"><h2>Informazione</h2></div>'
      + '<div class="module-content"><div class="info">' + text + '<div class="clear"></div></div></div></div>'
      + '<div id="dle-content"><form id="fullsearch"><input name="story"></form></div>';
    const missing = await searchSite('ddlitalia', { ...query, title: 'I Ragazzi Del Columbus', year: '2023' },
      reader(notice('Unfortunately, site search yielded no results. Try to change or shorten your request.'), {}));
    expect(missing.status).toBe('empty');
    expect(missing.message).toBeUndefined();
    expect(missing.offers).toHaveLength(0);
    const limited = await searchSite('ddlitalia', query, reader(notice('Too many searches. Please try again later.'), {}));
    expect(limited.status).toBe('error');
    expect(limited.message).toContain('non leggibili');
  });

  it('recognizes the ClubNews English empty notice instead of reporting an unreadable site', async () => {
    const found = await searchSite('clubnews', { ...query, title: 'Tony - Diario di un giovane cuoco' },
      reader('<div id="dle-content"><form id="fullsearch"></form></div><div class="berror">Information<br>The search did not return any results.</div>', {}));
    expect(found.status).toBe('empty');
    expect(found.offers).toHaveLength(0);
    expect(found.message).toBeUndefined();
  });

  it('recognizes a LostPlanet empty result notice outside the search form container', async () => {
    const read = reader('<div class="berror"><div class="berror_c">Unfortunately, site search yielded no results. Try to change or shorten your request.</div></div><div id="dle-content"><form><input name="story"></form></div>', {});
    const found = await searchSite('lostplanet', { ...query, title: 'Coutures' }, read);
    expect(found.status).toBe('empty'); expect(found.offers).toEqual([]);
  });
  it.each(sites)('reads %s article variants without invoking a loader or thanks', async (id, origin, path) => {
    const url = origin + path;
    const adapter = siteModules.find(module => module.definition.siteId === id)!.article!;
    const load = adapter.loadPage ? vi.spyOn(adapter, 'loadPage').mockRejectedValue(new Error('recursive traversal')) : undefined;
    const thank = adapter.thankSelected ? vi.spyOn(adapter, 'thankSelected').mockRejectedValue(new Error('must never thank')) : undefined;
    try {
      const found = await searchSite(id, query, reader(result(url), { [url]: article(id) }));
      expect(found.status).toBe('complete');
      expect(found.offers).toHaveLength(1);
      expect(found.offers[0]).toMatchObject({ siteId: id, articleUrl: url, host: 'available', variant: { links: [link], technical: { resolution: 2160 } } });
      expect(found.offers[0]!.sourceKey).toBe(found.offers[0]!.variant.key);
      if (load) expect(load).not.toHaveBeenCalled();
      if (thank) expect(thank).not.toHaveBeenCalled();
    } finally { load?.mockRestore(); thank?.mockRestore(); }
  });

  it('carries an explicit article publication date without mistaking a movie release date for it', async () => {
    const url = 'https://titanhd.space/catalogo/123';
    const explicit = `<meta property="article:published_time" content="2026-12-07T18:42:00+01:00">${article('titanhd')}`;
    const dated = await searchSite('titanhd', query, reader(result(url), { [url]: explicit }));
    expect(dated.offers[0]!.snapshot.articlePublishedOn).toBe('2026-12-07');

    const mediaDateOnly = await searchSite('titanhd', query, reader(result(url), { [url]: article('titanhd') }));
    expect(mediaDateOnly.offers[0]!.snapshot.articlePublishedOn).toBeUndefined();
  });

  it('keeps offers available when article publication metadata belong to a Movie or conflict', async () => {
    const url = 'https://titanhd.space/catalogo/123';
    const movieMicrodata = '<div itemscope itemtype="https://schema.org/Movie">'
      + '<time itemprop="datePublished" datetime="1988-01-08"></time></div>' + article('titanhd');
    const movie = await searchSite('titanhd', query, reader(result(url), { [url]: movieMicrodata }));
    expect(movie.offers).toHaveLength(1);
    expect(movie.offers[0]!.snapshot.articlePublishedOn).toBeUndefined();

    const conflicts = '<meta property="article:published_time" content="2026-12-07">'
      + '<meta property="article:published_time" content="2026-12-08">' + article('titanhd');
    const ambiguous = await searchSite('titanhd', query, reader(result(url), { [url]: conflicts }));
    expect(ambiguous.offers).toHaveLength(1);
    expect(ambiguous.offers[0]!.snapshot.articlePublishedOn).toBeUndefined();
  });

  it.each(sites)('uses the declared origin and site title search for %s', (id, origin) => {
    const url = new URL(buildSearchUrl(id, query, 2));
    expect(url.origin).toBe(origin);
    expect(url.searchParams.get(id === 'titanhd' ? 'q' : 'story')).toBe(query.title);
    if (id === 'titanhd') {
      expect(url.pathname).toBe('/catalogo'); expect(url.searchParams.get('page')).toBe('2');
    } else {
      expect(url.searchParams.get('do')).toBe('search');
      expect(url.searchParams.get('search_start')).toBe('2');
      expect(url.searchParams.get('full_search')).toBe('1');
      expect(url.searchParams.get('titleonly')).toBe('3');
    }
  });

  it('includes Filestore-only offers and retains a locked offer as provisional', async () => {
    const origin = 'https://clubnews.biz';
    const absent = origin + '/film/123-a-film.html', locked = origin + '/film/124-a-film.html';
    const found = await searchSite('clubnews', query, reader(result(absent) + result(locked), {
      [absent]: article('clubnews', undefined, '<a href="https://filestore.me/a/film.rar">file</a>'),
      [locked]: article('clubnews', undefined, '<div id="thx"><button onclick="tanksForNews(124)">Ringrazia</button></div>'),
    }));
    expect(found.offers).toHaveLength(2);
    expect(found.offers.find(offer=>offer.articleUrl===absent)).toMatchObject({host:'available',variant:{links:['https://filestore.me/a/film.rar']}});
    expect(found.offers.find(offer=>offer.articleUrl===locked)).toMatchObject({ articleUrl: locked, host: 'locked', variant: { locked: true, links: [] } });
  });

  it('does not fetch unrelated, cross-origin, game, navigation or mismatched-year results', async () => {
    const origin = 'https://clubnews.biz', correct = origin + '/film/123-a-film.html';
    const requested: string[] = [];
    const search = result(correct) + result(origin + '/film/124-other.html', 'Other Film (2026) WEB-DL')
      + result(origin + '/film/125-a-film.html', 'A Film (2025) WEB-DL')
      + result('https://clubnews.biz.evil.test/film/123-a-film.html')
      + result(origin + '/sezione-giochi/126-a-film.html')
      + `<nav><a href="${origin}/film/127-a-film.html">A Film (2026)</a></nav>`;
    const found = await searchSite('clubnews', query, reader(search, { [correct]: article('clubnews') }, requested));
    expect(found.offers).toHaveLength(1);
    expect(requested.slice(1)).toEqual([correct]);
  });

  it('filters TV at variant season scope and rejects known IMDb, year and kind conflicts', async () => {
    const url = 'https://titanhd.space/catalogo/123';
    const html = `<script type="application/ld+json">{"@type":"TVSeries","name":"A Film","datePublished":"2026"}</script><a href="https://imdb.com/title/tt123/">IMDb</a><div data-rel-panel>${[1, 2].map(season => `<div data-season-panel data-version-key="s${season}|4k"><div data-hl data-hl-package="A Film Stagione ${season}"><div data-hl-links="${link}"></div></div></div>`).join('')}</div>`;
    const read = reader(result(url, 'A Film'), { [url]: html });
    const found = await searchSite('titanhd', { ...query, mediaKind: 'tv', season: 2, imdbId: 'tt123' }, read);
    expect(found.offers.map(offer => offer.variant.season)).toEqual([2]);
    for (const change of [{ imdbId: 'tt999' }, { mediaKind: 'movie' as const }]) {
      expect((await searchSite('titanhd', { ...query, mediaKind: 'tv', season: 2, ...change }, read)).offers).toEqual([]);
    }
  });

  it('keeps a confirmed TV season with a differing series debut year provisional', async () => {
    const url = 'https://clubnews.biz/sezione-serie-tv/123-a-film.html';
    const found = await searchSite('clubnews', { ...query, mediaKind: 'tv', season: 2 }, reader(result(url, 'A Film - Stagione 2 (2024) WEB-DL'), { [url]: article('clubnews', 'A Film - Stagione 2 (2024) WEB-DL') }));
    expect(found.offers).toHaveLength(1);
    expect(found.offers[0]).toMatchObject({ identityUncertain: true, variant: { season: 2 } });
  });

  it('accepts a known source year when the optional year filter is empty', async () => {
    const url = 'https://titanhd.space/catalogo/123';
    const found = await searchSite('titanhd', { ...query, year: '' }, reader(result(url), { [url]: article('titanhd') }));
    expect(found.offers).toHaveLength(1);
    expect(found.offers[0]!.identityUncertain).toBeUndefined();
  });

  it('keeps missing metadata provisional while rejecting a title extension', async () => {
    const a = 'https://titanhd.space/catalogo/123', b = 'https://titanhd.space/catalogo/124';
    const missing = article('titanhd').replace('"datePublished":"2026"', '"datePublished":""');
    const found = await searchSite('titanhd', query, reader(result(a) + result(b, 'A Film Returns (2026)'), { [a]: missing }));
    expect(found.offers).toHaveLength(1);
    expect(found.message).toMatch(/provvisor|incomplet/i);
    expect(found.offers[0]!.snapshot.year).toBe('');
    expect(found.offers[0]!.identityUncertain).toBe(true);
  });

  it('distinguishes authentication, a known empty response and an unreadable search page', async () => {
    expect((await searchSite('clubnews', query, reader('<main><h1>Accedi per continuare</h1><form action="/login"><input type="password"></form></main>', {}))).status).toBe('authentication-required');
    expect((await searchSite('clubnews', query, reader('<main>Nessun risultato trovato</main>', {}))).status).toBe('empty');
    expect((await searchSite('clubnews', query, reader('<title>Site search</title><main>Nessun risultato trovato</main><aside><form action="/login"><input type="password"></form></aside>', {}))).status).toBe('empty');
    expect((await searchSite('clubnews', query, reader('<main>Just a moment…</main>', {}))).status).toBe('error');
    const url = 'https://clubnews.biz/film/123-a-film.html';
    expect((await searchSite('clubnews', query, reader(result(url), { [url]: '<h1>Login</h1><form><input name="login_name"><input type="password"></form>' }))).status).toBe('authentication-required');
  });

  it('bounds pagination, deduplicates articles and reports truncation', async () => {
    const url = 'https://clubnews.biz/film/123-a-film.html', calls: string[] = [];
    const found = await searchSite('clubnews', query, reader(result(url) + '<a onclick="list_submit(99)">99</a>', { [url]: article('clubnews') }, calls));
    expect(calls.filter(value => new URL(value).searchParams.get('do') === 'search')).toHaveLength(bounds.maxSearchPages);
    expect(calls.filter(value => value === url)).toHaveLength(1);
    expect(found.offers).toHaveLength(1); expect(found.truncated).toBe(true);
  });

  it('caps matching article reads without counting unrelated results', async () => {
    const docs: Record<string, string> = {}, calls: string[] = [];
    let search = '';
    for (let i = 1; i <= bounds.maxArticlesPerSite + 5; i++) {
      const url = 'https://titanhd.space/catalogo/' + i;
      search += result(url); docs[url] = article('titanhd');
    }
    const found = await searchSite('titanhd', query, reader(search, docs, calls));
    expect(found.offers).toHaveLength(bounds.maxArticlesPerSite);
    expect(calls).toHaveLength(bounds.maxArticlesPerSite + 1);
    expect(found.truncated).toBe(true);
  });

  it.each([
    ['ddlitalia', 'https://www.ddlitalia.biz/123-a-film.html', '<div id="dle-content"><h3 class="maintitle"><a href="URL">A Film (2026) WEB-DL</a></h3></div>'],
    ['mondowarezz', 'https://mondowarezz.cz/films/123-a-film.html', '<div id="dle-content"><div class="th-item"><a class="th-in js-tip" href="URL"><div class="th-meta">Film</div><h2 class="th-title nowrap">A Film (2026) WEB-DL</h2><div>Synopsis</div></a></div></div>'],
    ['ctrlhits', 'https://ctrlhits.online/films-hd/123-a-film.html', '<div id="maincontent"><h2 class="postheader blue"><a href="URL">A Film (2026) WEB-DL</a></h2></div>'],
    ['hditaliabits', 'https://hditaliabits.online/film/123-a-film.html', '<div id="dle-content"><a class="sres-wrap clearfix" href="URL"><div class="sres-img"><img alt="A Film (2026) WEB-DL"></div><div class="sres-text"><h2>A Film (2026) WEB-DL</h2>Unrelated synopsis and publication date</div></a></div>'],
  ])('reads %s dedicated search markup using only its title label', async (id, url, html) => {
    const found = await searchSite(id!, query, reader(html!.replace('URL', url!), { [url!]: article(id!) }));
    expect(found.offers).toHaveLength(1);
    expect(found.offers[0]!.articleUrl).toBe(url);
  });

  it('searches supported anime video paths and normalizes known aliases', async () => {
    const url = 'https://clubnews.biz/anime/123-a-film.html';
    const found = await searchSite('clubnews', query, reader(result(url.replace('://clubnews.biz', '://www.clubnews.biz')), { [url]: article('clubnews') }));
    expect(found.offers).toHaveLength(1);
    expect(found.offers[0]!.articleUrl).toBe(url);
  });

  it('rejects a reader redirect outside the provider origin', async () => {
    let calls = 0;
    const found = await searchSite('clubnews', query, async () => { calls++; return { url: 'https://evil.test/', document: parse(result('https://clubnews.biz/film/123-a-film.html')) }; });
    expect(found.status).toBe('error'); expect(calls).toBe(1);
  });

  it('namespaces offer IDs by site and article while preserving adapter keys', async () => {
    const url = 'https://titanhd.space/catalogo/123', other = 'https://titanhd.space/catalogo/124';
    const found = await searchSite('titanhd', query, reader(result(url) + result(other), { [url]: article('titanhd'), [other]: article('titanhd') }));
    expect(new Set(found.offers.map(offer => offer.id)).size).toBe(2);
    expect(found.offers.map(offer => offer.sourceKey)).toEqual(['4k:0', '4k:0']);
  });
});

it('reads Foresta subtitle candidates and confirms their original title before offering versions',async()=>{
 const tv={...query,title:'Melania Rea',year:'2026',mediaKind:'tv' as const,imdbId:'tt45114341'};
 const wanted='https://laforestaincantata.me/index.php?newsid=503764';
 const unrelated='https://laforestaincantata.me/index.php?newsid=999';
 const label='Melania Rea – Oltre il caso - Stagione 1 (2026) WEB-DL 1080p HEVC';
 const calls:string[]=[];
 const found=await searchSite('laforestaincantata',tv,async url=>{
  calls.push(url);
  const html=url===wanted?article('laforestaincantata',label).replace('<div id="full-story">','<div id="full-story"><p>Titolo originale: Melania Rea</p>')
   :url===unrelated?article('laforestaincantata','Melania Rea – Un altro programma - Stagione 1 (2026) WEB-DL 1080p')
   :result(wanted,label)+result(unrelated,'Melania Rea – Un altro programma - Stagione 1 (2026) WEB-DL 1080p');
  return {url,document:parse(html)};
 });
 expect(calls).toContain(wanted);expect(found.status).toBe('complete');
 expect(found.offers).toHaveLength(1);expect(found.offers[0]!.articleUrl).toBe(wanted);
});

it('retains the live HDItaliaBits bilingual multi-season article and the evidence required by automatic reads',async()=>{
 const series={...query,title:"L'Istituto",year:'2025',mediaKind:'tv' as const,imdbId:'tt10946316'};
 const url='https://hditaliabits.online/593010-listituto.html';
 const search='<div id="dle-content"><a class="sres-wrap" href="'+url+'"><div class="sres-date">24-11-2026</div><h2>L&#39;Istituto - The Institute - Stagione 1-2 (2025-2026)</h2><p>Trama</p></a></div>';
 const page='<article class="short-item"><header class="short-head"><h1>L&#39;Istituto - The Institute - Stagione 2 (2025).mkv WEB-DL 1080p</h1></header><div class="full-text"><p>Titolo Originale: The Institute</p>'+report+'<a href="'+link+'">Link</a></div></article>';
 const found=await searchSite('hditaliabits',series,reader(search,{[url]:page}));
 expect(found.status).toBe('complete');expect(found.offers).toHaveLength(1);expect(found.offers[0]!.snapshot.titleAliases).toContain('l istituto');
 const {exactArticleIdentity}=await import('../src/search/comparison/targets');
 expect(exactArticleIdentity(series,found.offers[0]!.snapshot,found.offers[0]!.variant)).toBe(true);
});
