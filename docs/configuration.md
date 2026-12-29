English | [Italiano](configuration.it.md)

# Configuration

JSpider uses `config.local.json` as its primary persistence. The tracked
`config.example.json` contains every supported key and placeholder values.

For source builds, keep `config.local.json` in the repository root. `npm run
build` copies it into `dist/`; the copied local file remains ignored although
the compiled directory is tracked. For a downloaded release, create the file
directly beside the extracted `manifest.json`.

Open **Settings → Link config.local.json**, select that single file, and grant
write access. JSpider then reads the linked file directly. For source builds,
select the repository-root file. The `dist` copy is only used for startup before
linking and is refreshed by the build. Project-directory access is not required.

Settings cover the full width and height of the JSpider panel. Use the application sections or shortcuts at the top; **Salva impostazioni** remains visible at the bottom. **Torna a JSpider** or Escape closes settings while preserving the home. The Seerr section stores one current instance through `seerrBaseUrl` and `seerrApiKey`; replacing both values switches the configured instance rather than keeping parallel configurations. No Seerr request is performed while saving.

The **Seer** handle appears only in Global Search. Opening it does not start Sites, Prowlarr or aMule. On first use choose **Autorizza Seer** to grant browser access only to the configured origin; the URL and API key must belong to the same Jellyseerr/Seerr instance. The key stays in the background and is sent only in the `X-Api-Key` header.

On the linking page, use **Conferma file già collegato** to reuse a file already remembered by Chromium without browsing folders. **Scegli config.local.json** remains available to choose a different file. After success, both the config and log-folder pages show a large green checkmark and ask you to close the page and return to JSpider.

Once linked, Local Configuration shows the green **Collegato · config.local.json** status. The button changes to **Cambia file**: it only selects a different config and does not mean that linking is still required.

