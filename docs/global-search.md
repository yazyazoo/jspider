# Global search

## Content validation and search: two phases

**1 · Find and validate the title.** Enter title, year and type, or a full IMDb/TMDB ID or link. **Cerca su IMDb** uses the available IMDb ID; **Cerca su TMDB** looks up title or ID metadata. Enter runs metadata lookup only. Candidates show poster, plot, ratings and awards: MDBList supplies ratings and awards when configured, JustWatch fills its own rating, and OMDb supplies awards only when MDBList does not. These enrichments are asynchronous and optional. Choose **Valida questo titolo**, or explicitly confirm title and year without a TMDB ID; the following Emby check is informational and never blocks search.

**2 · Search Sites, Prowlarr and aMule.** Controls unlock only after validation. The confirmed title and year prefill three independent editable query fields. Profile, bitrate limit, season and the ITA toggles belong to this phase; each engine runs only from its own button. Engines retain the confirmed identity for matching without repeating metadata lookup. Editing phase-one title, year, type or ID invalidates confirmation; editing an engine query does not.

An ordinary empty or prefilled page never auto-starts engines. **Confronta con altri siti** is an explicit sidebar command: it requires a confirmed title and hands its reference to the comparison page.

## Seer requests

The vertical **Seer** handle is available only in Global Search. On first use it reads the configuration and, when needed, shows **Autorizza Seer**; no Jellyseerr request runs before the drawer is opened. The initial filter is **Stato richiesta: Da approvare**, and **Carica altre** appends 20 requests at a time.

The title and poster open the item in the configured Jellyseerr instance. **Approva richiesta** appears only for approvable requests and always requires an explicit click. **Carica nella ricerca** replaces the current page with a clean Global Search, puts the TMDB ID in the visible field, resolves it and automatically validates the single matching result. It does not start Sites, Prowlarr or aMule; choose the desired engine manually. Loading another request discards the previous results and selections.

The handle stays in the upper corner: while closed it sits on the page’s right edge; while open it attaches to the drawer’s left edge. Clicking opens or closes without losing the loaded requests, filter or pagination. Drag it horizontally to resize the drawer; the chosen width is remembered.


## Sites and Prowlarr

After validation, Sites, Prowlarr and aMule receive separate editable text fields. Changing one does not change the others or the validated identity. **Cerca nei siti** uses only the Sites field and updates the **Siti** section; **Cerca testo** uses only the Prowlarr field. Starting a search opens its own section. Sections may stay open, and collapsing preserves their state. Collection-import controls belong only to Sites.

Configure the Prowlarr URL and API key in settings. On first use, choose **Autorizza e cerca** to grant Chromium access to the configured server. HTTPS servers and HTTP on localhost/127.0.0.1 are supported; use HTTPS for remote servers. The extension page calls Prowlarr APIs directly, without an iframe or the optional Local Bridge. Opening the page or searching the sites does not query Prowlarr.

IMDb/TMDB IDs and full links are resolved using TMDB first. **Cerca testo** sends the editable Prowlarr field. **Cerca per ID** sends either `{ImdbId:…}` or `{TmdbId:…}` from the validated identity, using Prowlarr’s `movie` or `tvsearch` mode. There is no automatic fallback from an ID search to text. **Stagione** starts empty; when set, it is added to text and ID TV searches. The **ITA** toggle appends `ita` to text searches; for ID searches it filters the returned release names instead of altering the ID token. The section header displays the exact query sent.

The Prowlarr table shows complete names, indexers, sizes, seeders and publication dates when available. Linked titles open tracker pages in new tabs. **Filtra risultati…** filters already received titles instantly and case-insensitively, e.g. S01 or HEVC. The counter shows visible/total results. **Svuota filtro** restores all rows. Filtering makes no API requests, is not saved and resets on the next search. The table scrolls internally with a sticky header. Network/authentication failures are distinct from empty results. **Interrompi ricerca Prowlarr** cancels only that branch.

Click **Nome**, **Indexer**, **Dimensione**, **Seeders** or **Pubblicato** to sort ascending; click the same header again to reverse the order. The arrow shows the direction. Sizes and seeders sort numerically, dates chronologically, and missing values stay at the bottom. Filtering retains the sort without new requests. A new search resets to Prowlarr’s response order.

