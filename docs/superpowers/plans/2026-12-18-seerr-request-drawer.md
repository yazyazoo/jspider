# Seerr Request Drawer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add one shared `Seer` drawer to the JSpider sidebar and Global Search so an operator can filter Jellyseerr requests, approve pending requests, and load a request into Global Search with its TMDB identity already validated.

**Architecture:** A background-only Jellyseerr client owns the API key, normalizes request data, enriches only the visible page with Jellyseerr media details, and exposes three narrow message actions. One DOM drawer component is initialized by both UI surfaces; loading a request always navigates to a canonical Global Search URL, opening a new tab from the site sidebar and replacing the current page from Global Search.

**Tech Stack:** TypeScript, Chrome Manifest V3 messaging and optional host permissions, DOM/CSS, Vitest + jsdom, existing TMDB-validated Global Search flow.

**Spec:** `docs/superpowers/specs/2026-12-18-seerr-request-drawer-design.md`

## Global Constraints

- The default filter is exactly `Stato richiesta: Da approvare` (`pending`).
- Supported filters mirror Jellyseerr: `all`, `approved`, `available`, `pending`, `processing`, `unavailable`, `failed`, `deleted`.
- The API key is used only by the background client and is never returned by a Seerr message action.
- No site, Prowlarr, or aMule search starts automatically.
- No request is approved automatically.
- Load 20 requests per page and expose `Carica altre`; enrich only the loaded page.
- Reuse one client and one drawer component across both UI surfaces.

## Review Focus

- Missing/invalid URL or API key must show a useful drawer error without exposing credentials — pinned in Tasks 1–3.
- Denied optional host permission must make no API call and leave the drawer usable for retry — pinned in Task 3.
- Malformed request or media-detail JSON must not create unsafe links or a falsely validated TMDB item — pinned in Task 1.
- Repeated approval clicks or a failed approval must not report success or approve twice — pinned in Task 3.
- Large histories must fetch only 20 request details at a time and append the next page without duplicates — pinned in Tasks 1 and 3.

---

### Task 1: Jellyseerr contracts, client, and origin permission

**Files:**
- Create: `src/seerr/contracts.ts`
- Create: `src/seerr/client.ts`
- Create: `src/seerr/permissions.ts`
- Create: `tests/seerr/client.test.ts`
- Create: `tests/seerr/permissions.test.ts`

**Interfaces:**
- Produces: `SeerrRequestFilter`, `SeerrRequestItem`, `SeerrRequestPage`, `SeerrConnection`.
- Produces: `normalizeSeerrBaseUrl(value: string): string`.
- Produces: `new SeerrClient(baseUrl: string, apiKey: string, fetcher?: Fetcher, timeoutMs?: number)` with `list(filter: SeerrRequestFilter, skip: number, take?: number): Promise<SeerrRequestPage>` and `approve(requestId: number): Promise<void>`.
- Produces: `hasSeerrAccess(baseUrl: string, permissions?: chrome.permissions): Promise<boolean>` and `requestSeerrAccess(baseUrl: string, permissions?: chrome.permissions): Promise<boolean>`.

- [ ] **Step 1: Write failing client tests**

Cover URL normalization, placeholder/empty keys, default `take=20`, `skip`, `mediaType=all`, `sort=added`, `sortDirection=desc`, all supported filters, and `X-Api-Key` header authentication. Assert that one request-page call enriches only returned items through `/api/v1/movie/{tmdbId}` or `/api/v1/tv/{tmdbId}` and produces only sanitized display fields.

- [ ] **Step 2: Add malformed/error tests**

Assert rejection of non-root URLs, userinfo/query/hash, remote HTTP, invalid request IDs/TMDB IDs/media kinds, invalid JSON, `401/403`, timeouts, and network errors containing the key. Assert that response/server text and the key never appear in thrown messages.

- [ ] **Step 3: Add pagination and approval tests**

Assert that `list('pending', 20)` returns `offset: 20`, `limit: 20`, the server total, stable request IDs, title/year/poster from the media-detail endpoint, a same-origin `/{movie|tv}/{tmdbId}` item URL, and a derived status label. Assert `approve(42)` sends one `POST /api/v1/request/42/approve` and handles non-2xx responses without claiming success.

- [ ] **Step 4: Run the client tests and confirm RED**

Run: `npm test -- --run tests/seerr/client.test.ts`

Expected: FAIL because the contracts and client do not exist.

- [ ] **Step 5: Implement contracts and client**