Prowlarr API search on the Global Search page needs only `prowlarrBaseUrl` and `prowlarrApiKey`, already included in the example. **Invia al client** needs an enabled download client configured in Prowlarr; saving **Scarica .torrent** on the PC does not. No additional keys or example fields are required. The key is sent in the `X-Api-Key` header. HTTPS servers and HTTP on localhost/127.0.0.1 are supported. Editable query text, ID choice, ITA, season, filtering and sorting are temporary and add no config preferences. [Prowlarr guide](global-search.md#sites-and-prowlarr).

## Fields

| Key | Purpose |
| --- | --- |
| `taskflowBaseUrl` | TaskFlow origin, without `/api/v1` |
| `protectedExecution` | Boolean (default `true`), editable in JSON and through the protected-execution checkbox |
| `taskflowToken` | Administrative Bearer token used by the TaskFlow WebUI and API client |
| `tmdbCredential` | TMDB read-access token or v3 API key |
| `omdbApiKey` | OMDb API key used only as a fallback for awards missing from MDBList |
| `mdblistApiKey` | MDBList API key used for read-only ratings and awards lookup |
| `prowlarrBaseUrl` | Prowlarr server base URL, including any configured subpath and without `/api/v1` |
| `prowlarrApiKey` | Prowlarr API key, editable in its dedicated settings section |
| `seerrBaseUrl` | Base URL of the single Seerr instance configured for Global Search requests |
| `seerrApiKey` | API key for the configured Seerr instance |
| `amuleBaseUrl` | aMule WebUI URL, editable in the aMule settings section |
| `amulePassword` | Visible aMule password; whitespace in the password is preserved |
| `embyBaseUrl` | HTTPS origin of the Emby server |
| `embyToken` | Emby API token sent only through the `X-Emby-Token` header |
| `followBaseUrl` | Origin for the Follow WebUI and API, such as `https://follow.redprimrose.mov` |
| `followToken` | Bearer token for registration. Matches `JSPIDER_FOLLOW_API_TOKEN` in the Follow environment |
| `followCollaborator` | Optional collaborator assigned to the show during initial registration |
| `_logDirectory` | Full `log` folder path, shown in clear text and used as the source of truth during Chromium authorization |

**Apri WebUI Follow** shows Follow inside the sidebar or Global Search.
**Torna a JSpider** restores the previous view. To open Follow in a new tab, use
the JSpider icon’s right-click menu or the Follow section of Settings.
Sign in with the Follow service's `FOLLOW_WEB_USERNAME` and `FOLLOW_WEB_PASSWORD`.
If the embedded view shows “Authentication required”, sign in from a new tab and reopen the embedded view.

All settings fields, including Emby, the log path and protected execution, read
the JSON. **Save settings** writes the linked file first, then mirrors its values
to `chrome.storage.local`. Chromium storage is never a source of settings values.
Unchanged and unknown JSON properties are preserved. External file edits are read
when opening settings and during API operations. Values remain visible in clear
text during this test phase.

Before linking, the bundled config can be read but saving is explicitly blocked.
A failed file write never reports success or mirrors unsaved values to Chromium.
Malformed JSON is reported instead of reverting to stale Chromium values. The
browser may require authorization again after revocation or reinstallation.

Registration runs in Brave's service worker. Use `https://follow.redprimrose.mov`
from the seedbox as well. This hostname exposes Bearer authentication only for
`POST /api/follow/follows`. Use the operator WebUI to investigate conflicts.

Saving requests the Follow host permission
only when a new token is supplied or when the URL of an already valid Follow
configuration changes. An unrelated settings save does not request the already
configured origin again. **Follow season** requires Autodownload; the local log
folder is optional diagnostic storage and cannot block remote registration.
After a confirmed TaskFlow Start, JSpider registers the first run with Follow.
On a timeout or transient failure it retries registration once using the same
document. Follow handles later runs.

Emby lookup is read-only, uses the validated TMDB ID when available, and falls
back to title/year only after the explicit fallback choice.

## Secret handling

- `config.local.json`, `.env*`, keys, certificates, and `release/` are ignored
  by Git. The compiled `dist/` directory is tracked, but any
  `dist/config.local.json` remains ignored by the basename rule.
- Release packaging explicitly excludes `config.local.json` even when a local
  build copied it into `dist/`.
- TaskFlow and Emby tokens are not placed in request URLs or rendered in the
  Emby status panel. MDBList requires its key in the query string; JSpider
  redacts it from network and HTTP error messages.
- Use HTTPS endpoints for TaskFlow, Follow and Emby so credentials are encrypted in
  transit.

Never replace placeholders in `config.example.json` with real credentials.

## Quick Workflow log folder

Set `_logDirectory` in `config.local.json`, reload the extension, and use
**Settings → Authorize log folder**. On the extension page, select the displayed
`log` folder directly, not the project root. JSpider stores Chromium's handle
and associates it with the configured path. The JSON file remains the source
of truth and takes precedence over stale paths left in browser storage.

The **CONFIG AND CHROMIUM ALIGNED** state confirms that the complete JSON path
matches the path authorized by the browser. **CONFIG MISSING**, **CHROMIUM NOT
AUTHORIZED**, and **NOT ALIGNED** identify which side still needs attention.

When Chromium already stores a previous `log` handle, use **Confirm previously
authorized folder** to associate the visible full path with that handle without
opening the picker again.

Each Quick Workflow run creates one readable JSON file prefixed with its local
start date/time and followed by the workflow name. Sorting the directory by
filename therefore produces chronological order. JSpider updates that same file after every
request, response, or error, so the directory also serves as workflow history.
If Chromium forgets the permission, choose the directory again. Clearing the
latest log in the sidebar does not delete historical files.

## aMule settings

The **aMule** section contains the WebUI URL and password. Saving updates `config.local.json` first, then its Chromium storage mirror (including Brave). External file edits are read when settings reopen. Global Search uses these values to authenticate and embed the original WebUI. Optional scripting and server access are requested on first use. [aMule guide](global-search.md#amule-original-interface).

If new fields show `undefined` after a build, the page is talking to an older background worker. Reload **JSpider** from `brave://extensions` (or your browser’s Extensions page), then refresh the site tab and reopen JSpider. The form rejects incomplete responses without replacing typed values and blocks saving until the components are aligned.