Each compact row offers two inline icons with tooltips and accessible names: **Invia al client** sends the result to the client selected by Prowlarr configuration; **Scarica .torrent** starts saving the file on the PC without sending it to the client. Actions run only on a click and show row-local progress/errors retained through filtering and sorting. The client button is disabled while sending and after success to avoid duplicate submissions in the open page. Repeat the search if Prowlarr reports an expired result; check the client before retrying an uncertain network outcome. The local action is disabled when no downloadable file is provided; magnet-only results are not converted into .torrent files. If the indexer proxy redirects instead of returning a file, use the tracker page or Invia al client. Local downloads follow browser settings.

Torrents are not sent to TaskFlow/JD and do not enter the sites’ MediaInfo recommendation ranking.

Choose **Ricerca globale** in JSpider's toolbar to start from the current title. To open an empty search from any browser page, **right-click JSpider's extension icon → Ricerca globale**. A dedicated tab opens: the toolbar entry prefills the current title, year and media type, while the context-menu entry opens a blank form. Edit these fields as needed; specify the season for TV series.

Search uses each site's internal title search and reads matching articles with the existing MediaInfo adapters. HDItaliaBits title search does not require an exact phrase, which can hide composite titles; local identity checks still filter the results. Site cards progress independently through queue, search, analysis and completion. Completed empty sites are hidden; failures and login requirements remain visible. Log into a site in the same browser profile and retry when needed.

On CtrlHits, MondoWarezz and LostPlanet, title search uses terms without requiring an exact whole-phrase match, which can return no results for existing articles. Local title, year, media-type and available IMDb checks still apply.

Localized Oltre il Paradiso notices such as “la ricerca nel sito non ha prodotto risultati” are classified as empty searches rather than read errors.

Oltre il Paradiso native searches are restricted to titles and video categories, including subcategories: ebooks and other excluded content no longer consume the result limit before comparison. The same filter is used for sidebar related-edition discovery.

DDLItalia can show its empty-result notice outside the search form. JSpider reads that dedicated notice separately from access errors, temporary restrictions and network failures.

The search includes all [nine supported sites](supported-sites.md), with the exact configured domains listed in the catalog.

### Search by ID or link

The **ID IMDb / TMDB** field beside the search buttons accepts an IMDb ID such as `tt0078748`, a TMDB number such as `348`, or a full title URL, for example `https://www.themoviedb.org/movie/348-alien` or `https://www.imdb.com/title/tt0078748/`.

With an ID entered, you do not need to supply a title or year: JSpider retrieves them from TMDB and updates **Tipo** too. For a bare TMDB number, select Film or Serie TV first, because their ID namespaces differ; a full TMDB link already identifies the type. The ID takes precedence over text fields. Clear it to search by title again. An invalid or missing ID shows an error instead of falling back to an old title. A configured TMDB key or token is required.

In Global Search, ID resolution happens before site searches: JSpider searches for the resolved title and retains IMDb matching when available. Choose and import releases as usual; manual TMDB confirmation remains in phase 1 of the collection.

When a search result has a separated subtitle (e.g. Melania Rea – Oltre il caso), the discovery filter can read its article for a base-title search. Final verification still requires matching original-title/alias or IMDb identity while respecting year, type and season. A subtitle prefix alone does not admit a different title.


### Cards / Table format

**Formato** switches independent renderers: Cards keeps existing grouping; Table adds 9 compact columns (selection, release/site, video, video bitrate, total, file/duration, audio, links/actions and the rightmost article date). Both share one selection: changing format, sorting or filters never changes flags. Yellow borders follow selection; badges/stars separately identify automatic proposals.

Combine **4K, 1080, 720, SD** visibility filters; 4K and 1080 are on initially. Unknown resolutions or values outside those groups remain visible so unread articles are not hidden. The selection count reports hidden selections; import retains them too. Filters affect presentation only, not the recommendation profile.

Cards and Table show the article publication date when the site exposes reliable metadata; otherwise they show **Non disponibile**. The date is informational and does not filter results yet. The rightmost **Data articolo** table column is sortable and missing values stay at the bottom.

In Table click headers to sort ascending/descending; **Ordina per** also exposes grouped fields individually (codec, HDR, bit depth, duration, video size and audio). Audio sorting uses the first track while all available tracks remain visible in the cell. **Dettagli** expands technical data and reasons inline. Missing values stay last in either direction.

