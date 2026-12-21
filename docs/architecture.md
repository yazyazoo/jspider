English | [Italiano](architecture.it.md)

# Architecture

JSpider is a single Manifest V3 extension. All executable JavaScript is bundled
locally; no remote script is loaded at runtime.

```text
Supported page
  → content script and site scraper
  → JSpider sidebar
  → background service worker
      → TMDB
      → MDBList (read-only ratings and awards)
      → Emby (read-only)
      → TaskFlow API
          → configured JDownloader integration
```

## Page and scraper layer

`src/sites/catalog.json` is the declarative source for site IDs, exact origins,
page match patterns, and available capabilities. Each of the [nine supported sites](supported-sites.md) lives in
its own folder and exports a `SiteModule`:

```text
src/sites/
  catalog.json
  contracts.ts
  registry.ts
  titanhd/
    module.ts
    article.ts
  laforestaincantata/
    module.ts
    urls.ts
    article.ts
    lficrypt.ts
  ddlitalia/
    module.ts
    article.ts
  oltreilparadiso/
    module.ts
    urls.ts
    read.ts
    discovery.ts
    article.ts
  dle/
    article.ts
    read.ts
    network.ts
  clubnews/
    module.ts
    profile.json
  ctrlhits/
    module.ts
    profile.json
  mondowarezz/
    module.ts
    profile.json
  lostplanet/
    module.ts
    profile.json
  hditaliabits/
    module.ts
    read.ts
    profile.json
```

The content script knows only the common registry and `ArticleAdapter`
contract. An adapter reads the current title, IMDb reference, technical
metadata, release versions, archive links, and thank/unlock capabilities. The
registry rejects zero or ambiguous matches instead of selecting an adapter by
order. Exact origin checks remain inside each adapter as a second boundary.

The registry also exposes Global Search providers. `src/search/` separates configured search parsing, authenticated browser transport, session orchestration, ranking/selection and collection handoff. Providers reuse `ArticleAdapter.readPage` without recursively running related-article discovery. Origins still come from the catalog; internal search parameters live in `providers.config.json`. Search is read-only; thanks is a distinct action for selected articles only. The content script also owns the portable Chromium overlay. [Usage and boundaries](global-search.md).

The Global Search collection is saved in session storage and loaded by full-page JSpider in the same search tab. It preserves Filestore and Terabytez URLs and defers host, Follow and workflow choices to the collection. Import does not reopen the source-page overlay or run Submission/Create/Start; the operator finishes the normal phases in the collection page. Presentation is reordered from the current ranking on every update without introducing a second selection state.

DDLItalia has its own article adapter, using linked article titles/image labels to discover alternative versions without querying the global index. It verifies title, year, kind, season and any available IMDb IDs before merging, limits related reads to 20 with three concurrent requests, and confirms thanks by reading the article again. MediaInfo/AVInaptic text parsing is shared with Foresta in `src/domain/text-report.ts`; site-specific selectors and thanks endpoints stay in each adapter. Recognized containers are handled by separate `src/collectors/` modules: Keeplinks and Filecrypt keep CAPTCHA and verification on the original page, while the shared controller returns links to either the sidebar or Global Search. Containers are never passed off as archive URLs.

Oltre il Paradiso separates allowed URLs, article parsing and current-title version discovery. Related-version discovery remains available in the article adapter; its global provider reuses article parsing through a separate transport. [Details and domain changes](sites-oltreilparadiso.md).

Foresta uses only the current `laforestaincantata.me` domain. Origins come from the site catalog; article recognition and toolbar routing share `laforestaincantata/urls.ts`. Reads, LFiCrypt resolution and thanks use the open article’s origin.

## Sidebar layer

`src/sidebar/` renders the three phases:

1. TMDB search and explicit validation, followed by informational Emby lookup;
2. version recommendation, manual selection, hosts, thanks, and RAR password;
3. exclusive Quick Workflow or embedded TaskFlow Create flow.

The sidebar never connects directly to JD and does not store the Emby token.
Sensitive API calls are sent to the extension background service worker.
Candidate cards in both the sidebar and Global Search always expose provider links, then add available MDBList ratings,
awards, and the keyless JustWatch rating asynchronously without blocking validation. OMDb is awards fallback only; both surfaces reuse the same loader.

## Background and domain layers

`src/background/` owns settings and HTTP clients. TaskFlow uses the same
administrative Bearer token as its WebUI. TMDB supports a read token or v3 key.
Emby sends its token only as `X-Emby-Token` and performs GET requests. MDBList
is queried by TMDB ID and media kind. JustWatch uses a keyless GraphQL lookup,
prefers an IMDb match, and falls back to exact title, year, and media kind.
Missing data or failed enrichment removes only the value; the provider search
link remains available.
For an exact TV-series match, the Emby client retrieves the season catalog,
loads episode 1 for the latest normal season, and exposes lazy read-only season
lookups to the sidebar. The sidebar caches only seasons opened for the current
validated title and rejects stale asynchronous results.

`src/domain/` contains pure validation, release recommendation, ordered
submission analysis, workflow payload construction, and Emby presence
resolution. TaskFlow package identifiers remain opaque strings.

OMDb is queried by IMDb ID only when MDBList did not return awards. It does not
supply ratings to JSpider, never overwrites MDBList, and every failure is non-blocking.

## TaskFlow and JD boundary

The only supported path is:

```text
JSpider → public TaskFlow API → TaskFlow JDownloader integration → JD
```

JSpider deliberately contains no MyJDownloader SDK, MyJD authentication or
session, direct JD API calls, Click'n'Load interception, JD-comment creation or
parsing, or compatibility fallback. Ordinary Click'n'Load belongs to the
official MyJDownloader extension.

## Distribution

Source, tests, documentation, and build scripts live in this repository.
`dist/` is generated and tracked so a clone is immediately loadable. Local
configuration remains ignored. GitHub Release ZIP files contain only the
runtime extension and placeholder configuration example.

The source `manifest.json` contains general extension and API settings. During
the build, `scripts/site-manifest.mjs` validates the catalog and generates site
host permissions, content-script matches, and web-accessible-resource matches
for `dist/manifest.json`. Invalid, duplicate, or cross-origin patterns stop the
build.

The ClubNews, CtrlHits, MondoWarezz and LostPlanet profiles share src/sites/dle for parsing, same-title discovery and selected-article thanks. Their selectors/category paths remain in separate JSON profiles. Pure title/year/season identity is shared in src/domain/release-identity.ts with Oltre il Paradiso. [Behavior and validation](sites-dle.md).

Toolbar opening also uses resolveArticleModule: the registry, content script and browser action share the same site recognition.

HDItaliaBits supplies a dedicated quality-panel reader to the shared DLE adapter. Each panel is parsed in an isolated inert DOM copy, preserving its own report and links. Thanks requests are grouped by article and confirmed for every selected quality. [HDItaliaBits](sites-hditaliabits.md).