Use the exact filter union from Global Constraints. Map request status plus media status to the Italian labels shown by the drawer; `status === pending` is the only state with `canApprove: true`. Build posters as `https://image.tmdb.org/t/p/w342{posterPath}` only for safe TMDB poster paths.

- [ ] **Step 6: Write permission tests and confirm RED**

Assert that HTTPS origins are requested as `https://host/*`, no path or API key is included, and invalid/remote HTTP URLs never invoke Chrome permissions.

Run: `npm test -- --run tests/seerr/permissions.test.ts`

- [ ] **Step 7: Implement permission helpers and run Task 1 tests**

Run: `npm test -- --run tests/seerr/client.test.ts tests/seerr/permissions.test.ts`

Expected: PASS.

- [ ] **Step 8: Commit Task 1**

```bash
git add src/seerr/contracts.ts src/seerr/client.ts src/seerr/permissions.ts tests/seerr/client.test.ts tests/seerr/permissions.test.ts
git commit -m "feat: add Jellyseerr request client"
```

### Task 2: Background-only Seerr API bridge

**Files:**
- Modify: `src/background/application.ts`
- Modify: `src/background/settings.ts`
- Create: `tests/background/seerr-actions.test.ts`

**Interfaces:**
- Consumes: Task 1 `SeerrClient`, filter types, and page types.
- Produces message actions:
  - `seerr.connection` → `{ baseUrl: string; configured: boolean }`
  - `seerr.requests` with `{ filter, skip }` → `SeerrRequestPage`
  - `seerr.approve` with `{ requestId }` → `{ approved: true }`

- [ ] **Step 1: Write failing action tests**

Assert strict action/input validation, `pending` and `skip: 0` defaults, use of the saved URL/key, and that response objects never contain `seerrApiKey` or `X-Api-Key`.

- [ ] **Step 2: Add failure tests**

Assert clear errors for an unconfigured connection, invalid filter, negative/non-integer skip, and invalid request ID. Assert serialized failures omit response bodies and credentials.

- [ ] **Step 3: Run tests and confirm RED**

Run: `npm test -- --run tests/background/seerr-actions.test.ts`

- [ ] **Step 4: Implement the three background actions**

Load settings inside each data action, instantiate the Task 1 client in the background, and return only the contracted sanitized values. Add `seerrConfigured` to `SettingsSummary` without changing the existing settings form fields.

- [ ] **Step 5: Run Task 2 and settings tests**

Run: `npm test -- --run tests/background/seerr-actions.test.ts tests/background/settings.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit Task 2**

```bash
git add src/background/application.ts src/background/settings.ts tests/background/seerr-actions.test.ts tests/background/settings.test.ts
git commit -m "feat: expose Jellyseerr request actions"
```

### Task 3: Shared Seer drawer component

**Files:**
- Create: `src/seerr/drawer.ts`
- Create: `src/seerr/drawer.css`
- Create: `tests/seerr/drawer.test.ts`

**Interfaces:**
- Consumes: Task 1 contracts and permission helpers; Task 2 message responses.
- Produces: `initializeSeerrDrawer(root: Document, ports: SeerrDrawerPorts): { dispose(): void }`.
- `SeerrDrawerPorts` supplies `connection`, `hasAccess`, `requestAccess`, `list`, `approve`, `openItem`, and `openSearch` operations; it never exposes an API key.

- [ ] **Step 1: Write failing render/filter tests**

Assert one vertical `Seer` handle, a closed drawer by default, filter options matching Global Constraints, `pending` selected initially, and cards containing only status, clickable poster/title, conditional `Approva richiesta`, and `Carica nella ricerca`.

- [ ] **Step 2: Write failing interaction tests**

Assert opening loads page zero, changing the filter reloads page zero, `Carica altre` requests the next offset and appends without duplicate request IDs, manual refresh retains the filter, and poster/title call `openItem` with the sanitized Jellyseerr URL.

- [ ] **Step 3: Add permission and approval tests**

Assert permission is requested directly from the handle click when missing; denial performs no list call and leaves a retryable message. Assert approval disables only that card, allows no duplicate POST, reloads the current filter on success, and leaves the card with an inline error on failure.

- [ ] **Step 4: Run tests and confirm RED**

Run: `npm test -- --run tests/seerr/drawer.test.ts`

- [ ] **Step 5: Implement the shared drawer and compact responsive CSS**

Create all drawer DOM inside the component so sidebar and Global Search do not duplicate markup. Keep the drawer overlay inside the current extension surface and preserve keyboard focus/close behavior.

- [ ] **Step 6: Run Task 3 tests**

Run: `npm test -- --run tests/seerr/drawer.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit Task 3**

