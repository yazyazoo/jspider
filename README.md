English | [Italiano](README.it.md)

# JSpider

JSpider is a Chromium Manifest V3 extension that reads supported release pages,
compares available versions, validates metadata with TMDB, shows provider links,
MDBList ratings and awards, OMDb fallback awards, and the keyless JustWatch rating, reports whether a
title is already present in Emby, and creates workflows through the public
TaskFlow API.

```text
JSpider → TaskFlow API → TaskFlow JDownloader integration → JD
```

JSpider has no MyJDownloader SDK, login, session, JD-comment protocol, direct
JD call, or Click'n'Load interception. Normal Click'n'Load remains the
responsibility of the official MyJDownloader extension.

## Install a release

1. Download [jspider-v0.1.0.zip](https://github.com/yazyazoo/jspider/releases/download/v0.1.0/jspider-v0.1.0.zip)
   from [GitHub Releases](https://github.com/yazyazoo/jspider/releases).
2. Extract it to a permanent directory.
3. Copy `config.example.json` to `config.local.json` and enter the required
   endpoints and credentials.
4. Open the extensions page in a Chromium browser, enable Developer mode, and
   choose **Load unpacked**.
5. Select the extracted directory containing `manifest.json`.

Release archives never contain `config.local.json` or private credentials.

Alternatively, clone the repository and load the already compiled
[dist/](https://github.com/yazyazoo/jspider/tree/main/dist) directory. Create
`dist/config.local.json` from the included example before use; that local file
is ignored by Git.

## Supported sites

JSpider supports **9 sites** in single-article mode and Global Search:

| Site | Configured domains |
| --- | --- |
| TitanHD | [titanhd.space](https://titanhd.space) |
| La Foresta Incantata | [laforestaincantata.me](https://laforestaincantata.me) |
| DDLItalia | [www.ddlitalia.biz](https://www.ddlitalia.biz) |
| Oltre il Paradiso | [oltreilparadiso.fans](https://oltreilparadiso.fans) |
| ClubNews | [clubnews.biz](https://clubnews.biz), [www.clubnews.biz](https://www.clubnews.biz) |
| CtrlHits | [ctrlhits.online](https://ctrlhits.online) |
| MondoWarezz | [mondowarezz.cz](https://mondowarezz.cz) |
| LostPlanet | [lostplanet.online](https://lostplanet.online) |
| HDItaliaBits | [hditaliabits.online](https://hditaliabits.online) |

[Complete site catalog and guides](docs/supported-sites.md) · [Global Search](docs/global-search.md).

Global Search opens a dedicated tab. After **Importa nella raccolta**, JSpider displays the selected releases in the same full-page tab. Complete validation, confirmation and Quick Workflow/TaskFlow there, without returning to the previous sidebar. Import alone does not submit packages or start workflows.


Site results offer modular **Cards / Table** formats, 4K/1080/720/SD filters and per-track audio; both views share selection. Ranking uses video bitrate with HEVC ×2/AVC ×1, total bitrate only as a ceiling and no quality categories.

Global Search also has an independent **Prowlarr** section. Configure its base URL and API key from the included example. Search by title/year or resolved IMDb/TMDB ID, use **Cerca su Prowlarr ITA** to append ita, and optionally enter S01 or 1 for a season; season starts empty. Results support temporary text filtering and ascending/descending sorting on every column. Collapsing either section preserves its state. Each Prowlarr result offers **Invia al client** for its configured server-side client and **Scarica .torrent** for the PC when available. Both actions run only on a click. [Prowlarr search guide](docs/global-search.md#sites-and-prowlarr).

## Development

Requirements: Node.js 22+ and a Chromium 120+ browser.

```powershell
npm ci
npm run verify
```

The build refreshes the tracked `JSpider/dist` directory. Load `JSpider/dist`
as the unpacked extension; do not load the repository root. When root
`config.local.json` exists, the local build copies it into `dist/`, but that
local configuration remains ignored by Git.

Supported sites are isolated under `src/sites/<site-id>/`. Their exact origins
and page patterns are declared once in `src/sites/catalog.json`; the build
validates that catalog and generates the site-specific parts of the distributed
manifest. [Global search](docs/global-search.md) uses each site's internal title search and a dedicated page to compare and import selected releases.

JSpider embeds a reviewed TaskFlow WebUI revision so the prefilled TaskFlow
Create branch remains compatible with Manifest V3. Settings can check whether
a newer public component exists. To update it, double-click
`Aggiorna-WebUI.cmd` on Windows or `Aggiorna-WebUI.command` on macOS; the
terminal reports the overall download, validation, test, and build progress.

Create the same secret-free ZIP used by releases with:

```powershell
npm run package:extension
```

The archive is written under `release/` with `manifest.json` at its root.

## Documentation

- [All supported sites and configured domains](docs/supported-sites.md)
- [Global Search](docs/global-search.md)
- [Configuration](docs/configuration.md)
- [Installation and distribution](docs/installation.md)
- [Development](docs/development.md)
- [Architecture](docs/architecture.md)
- [Operator manual](docs/operator-manual.md)
- [Oltre il Paradiso and domain changes](docs/sites-oltreilparadiso.md)
- [Manual Keeplinks CAPTCHA experiment](docs/keeplinks.md)
- [Manual Filecrypt verification experiment](docs/filecrypt.md)

## Main workflow

The in-page sidebar shares title validation and version selection between two
exclusive creation modes:

- **Quick Workflow** submits packages and uses one TaskFlow preset for Create
  and Start. With Autodownload disabled, submission stops in LinkGrabber.
- **TaskFlow** submits packages and opens the bundled TaskFlow Create view with
  common metadata prefilled; that view remains authoritative for presets,
  tasks, parameters, cleanup, Create, and Start.

The Emby panel in phase 1 is read-only and informational. A red indicator means
matching files are present; green means absent; ambiguous or unreachable states
remain distinct and never affect workflow creation. For TV series, compact
wrapping season buttons open on the latest normal season and show the available
episode-1 filenames for the selected season.

## License

JSpider is GPL-3.0-or-later. See `NOTICE` for provenance. The bundled TaskFlow
WebUI retains its MIT license under `vendor/taskflow-ui`.

Global Search also embeds the **original aMule WebUI**. **Cerca su aMule** and **Cerca su aMule ITA** start All networks searches from the shared fields. Configure URL/password in settings; results and downloads remain in the original interface. [aMule guide](docs/global-search.md#amule-original-interface).

Sidebar phase 2 and Global Search site results support **S01, S02…** season filters. All start enabled; excluded seasons do not compete or enter workflow/import payloads. [Manual](docs/operator-manual.md#filtering-seasons).

**Confronta con altri siti** in phase 2 keeps your checked versions as the reference and proposes improvements for the same season/resolution. It can thank matching articles to reveal hidden MediaInfo; final selection and workflows remain manual. [Comparison guide](docs/global-search.md#comparing-the-sidebar-selection).