Audio is parsed from English/Italian MediaInfo, AVInaptic and BDInfo summaries: language, format, channels and bitrate for each available track. Missing data is not invented. Available direct Filestore or Terabytez links take precedence over alternative containers, avoiding unnecessary Filecrypt unlocking.

## Views and columns
Choose **Per sito** for site cards, or **Per qualità** for global recommendations, site recommendations and alternatives in that order; search statuses and sites without results follow at the bottom. Whenever a site completes, the page recalculates presentation order: sites and releases containing the best current choices move to the top without changing manually edited flags. **4K e 1080p affiancati** uses two fixed columns: 4K on the left and 1080p on the right, with global recommendations, site recommendations and alternatives in that order. Other resolutions follow below, then unread articles and site statuses. Narrow screens stack the columns. The column selector is disabled for this view; returning to another view restores the previous count. Each offer appears once and checkbox choices remain the same across views.

Choose 1, 2, 3 or 4 columns. The page uses the available width and adapts to fewer columns on narrow windows to keep filenames readable. View and column preferences are remembered locally. Groups with fewer offers expand to fill the available width.

## Candidates
- Dark green with a yellow border: global recommendation, initially checked.
- Light green: recommendation within that site.
- Gray: alternative.
- **Identità da verificare**: incomplete identity; manual selection only.
- **Host da verificare**: protected links whose host must be checked after unlocking.

Each offer labels the known delivery method: **Link diretti**, **Keeplinks**, **Filecrypt**, or **LFiCrypt**, including mixed methods. Hidden URLs are explicitly marked as unverified.

A missing source IMDb ID does not make an exact title, year and media-type match uncertain. A conflicting source IMDb ID is always rejected.

The search year is optional: automatic recommendations work without it when source articles identify one known release year. If matching titles have conflicting years or IMDb IDs, specify a year or IMDb before automatic selection. Numbered titles such as Alien and Alien³ remain distinct.

Ranking uses only video-track bitrate within the same resolution/season, with HEVC ×2 relative to AVC. Total bitrate is only a ceiling. There are no source/REMUX/encode categories or priorities. Manual checkbox choices remain stable as late results arrive. The reset button restores automatic recommendations.

Global Search accepts the already supported archive hosts, **Filestore** and **Terabytez**. Protected containers remain provisional. Choose one or both final hosts after **Importa nella raccolta**.

## Articles hiding technical data
The initial search never thanks automatically. A card hiding releases or MediaInfo shows **Ringrazia e carica le versioni**, instead of a selectable placeholder. It is excluded from comparison until unlocked and appears under **Articoli da leggere** in the quality view.

This explicit action uses the current site account (the hint explains any credits), reloads the same article and replaces the placeholder with real releases. After each successful thanks, all available releases are compared again and recommendation colors update. Checkboxes follow new recommendations until you make a manual choice; manual flags then remain unchanged and new releases do not replace them. Use **Usa proposte globali** to apply current recommendations again. If a selected release disappears, it is removed without choosing a substitute automatically. A failed thanks keeps the previous selection. Errors appear in the originating card and allow retry. For readable MediaInfo with hidden links, use **Ringrazia e rileggi articolo**. Only the clicked source version is requested; sites unlocking a whole article can reveal several releases.

No links are sent to JD or TaskFlow. Filecrypt and Keeplinks can also be unlocked directly in Global Search: JSpider opens a visible tab, the operator completes verification on the original page, and the tab closes after capture. Links return to the offer that launched the flow and survive collection import. These offers remain excluded from **Follow season**, because their cookies may expire before later runs. Unsupported hosts remain excluded.

## Import and workflow
Choose **Importa nella raccolta**. Any pending searches are cancelled. The same tab opens JSpider with the selected releases and their source article links. Validate the TMDB title, then confirm/thank the selected releases. Only selected articles are thanked. Existing manual CAPTCHA controls remain available. Unlock articles hiding their releases in global search before importing the actual releases.

After import, choose **Filestore**, **Terabytez**, or both. JSpider blocks submission when a release has none of the chosen hosts; when both are selected, each release needs at least one of them. Different RAR passwords require an explicit operator decision: the current workflow API accepts one password per workflow.

Quick Workflow remains manual, using Submission → Create → Start. Existing phase JSON logs are preserved; `sources` records each collection package's provenance. Identical mirror archive sets are deduplicated; partially overlapping sets require choosing a source.