```bash
git add src/seerr/drawer.ts src/seerr/drawer.css tests/seerr/drawer.test.ts
git commit -m "feat: add shared Seer request drawer"
```

### Task 4: Integrate drawer and prevalidated Global Search loading

**Files:**
- Create: `src/seerr/search-link.ts`
- Modify: `src/sidebar/index.ts`
- Modify: `src/sidebar/sidebar.html`
- Modify: `src/search/page.ts`
- Modify: `src/search/search.html`
- Modify: `scripts/build.mjs`
- Create: `tests/seerr/search-link.test.ts`
- Modify: `tests/global-search-validation.test.ts`
- Modify: `tests/sidebar/settings-panel.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `buildSeerrSearchUrl(baseUrl: string, item: SeerrRequestItem): string`, containing only `title`, `year`, `mediaKind`, and positive integer `tmdbId`.
- Global Search consumes those parameters with `titleValidation.acceptReference(...)`, making phase 1 valid without launching a search engine.

- [ ] **Step 1: Write failing search-link tests**

Assert safe `chrome-extension:` destination preservation, encoded title/year/type/TMDB ID, rejection of invalid TMDB IDs or media kinds, and absence of Jellyseerr URL/key/request ID from the destination.

- [ ] **Step 2: Write failing Global Search bootstrap tests**

Assert that valid `tmdbId + title + year + mediaKind` parameters immediately produce a validated identity, enable phase 2, and do not send `search.start`, Prowlarr, or aMule messages. Assert invalid/missing parameter sets retain normal manual validation.

- [ ] **Step 3: Run tests and confirm RED**

Run: `npm test -- --run tests/seerr/search-link.test.ts tests/global-search-validation.test.ts`

- [ ] **Step 4: Implement canonical search links and Global Search bootstrap**

From Global Search, `openSearch` navigates the current tab to the canonical URL so stale results are discarded. From the site sidebar, `openSearch` creates a new Global Search tab. Both surfaces use the same drawer ports and background actions.

- [ ] **Step 5: Include shared CSS in both pages and distribution build**

Add `seerr-drawer.css` links to both HTML pages and copy the stylesheet from `src/seerr/drawer.css` into `dist` in `scripts/build.mjs`.

- [ ] **Step 6: Run integration and existing UI tests**

Run: `npm test -- --run tests/seerr tests/global-search-validation.test.ts tests/sidebar/settings-panel.test.ts`

Expected: PASS, with no automatic engine search.

- [ ] **Step 7: Commit Task 4**

```bash
git add src/seerr/search-link.ts src/sidebar/index.ts src/sidebar/sidebar.html src/search/page.ts src/search/search.html scripts/build.mjs tests/seerr/search-link.test.ts tests/global-search-validation.test.ts tests/sidebar/settings-panel.test.ts
git commit -m "feat: integrate Seer drawer into JSpider"
```

### Task 5: Documentation, distribution, and release verification

**Files:**
- Modify: `docs/configuration.it.md`
- Modify: `docs/configuration.md`
- Modify: `docs/operator-manual.it.md`
- Modify: `docs/operator-manual.md`
- Regenerate: `dist/*`
- Regenerate: `release/jspider-v0.1.0.zip`

**Interfaces:**
- Consumes: completed Tasks 1–4.
- Produces: documented operator flow and packaged extension.

- [ ] **Step 1: Document the exact operator flow**

Document URL/API key configuration, optional-host authorization on first drawer opening, default `Stato richiesta: Da approvare`, manual approval, and the explicit final choice among Siti/Prowlarr/aMule.

- [ ] **Step 2: Run full verification**

Run: `npm run verify`

Expected: TypeScript passes, all Vitest tests pass, legacy audit passes, and `dist` builds.

- [ ] **Step 3: Build the release ZIP**

Run: `npm run package:extension`

Expected: `release/jspider-v0.1.0.zip` is created from the verified `dist` directory.

- [ ] **Step 4: Inspect repository state**

Run: `git diff --check && git status --short`

Expected: only intended source, tests, docs, and generated `dist` changes; the release ZIP remains ignored.

- [ ] **Step 5: Commit documentation and distribution**

```bash
git add docs/configuration.it.md docs/configuration.md docs/operator-manual.it.md docs/operator-manual.md dist
git commit -m "docs: document Jellyseerr request workflow"
```
