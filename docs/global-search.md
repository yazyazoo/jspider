# Global search (prototype)

## Sites and Prowlarr

Title, year, type, season and ID fields are shared. **Cerca nei siti** updates only the **Siti** collapsible section; **Cerca su Prowlarr** starts and updates only **Prowlarr**. Starting a search opens its own section. Both may stay open. Collapsing preserves results and selections without cancelling the search. Headers retain the searched title/year, progress and errors. Collection-import controls belong only to Sites.

Configure the Prowlarr URL and API key in settings. On first use, choose **Autorizza e cerca** to grant Chromium access to the configured server. HTTPS servers and HTTP on localhost/127.0.0.1 are supported; use HTTPS for remote servers. The extension page calls Prowlarr APIs directly, without an iframe or the optional Local Bridge. Opening the page or searching the sites does not query Prowlarr.

IMDb/TMDB IDs and full links are resolved using TMDB first. Prowlarr receives plain **title year**, without parentheses, for movies and series. **Stagione** starts empty even when opening from an article: leave it empty for all seasons, or enter **S01** or **1** to append S01. **Cerca ITA**, beside the normal Prowlarr button, appends **ita** for that search only: title year ita, or title year S01 ita. Shared title fields are unchanged and the next normal search does not retain ITA. The section header displays the exact query sent. Requests use the Movies or TV video category.

The Prowlarr table shows complete names, indexers, sizes, seeders and publication dates when available. Linked titles open tracker pages in new tabs. **Filtra risultati…** filters already received titles instantly and case-insensitively, e.g. S01 or HEVC. The counter shows visible/total results. **Svuota filtro** restores all rows. Filtering makes no API requests, is not saved and resets on the next search. The table scrolls internally with a sticky header. Network/authentication failures are distinct from empty results. **Interrompi ricerca Prowlarr** cancels only that branch.

Click **Nome**, **Indexer**, **Dimensione**, **Seeders** or **Pubblicato** to sort ascending; click the same header again to reverse the order. The arrow shows the direction. Sizes and seeders sort numerically, dates chronologically, and missing values stay at the bottom. Filtering retains the sort without new requests. A new search resets to Prowlarr’s response order.

Each compact row offers two inline icons with tooltips and accessible names: **Invia al client** sends the result to the client selected by Prowlarr configuration; **Scarica .torrent** starts saving the file on the PC without sending it to the client. Actions run only on a click and show row-local progress/errors retained through filtering and sorting. The client button is disabled while sending and after success to avoid duplicate submissions in the open page. Repeat the search if Prowlarr reports an expired result; check the client before retrying an uncertain network outcome. The local action is disabled when no downloadable file is provided; magnet-only results are not converted into .torrent files. If the indexer proxy redirects instead of returning a file, use the tracker page or Invia al client. Local downloads follow browser settings.

Torrents are not sent to TaskFlow/JD and do not enter the sites’ MediaInfo recommendation ranking.

Choose **Ricerca globale** in JSpider's toolbar to start from the current title. To open an empty search from any browser page, **right-click JSpider's extension icon → Ricerca globale**. A dedicated tab opens: the toolbar entry prefills the current title, year and media type, while the context-menu entry opens a blank form. Edit these fields as needed; specify the season for TV series.

Search uses each site's internal title search and reads matching articles with the existing MediaInfo adapters. HDItaliaBits title search does not require an exact phrase, which can hide composite titles; local identity checks still filter the results. Site cards progress independently through queue, search, analysis and completion. Completed empty sites are hidden; failures and login requirements remain visible. Log into a site in the same browser profile and retry when needed.

On CtrlHits, MondoWarezz and LostPlanet, title search uses terms without requiring an exact whole-phrase match, which can return no results for existing articles. Local title, year, media-type and available IMDb checks still apply.

Localized Oltre il Paradiso notices such as “la ricerca nel sito non ha prodotto risultati” are classified as empty searches rather than read errors.

DDLItalia can show its empty-result notice outside the search form. JSpider reads that dedicated notice separately from access errors, temporary restrictions and network failures.

The search includes all [nine supported sites](supported-sites.md), with the exact configured domains listed in the catalog.

### Search by ID or link

The **ID IMDb / TMDB** field beside the search buttons accepts an IMDb ID such as `tt0078748`, a TMDB number such as `348`, or a full title URL, for example `https://www.themoviedb.org/movie/348-alien` or `https://www.imdb.com/title/tt0078748/`.

With an ID entered, you do not need to supply a title or year: JSpider retrieves them from TMDB and updates **Tipo** too. For a bare TMDB number, select Film or Serie TV first, because their ID namespaces differ; a full TMDB link already identifies the type. The ID takes precedence over text fields. Clear it to search by title again. An invalid or missing ID shows an error instead of falling back to an old title. A configured TMDB key or token is required.

In Global Search, ID resolution happens before site searches: JSpider searches for the resolved title and retains IMDb matching when available. Choose and import releases as usual; manual TMDB confirmation remains in phase 1 of the collection.

When a search result has a separated subtitle (e.g. Melania Rea – Oltre il caso), the discovery filter can read its article for a base-title search. Final verification still requires matching original-title/alias or IMDb identity while respecting year, type and season. A subtitle prefix alone does not admit a different title.