**Follow season** is also available for Global Search collections: each quality retains its own article, source release and resolved landing. Configure it in the collection after import, not on the search page.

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

## aMule: original interface

Global Search opens prefilled from the sidebar or empty from the JSpider icon’s context menu. After validation, aMule gets its own editable query field. **Cerca su aMule** uses that text plus the optional explicit season; the **ITA** toggle appends `ita`. It launches **All networks** without changing the Sites or Prowlarr queries. The sites’ bitrate ceiling does not apply to aMule.

The **aMule** collapsible embeds the original live WebUI at the configured server. Open it or use **Apri / ricarica WebUI aMule** to browse without entering a title. Previous searches remain in aMule’s native tabs; results, filters, sorting and downloads stay in that interface. Collapsing the section preserves the iframe.

On first use, **Autorizza aMule** requests access to the configured server and the optional scripting permission needed to connect JSpider’s button to the original form. The connector fills the query and all-network mode, submits once and leaves the new native tab selected. It changes no WebUI server files and does not use the local diagnostic bridge. Credentials come from settings and never appear in URLs.

On an uncertain start, inspect the aMule frame before retrying: JSpider never resubmits automatically. A future incompatible form produces an error instead of additional operations. Downloads require explicit action in the original UI and are not submitted to JD or TaskFlow.

## Seasons in site results

**Stagioni** checkboxes scope eligible versions for ranking and import in every view. Every discovered season starts enabled; **Tutte** enables all again. Disabled seasons are removed from selection even if selected manually, while other eligible manual choices are retained. New seasons revealed by thanks start enabled and existing exclusions remain. A new search resets the filter. Resolution checkboxes retain their display-only behavior. No new configuration fields are required.

## Comparing the sidebar selection

Use **Confronta con altri siti** in phase 2 to open Global Search with the actually checked versions, enabled seasons and current bitrate ceiling as its reference. The original selection stays checked as results arrive, and remains available if searching the original site fails. Global collections do not offer a nested comparison button.

This dedicated command authorizes the site thanks necessary to reveal hidden MediaInfo on matching articles. Before acting, JSpider rechecks title, media type and matching year or IMDb. Exact-identity containers with hidden seasons can be read; unrelated seasons are excluded from comparison. Uncertain identities require manual intervention. Thanks run sequentially and may consume site credits. Ordinary **Cerca nei siti** searches remain read-only.

Each season/resolution slot is compared with the reference. Both views show current, improved, equivalent, identical archives, unavailable comparison data and out-of-scope labels. Ranking uses video-track bitrate with an empirical HEVC ×2 factor against AVC; total bitrate only enforces the ceiling. Ties and identical mirror archives keep the current choice. Failed sites, truncated searches or unread technical data explicitly leave the comparison partial.

The summary refreshes after each reread. **Usa miglioramenti** changes only slots with improvements; **Ripristina attuali** restores the original checks. Manual card/table selection remains available. **Importa nella raccolta** imports the final selection in the same browser tab, where the normal manual workflow continues. Filestore and Terabytez references remain importable; the final host is selected in the collection.

**Ferma letture automatiche** prevents subsequent thanks; an already started request may finish. Closing the page also stops subsequent queued actions. Reloading the same temporary session does not repeat completed or uncertain attempts. Errors stay with the article and can be retried manually. Starting an ordinary search does not inherit automatic-thanks authorization. No JD/TaskFlow submission or workflow starts during comparison; CAPTCHA and workflow actions remain manual.

Reference versions must already have readable resolution and video bitrate: load a hidden source container before choosing the versions to compare.

Opening Global Search from the sidebar, through either the normal search or comparison button, carries the season checkboxes too. Excluded seasons stay excluded as results arrive or after thanks. An explicitly started new search resets the season filter.

Bilingual headings are recognized only when one component is independently confirmed by the article’s **original title** metadata. This evidence is retained during rereads. For TV, a season release year different from the series debut year no longer hides the result: without matching IMDb it remains provisional, excluded from automatic recommendations and automatic thanks. Conflicting IMDb IDs and wrong movie years are still rejected.

If the selected release has readable MediaInfo but no average video bitrate, **Confronta con altri siti** still opens the search. The reference stays selected and comparison is marked partial: choose manually for these releases, with no automatic upgrade suggestion. Peak and total bitrate never replace average video bitrate. Releases with hidden or absent MediaInfo must still be loaded before comparison.
