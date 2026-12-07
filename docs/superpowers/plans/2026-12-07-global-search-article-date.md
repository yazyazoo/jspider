# Global Search Article Date Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a reliable article publication date, or `Non disponibile`, for every JSpider Global Search result.

**Architecture:** A pure parser reads only explicit publication metadata from article documents already downloaded by Global Search and normalizes it to `YYYY-MM-DD`. The optional value travels through `PageSnapshot` and `GlobalOffer`, survives article unlock/refresh, and is formatted only by the card and table renderers.

**Tech Stack:** TypeScript, DOM APIs, Vitest/jsdom, existing JSpider Global Search renderers.

**Spec:** `docs/superpowers/specs/2026-12-07-global-search-article-date-design.md`

## Global Constraints

- Make no extra network request and do not change pagination or ranking.
- Do not infer publication dates from media year, MediaInfo, archive names, URLs, or arbitrary page text.
- Missing, invalid, or ambiguous dates remain valid offers and render as `Non disponibile`.
- Do not add a date filter in this change.
- Do not modify TCS or the JSpider-to-TCS contract.

## Review Focus

- A schema.org `Movie.datePublished` is the release year, not the article date, and must be ignored.
- Invalid calendar dates and free-form date text must not become publication dates.
- A missing date must survive search and render without rejecting the offer.
- Article unlock/refresh must retain the original date when the refreshed adapter context omits it.
- Table sorting must keep unavailable dates last in both directions.

---

### Task 1: Parse and preserve article publication dates

**Files:**
- Create: `src/search/article-publication.ts`
- Modify: `src/domain/models.ts`
- Modify: `src/search/contracts.ts`
- Modify: `src/search/providers.ts`
- Modify: `src/search/content-transport.ts`
- Modify: `src/search/offers.ts`
- Modify: `src/search/collection.ts`
- Test: `tests/article-publication-date.test.ts`
- Test: `tests/global-search-providers.test.ts`
- Test: `tests/global-search-unlock.test.ts`

**Interfaces:**
- Produces: `readArticlePublishedOn(document: Document): string | undefined`.
- Produces: `formatArticlePublishedOn(value?: string): string` for Task 2.
- Extends: `PageSnapshot.articlePublishedOn?: string`, normalized as `YYYY-MM-DD`.
- Extends: `GlobalOffer.snapshot` with the same optional field.

- [ ] **Step 1: Write failing parser and propagation tests**

Cover `article:published_time`, schema.org `Article.datePublished`, and explicit `datePublished` microdata. Assert normalization to `2026-12-07`. Assert that `Movie.datePublished`, plain text, impossible dates and missing metadata return `undefined`. In provider and unlock tests assert the value reaches offers and remains present after an adapter refresh that omits it.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `npm test -- tests/article-publication-date.test.ts tests/global-search-providers.test.ts tests/global-search-unlock.test.ts`

Expected: FAIL because the parser and optional contract field do not exist.

- [ ] **Step 3: Implement the parser and propagation**

Accept only ISO-like calendar dates from explicit article publication properties. Enrich snapshots after the existing article read, copy the field into offers, and preserve the old value when unlock/collection refresh data omit it.

- [ ] **Step 4: Run focused tests and verify GREEN**

Run the Step 2 command; expected all matching tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/domain/models.ts src/search/article-publication.ts src/search/contracts.ts src/search/providers.ts src/search/content-transport.ts src/search/offers.ts src/search/collection.ts tests/article-publication-date.test.ts tests/global-search-providers.test.ts tests/global-search-unlock.test.ts
git commit -m "feat: capture global search article dates"
```

### Task 2: Render and sort article dates

**Files:**
- Modify: `src/search/views/cards.ts`
- Modify: `src/search/views/table.ts`
- Modify: `src/search/views/table-sort.ts`
- Modify: `tests/global-search-table.test.ts`
- Modify: `docs/global-search.it.md`
- Modify: `docs/global-search.md`
- Modify: `docs/superpowers/specs/2026-12-07-global-search-article-date-design.md`
- Add: `docs/superpowers/plans/2026-12-07-global-search-article-date.md`

**Interfaces:**
- Consumes: `formatArticlePublishedOn(value?: string): string` and `GlobalOffer.snapshot.articlePublishedOn` from Task 1.
- Extends: `TableSortField` with `articlePublishedOn` labelled `Data articolo`.

- [ ] **Step 1: Write failing renderer and sorting tests**

Assert card text `Pubblicato: 07/12/2026` and `Pubblicato: Non disponibile`. Assert the table has `Data articolo` as its rightmost column, renders both values, sorts normalized dates chronologically, and leaves unavailable dates last for ascending and descending order.

- [ ] **Step 2: Run renderer tests and verify RED**

Run: `npm test -- tests/global-search-table.test.ts`

Expected: FAIL because neither renderer exposes the date and the sort field is absent.

- [ ] **Step 3: Implement rendering and sorting**

Add the card metadata line and table column, using the shared formatter. Sort by the normalized optional value without changing the existing null-last behavior.

- [ ] **Step 4: Update the English and Italian Global Search manuals**

Document that site cards and table rows show the article publication date when explicitly exposed, otherwise `Non disponibile`, and that no filtering occurs yet.

- [ ] **Step 5: Run full verification**

Run: `npm run verify`

Expected: TypeScript, the complete Vitest suite, legacy audit and production build all exit successfully.

Run: `git diff --check`

Expected: no whitespace errors.

- [ ] **Step 6: Commit**

```bash
git add src/search/views/cards.ts src/search/views/table.ts src/search/views/table-sort.ts tests/global-search-table.test.ts docs/global-search.it.md docs/global-search.md docs/superpowers/specs/2026-12-07-global-search-article-date-design.md docs/superpowers/plans/2026-12-07-global-search-article-date.md
git commit -m "feat: show article dates in global search"
```
