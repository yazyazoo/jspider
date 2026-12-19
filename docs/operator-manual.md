English | [Italiano](operator-manual.it.md)

# JSpider operator manual

This manual follows the operator through both the single-article sidebar and the full-page collection imported from Global Search, up to submitting packages and creating a workflow. Interface labels are shown as they appear in JSpider.

## What JSpider can change

Most of the sidebar is read-only preparation. External effects occur only when
the operator explicitly performs one of these actions:

| Action | External effect |
| --- | --- |
| `Ringrazia e carica le versioni` / `Ringrazia e rileggi articolo` | Thanks the card’s article and reloads releases/MediaInfo; no package submission to JD/TaskFlow |
| `Importa nella raccolta` | No external submission: prepares the local collection and opens full-page JSpider in the same tab |
| `Approva richiesta` in the Seer drawer | Approves only the selected Jellyseerr request |
| `Carica nella ricerca` in the Seer drawer | Prefills and validates TMDB in Global Search; starts no engine |
| `Ringrazia le versioni selezionate` | Sends thanks to the source site and rereads unlocked links |
| `Quick Workflow` | Submits packages to TaskFlow/JD and may create and start a workflow |
| `Carica package su JD` | Submits packages to TaskFlow/JD, without creating a workflow yet |
| Create/Start inside the TaskFlow WebUI | Creates or starts the workflow through TaskFlow |

TMDB searches and the Emby presence check are read-only. JSpider never calls JD
directly and provides no package deletion or rollback command.

[Complete catalog: nine supported sites and domains](supported-sites.md).
The [shared DLE guide](sites-dle.md) covers ClubNews, CtrlHits, MondoWarezz and LostPlanet only.
Use [Global Search](global-search.md) to compare candidates across all nine sites.

## Before opening the sidebar

1. Open a supported single-title page on TitanHD, La Foresta Incantata, DDLItalia, Oltre il Paradiso, ClubNews, CtrlHits, MondoWarezz, LostPlanet or HDItaliaBits.
2. Confirm that TaskFlow and TMDB are configured. MDBList is optional and adds
   ratings and awards. Emby is optional and requires
   `embyBaseUrl` and `embyToken` in `config.local.json`.
3. Click the JSpider extension icon. The in-page sidebar opens; the same icon
   toggles it closed.

The title bar provides:

- **Larghezza**: chooses one of five overlay widths when the portable overlay
  is in use.
- **Log JSON**: opens the local record of the latest Quick Workflow run.
- **Impostazioni**: opens settings across the entire JSpider panel at the selected width, with TaskFlow, Seerr, Prowlarr, TMDB, OMDb, MDBList, Emby and log sections. Top shortcuts jump to each application; Save stays visible at the bottom. Torna a JSpider or Escape returns to the preserved home.
  Link `config.local.json` once so **Save settings** can update the file.
  Chromium receives only a copy of the saved values.
- **Aggiorna pagina**: rereads the current title page and its versions.

The footer button **Apri WebUI TaskFlow** replaces the JSpider Home with the
complete administrative WebUI. Its label becomes **Torna a JSpider** while the
WebUI is open.

Green rounded borders indicate phases whose current required inputs are valid.
The small circled `i` controls open contextual explanations. The sticky message
at the bottom reports operation progress and errors.

## From Global Search to a workflow in the web page