## Views and columns
Choose **Per sito** for site cards, or **Per qualità** for global recommendations, site recommendations and alternatives in that order; search statuses and sites without results follow at the bottom. Each offer appears once and checkbox choices remain the same across views.

Choose 1, 2, 3 or 4 columns. The page uses the available width and adapts to fewer columns on narrow windows to keep filenames readable. View and column preferences are remembered locally. Groups with fewer offers expand to fill the available width.

## Candidates
- Dark green with a yellow border: global recommendation, initially checked.
- Light green: recommendation within that site.
- Gray: alternative.
- **Identità da verificare**: incomplete identity; manual selection only.
- **Terabytez da verificare**: protected links whose host must be checked after unlocking.

Each offer labels the known delivery method: **Link diretti**, **Keeplinks**, **Filecrypt**, or **LFiCrypt**, including mixed methods. Hidden URLs are explicitly marked as unverified.

A missing source IMDb ID does not make an exact title, year and media-type match uncertain. A conflicting source IMDb ID is always rejected.

The search year is optional: automatic recommendations work without it when source articles identify one known release year. If matching titles have conflicting years or IMDb IDs, specify a year or IMDb before automatic selection. Numbered titles such as Alien and Alien³ remain distinct.

Ranking reuses the sidebar rules, including video bitrate, the empirical HEVC/AVC factor and the total bitrate limit. Manual checkbox choices remain stable as late results arrive. The reset button restores automatic recommendations.

Only **Terabytez** is supported by this prototype. Confirmed Filestore-only offers are excluded. Protected containers remain provisional.

## Articles hiding technical data
The initial search never thanks automatically. A card hiding releases or MediaInfo shows **Ringrazia e carica le versioni**, instead of a selectable placeholder. It is excluded from comparison until unlocked and appears under **Articoli da leggere** in the quality view.

This explicit action uses the current site account (the hint explains any credits), reloads the same article and replaces the placeholder with real releases. After each successful thanks, all available releases are compared again and checkboxes follow the new recommendations, replacing any previous manual selection. A failed thanks keeps the previous selection. Errors appear in the originating card and allow retry. For readable MediaInfo with hidden links, use **Ringrazia e rileggi articolo**. Only the clicked source version is requested; sites unlocking a whole article can reveal several releases.

No links are sent to JD or TaskFlow. Interactive Filecrypt/Keeplinks CAPTCHA controls remain in the collection. The Terabytez filter still applies after unlocking; releases containing only other hosts are excluded.

## Import and workflow
Choose **Importa nella raccolta**. Any pending searches are cancelled. The same tab opens JSpider with the selected releases and their source article links. Validate the TMDB title, then confirm/thank the selected releases. Only selected articles are thanked. Existing manual CAPTCHA controls remain available. Unlock articles hiding their releases in global search before importing the actual releases.

If an unlocked offer lacks Terabytez, it cannot be submitted. Different RAR passwords require an explicit operator decision: the current workflow API accepts one password per workflow.

Quick Workflow remains manual, using Submission → Create → Start. Existing phase JSON logs are preserved; `sources` records each collection package's provenance. Identical mirror archive sets are deduplicated; partially overlapping sets require choosing a source.

**Follow season** remains restricted to the normal single-page flow.

### Finish the workflow in the same tab

1. Global Search is replaced by the full-page JSpider view in the same browser tab. That tab remains open; the previous site sidebar is not reopened.
2. **Phase 1:** confirm the proposed TMDB title or explicitly choose title/year metadata. Emby presence remains informational.
3. **Phase 2:** check the imported releases and confirm/thank them. Unlock any remaining protected containers through their controls; each version retains its source article. Check the RAR password, especially when sources use different passwords.
4. **Phase 3:** check preset, Autodownload and Cleanup, then use **Quick Workflow**; alternatively choose **TaskFlow** and complete Create/Start in the embedded WebUI.
5. Check the result and **Log JSON** on the current page. Use TaskFlow’s WebUI for subsequent task status.

Import prepares a local collection: it does not submit links to JD/TaskFlow or create/start workflows. Only explicit phase-3 commands perform those actions. [Full operator manual](operator-manual.md).

## Optional local diagnostics
To let the Local Bridge read this page, set `diagnosticBridgeExtensionId` in JSpider's `config.local.json` to the companion ID, and `jspiderExtensionId` in the bridge config to JSpider's ID. Both example values are disabled. The channel only reads the already open global page, returning visible HTML and site status summaries; it exposes no settings, API tokens or action commands. Normal JSpider operation does not depend on the bridge.

## Boundaries
Search never submits to JD or TaskFlow. No production dependency on the Local Bridge. Responsive authenticated site tabs are borrowed without navigation. A stale or unresponsive content context uses a fresh temporary tab; readiness depends on the document response, not on ads finishing their loads. Otherwise at most one inactive temporary tab per active site is created and removed afterwards. Bounds live in `src/search/config.json`, and truncated searches are marked. Results are temporary, scoped to the browser session. Interrupted searches are reported as interrupted, never as missing content.