The page separates **1 · Content validation** from **2 · Search**. Confirming a title unlocks the three independent engines **Siti**, **Prowlarr** and **aMule**. Prowlarr starts only from its own button and has a temporary title filter (e.g. S01). Collapsing retains results. Collection import applies only to Sites. Each Prowlarr result has two inline icons with tooltips: **Invia al client** (configured in Prowlarr) and **Scarica .torrent** for the PC when available, with row-local status and errors. [Prowlarr search details](global-search.md#sites-and-prowlarr).

1. Open **Ricerca globale** from JSpider’s toolbar to use the current title, or **right-click the extension icon → Ricerca globale** for a blank search.
   Alternatively open the **Seer** handle. Its initial filter is **Stato richiesta: Da approvare**. You can change status, open the Jellyseerr item, manually approve a request, or choose **Carica nella ricerca**. That action inserts and resolves the TMDB ID, validates the single result and replaces any previous search, but starts no engine.
2. In phase 1, enter title/year/type or an ID/link, use **Cerca su IMDb** or **Cerca su TMDB**, then choose **Valida questo titolo** on the correct candidate. Candidates add MDBList ratings/awards, the JustWatch rating and OMDb awards only as fallback; the following Emby check is informational. Enter searches metadata only. Phase 2 unlocks after confirmation: set season, profile and bitrate limit and start the desired engine with its button. Opening a page never auto-starts a search. Site results and statuses arrive progressively; after each site completes, the best current proposals move to the top without changing manual selections.
3. Unlock articles hiding data through their card button. Every successful thanks reruns comparison and updates checkboxes to the new recommendations. Make the final version selection afterwards.
4. Choose **Importa nella raccolta**. The same browser tab changes from Global Search to the full-page JSpider view with only the chosen releases, including selections from different sites. Continue here without returning to the previous sidebar. Each release keeps its source article link.
5. In the collection page, complete phases 1–3 below: confirm TMDB or title/year metadata, confirm or thank selected versions, choose Filestore and/or Terabytez, then check the RAR password, **Follow season**, and workflow settings.
6. Choose **Quick Workflow** for submission and preset-based Create/Start, or **TaskFlow** to finish Create/Start in the embedded WebUI. Check the outcome and **Log JSON** on this same page; use the WebUI to monitor task execution.

**Importing a collection does not submit packages to JD/TaskFlow or start a workflow.** Submission only happens through the explicit phase-3 command. The source site can remain open in a separate tab; finish these cross-site selections in the collection page.

[Global Search views, colors, allowed hosts and limits](global-search.md).

## Phase 1 — Find and validate the title

All video categories on configured sites are supported, including documentaries, docuseries, TV programs, animation, concerts, theatre and sport. Books, software, games and audio-only content are excluded. Movie/TV in the selector is the TMDB metadata type, not a genre restriction.

Italian TMDB genre labels appear below the poster and wrap without truncation. The section is omitted when unavailable. Movie and TV catalogs are reused in memory to avoid repeated requests; their failure does not prevent searching or validating a title.


JSpider initially extracts title, year, media type and, when available, IMDb ID
from the open page. With TMDB configured, it automatically searches through the
IMDb reference and displays candidates. It never validates a candidate without
operator confirmation.

### Search by ID or link

The **ID IMDb / TMDB** field beside the search buttons accepts an IMDb ID such as `tt0078748`, a TMDB number such as `348`, or a full title URL, for example `https://www.themoviedb.org/movie/348-alien` or `https://www.imdb.com/title/tt0078748/`.

With an ID entered, you do not need to supply a title or year: JSpider retrieves them from TMDB and updates **Tipo** too. For a bare TMDB number, select Film or Serie TV first, because their ID namespaces differ; a full TMDB link already identifies the type. The ID takes precedence over text fields. Clear it to search by title again. An invalid or missing ID shows an error instead of falling back to an old title. A configured TMDB key or token is required.

Sidebar lookup only prepares the candidate card: **Valida questo titolo** remains a manual confirmation and never starts a workflow.

### Search controls

When the ID field is filled, both buttons resolve that identifier. Without an ID, the following behaviors apply.

- Edit **Titolo**, **Anno** or **Tipo** if the extracted values are wrong.
- **Cerca su IMDb** retries using the page IMDb ID, then falls back to the
  current title/year when necessary.
- **Cerca su TMDB** performs a new title search using the edited fields. Use it
  after manually changing the title.
- The TMDB, IMDb and other rating logos open the matching title on their source
  site and do not change JSpider state.

Editing title, year or type clears the previous validation and Emby result.

Each compact candidate card always shows links for TMDB, IMDb, Rotten Tomatoes
critics and audience, Metacritic, Trakt, Letterboxd, JustWatch, and the other
supported sources. An available score appears beside its logo; otherwise the
logo remains clickable. MDBList supplies its ratings and awards when configured;
when awards are missing, OMDb may fill them without ever overwriting MDBList.
JustWatch is queried without a key and never blocks the flow. The overview is limited
to three lines; **Leggi tutto** expands it and **Mostra meno** collapses it.
This keeps the poster, metadata and actions together. Awards appear only when
available; MDBList, OMDb, or JustWatch lookup failures do not block validation.

### Confirming metadata

Use **Valida questo titolo** when the displayed candidate is correct. JSpider
stores its TMDB ID and media type for phase 3, then starts the read-only Emby
lookup.

Use **Usa esplicitamente titolo e anno senza TMDB ID** only when the candidate
describes the correct work but its TMDB ID must not be sent. This fallback is
available only with a valid four-digit year. Phase 3 will send title and year
instead of `tmdb_id`; Emby also searches by title/year and treats multiple exact
matches as ambiguous.

### Emby panel

The Emby panel is informational and never blocks or changes a workflow:

- **red LED — Presente**: one or more matching files exist; filenames are shown
  without directory and final extension;
- **green LED — Assente**: no matching item was returned;
- **amber — Ambiguo**: title/year produced multiple exact matches;
- **amber — Non verificabile**: permission, token, network, HTTP or malformed
  response prevented a reliable answer;
- **In attesa/Verifica**: validation has not happened yet or the lookup is in
  progress.

For a TV series, the panel lists every available season as compact wrapping
buttons (`S01`, `S02`, ...). The latest normal season is selected automatically;
`S00` is used only when no normal season exists. The selected season shows every
distinct filename for episode 1, without directory or final extension. Click a
different season to load its episode 1. A season without episode 1 says so
explicitly and JSpider never substitutes another episode.

An error is never converted into “Assente”. The first check may trigger a
browser permission request for the configured Emby HTTPS origin.

## Phase 2 — Choose versions and links

Phase 2 selects which release versions become TaskFlow/JD packages.

Legacy AVInaptic column reports without brackets/colons and BDInfo summaries are also supported. BDInfo size refers to the whole disc; duration and bitrates refer to the main playlist. Video-track size stays empty when the report does not publish it. Thanks is not required to read already visible reports, but may be needed to unlock download links.

### Proposal profile

- **4K + 1080p**: proposes preferred candidates for both resolutions when
  available.
- **Scelta manuale**: makes no automatic proposal; the operator selects cards.

**Scarta sorgenti oltre · Mb/s totali** applies a total bitrate ceiling. Empty
or `0` means unlimited. Recommendations use the available metadata and remain
advisory; every checkbox can be changed manually.

Within the same resolution and season, JSpider compares only the
video-track bitrate. Its equivalent-quality estimate uses the empirical factors
AVC/H.264 `×1` and HEVC/H.265 `×2`; total bitrate does not affect ranking and is
used only by the optional ceiling. There are no REMUX/WEB-DL/encode categories or priorities. Missing video bitrate must be derivable from video size/duration; otherwise the operator chooses manually.

Each version card shows resolution, codec/HDR, video and total bitrate, total
file size, video-track size and an explanation of the proposal. A locked or
incomplete source is called out in the explanation.

Each version shows its available link count per host, for example **Link già disponibili · Filestore: 66**. Counts include valid, distinct RAR/REV URLs and update after container unlocking. Links already readable in the article need no unlocking.

### Unlocking and host selection

**Ringrazia le versioni selezionate** sends thanks only for selected versions,
skips versions already unlocked, rereads their links and keeps the sidebar and
selection open. This is the only source-site write performed by the sidebar.

Under **Host da inviare**, select at least one host that has links for every
selected version. The counters show the currently available links per host.
Only links for checked hosts are included in submission.

On Oltre il Paradiso, **Conferma le versioni selezionate** locally confirms readable links without sending thanks. Other versions are looked up only for the open title and filtered by year and season. Use the selected version card to unlock containers: [Keeplinks](keeplinks.md) shows textual CAPTCHA entry inline; [Filecrypt](filecrypt.md) opens original-page verification and retrieves links automatically. [Details](sites-oltreilparadiso.md).

### RAR password

JSpider combines passwords detected from selected versions. A single detected
password is filled automatically. If selected versions disagree, phase 2 is
invalid until the operator enters the intended password manually. The final
value is passed to the workflow `unrar` data; JSpider does not extract archives.

## Phase 3 — Choose the creation path

Enter a **Nome workflow** containing ASCII letters or numbers. JSpider
normalizes spaces and unsupported characters for TaskFlow. Phase 3 becomes
valid only when phases 1 and 2 are valid and TaskFlow is configured.

Choose exactly one branch before submission. After a submission begins, JSpider
locks the two mode controls to prevent accidentally mixing the paths.

### Quick Workflow

Before the first run, open **Settings**, choose the Quick Workflow log folder,
and select the repository's local `log` directory in the JSpider authorization
page. Every run is then mirrored progressively to its own JSON history file.

Quick Workflow is the default simplified path.

In **Settings**, protected execution is enabled by default. It opens a dedicated
JSpider tab in the background. Keep it open until
completion: it waits for JD link checks, even for several minutes, then runs
Create and Start. You may close the sidebar while waiting. The result remains
in the sidebar and JSON log. The execution tab closes automatically on success;
errors, including a failed Start, keep it open. Manually closing or reloading it never
automatically resubmits links; check packages and workflows in the TaskFlow WebUI
before retrying.

Disable it to use the previous background method without another tab. This mode
is convenient for quick link checks, but Chromium can interrupt long waits before
Create and Start. The checkbox tooltip explains both choices. This preference
also applies to loading JD packages and persists in JSON across sessions. After
linking config.local.json, Save settings updates that file and mirrors its values
to Chromium storage.

1. Select a **Preset TaskFlow**. Its task sequence is displayed below the
   selector.
2. Review **Autodownload** and **Cleanup**.
3. Click **Quick Workflow** once.

When a preset is selected, its `cleanup_on_success` default wins and updates the
visible Cleanup checkbox. The operator may then change the checkbox explicitly.

With **Autodownload enabled**, one click performs this ordered sequence:

```text
Submission packages → Create workflow → Start workflow
```

The preset is required. JSpider creates nothing if any submission result lacks
a confirmed persistent TaskFlow package ID.

With **Autodownload disabled**, JSpider performs Submission only. Packages stay
in JD LinkGrabber, no Create or Start occurs, and no preset is required.

Do not click again while the status says the operation is running. If Create
succeeds but Start fails, use the TaskFlow WebUI to retry **Start only**; do not
resubmit packages.

#### Resume after failed Submission

When every package is rejected without accepted JD or TaskFlow IDs, or the attempt fails before submission, **Riprendi** appears in phase 3. Fix JD or the configuration, then press it to reuse the original request, including links, hosts, password, preset, metadata and flags. It does not reread the article or repeat thanks. A successful submission continues with Create and Start when Autodownload is enabled.

Keep this sidebar or collection page open: the prepared request remains in the current panel’s memory. Later field edits do not change the saved request. Retries are never automatic; each attempt has the normal phase-by-phase JSON log. Protected execution replaces only the previous failed runner tab.

An unconfirmed submission may still have reached JD: check its packages before pressing **Riprendi**. The button is unavailable when any IDs were accepted, when no valid response followed the submission, or for Create/Start errors. Check JD and the TaskFlow WebUI before any new submission in those cases.

#### Quick Workflow JSON log

The title-bar **Log JSON** button stores and displays only the latest Quick
Workflow run. Expandable sections are appended in order: Submission request and
response, Create request and response, then Start request and response. An
error is recorded under its exact phase with the structured details returned.

The log updates while the run progresses, survives closing the sidebar and is
not cleared when opening the WebUI. **Copia tutto** copies the complete JSON
document; **Svuota** removes it from local extension storage. Values are
deliberately shown in clear text and may include links, RAR passwords, names
and identifiers. API keys, TaskFlow tokens and HTTP headers are not added.

Every document stores `sourceUrl`, the canonical URL of the open article. A
remote Follow log may also include the series context, but it is diagnostic
history only. JSpider never reads local logs to decide a later Follow run or to
subtract consumed links.

TCS is authoritative: `follow_runs` binds the selected sources and stores the
union of every consumed RAR/REV URL. Clearing **Log JSON**, deleting historical
files or revoking the local log-folder permission does not reset a remote chain
and does not make an already consumed link new again. Inspect, pause or remove
the chain from the TCS WebUI.

[Follow episode-log schema and operator trial](follow-log.md) · [Complete JSON example](follow-log.example.json).

### TaskFlow

This branch keeps creation under the embedded TaskFlow WebUI.

1. Select **TaskFlow**.
2. Click **Carica package su JD** once.
3. Wait for the embedded Create view.
4. Review preset, task order, task parameters and cleanup in the WebUI.
5. Use the WebUI Create/Start action when ready.

The first button performs package Submission only and then pre-fills both
branches’ shared data in the Create view:

- TaskFlow package IDs;
- workflow name;
- media kind;
- validated TMDB ID, or explicit title/year fallback;
- RAR password when present.

It does **not** create the workflow. The embedded WebUI is authoritative for
preset, task order, task JSON, cleanup and the final Create/Start action.

## Handling failures safely

- **Quick Workflow error**: open **Log JSON** before repeating the operation and
  inspect the latest recorded phase and response.
- **Submission could not be confirmed**: do not immediately repeat the action.
  The package may already be visible in JD even though TaskFlow could not
  confirm and persist it. Inspect JD and the TaskFlow package list first.
- **Workflow created, Start failed**: open TaskFlow and retry Start only.
- **Preset list unavailable**: verify TaskFlow URL/token and connectivity; Quick
  Workflow with Autodownload stays blocked until a preset can be selected.
- **Button disabled**: check the green phase borders, selected links/hosts, RAR
  password conflicts, workflow name and TaskFlow configuration.
- **Stale title or links**: use **Aggiorna pagina**. After changing extension
  code or configuration files, reload the unpacked extension and refresh the
  title page.

JSpider intentionally has no “cancel packages from JD” action. If an operator
abandons a submission, package cleanup is performed directly in JD or through
the appropriate TaskFlow administrative controls.

## aMule in Global Search

Open Global Search from the sidebar with prefilled metadata or from the icon’s context menu with empty fields; enter a title/year or IMDb/TMDB ID. **Cerca su aMule** and **Cerca su aMule ITA** both use All networks; ITA adds ita for that click only. On first use, authorize server access and the connection to the original form. The collapsible shows the live authenticated WebUI with the new search selected. Use its own filters, tabs and download controls. **Apri / ricarica WebUI aMule** opens the interface without starting another search. On an uncertain result, inspect existing native search tabs before retrying.

## Filtering seasons

Sidebar phase 2 shows **Stagioni** checkboxes (S01, S02 and so on), all enabled initially. Disable a season to exclude its versions from recommendations and both workflow branches. **Tutte** enables all seasons again. Automatic recommendations are recalculated for eligible seasons; remaining eligible manual choices are preserved.

The same checkboxes appear in Global Search’s **Siti** section for Card and Table views. Disabled seasons do not compete or enter the imported collection. Exclusions survive rereads, thanks and view changes, and reset for a different article or new search. Newly discovered seasons start enabled. Unidentified seasons appear as **Non identificata** alongside identified seasons. The Prowlarr/aMule query **Stagione** field stays independent.

### Compare before creating a workflow
In phase 2, **Confronta con altri siti** keeps your checked versions as the reference and finds alternatives for the same seasons and resolutions. It authorizes only the site thanks required to reveal matching articles' MediaInfo, potentially using site credits. Review the refreshed summary, apply improvements or adjust checks, then import the collection and finish the normal manual workflow in the same tab. Comparison starts no downloads or workflows. [Rules and stopping](global-search.md#comparing-the-sidebar-selection).

## Remote TCS Follow

**Follow season** is available when TCS Follow is configured and Autodownload is
enabled. The local log folder is optional diagnostic storage and cannot block
remote registration. Follow works from both an article and Global Search;
Global Search keeps each quality bound to its own article, version and landing.

1. Select one 1080p release, or one 2160p plus one 1080p release. The qualities
   must use distinct package names.
2. Solve Keeplinks or Filecrypt once per version. JSpider includes the resolved
   reusable landing in the registration document; article and landing are
   identical for direct sites.
3. Start Quick Workflow. JSpider performs Submission, Create and Start.
4. JSpider registers the chain with TCS only after Start is confirmed. Later runs
   are entirely remote: TCS rereads the landings, subtracts every previously
   consumed RAR/REV URL, and creates one combined workflow containing the selected
   quality packages.

On failure JSpider or TCS reports the failing phase and detail. No Follow action
is retried automatically: inspect the systems and intervene manually. The TCS
WebUI can pause or resume one chain with **Follow enabled**
without changing **Notify daily**; **Remove Follow** deletes the chain. At the
season finale TCS waits for Emby to confirm every episode in every selected quality
before purging the chain.
