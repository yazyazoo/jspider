# Global Search article publication date

## Intent

Show the publication date of each source article in JSpider Global Search so the operator can recognize old results whose archive links are more likely to have expired.

## Goals

- Read the publication date from article documents that Global Search already downloads.
- Accept only explicit article-publication metadata, such as `article:published_time`, schema.org `Article` publication fields, or an unambiguous `<time datetime>` belonging to the article.
- Carry the normalized date with each global offer.
- Show `Pubblicato: DD/MM/YYYY` in card results.
- Add a sortable `Data articolo` column at the far right of table results.
- Show `Non disponibile` when the article exposes no reliable publication date.

## Non-goals

- Do not filter or exclude results by date yet.
- Do not add search parameters, extra requests, pagination changes, or site-specific advanced-search periods.
- Do not infer publication dates from the movie/series year, MediaInfo, archive names, URLs, or arbitrary page text.
- Do not modify TCS or the JSpider-to-TCS contract.

## Constraints

- Existing article reads and recommendation behavior remain unchanged.
- Dates are stored in a locale-independent normalized representation and formatted only in the UI.
- Invalid, ambiguous, or absent dates fail open as unavailable; they must never reject an otherwise valid offer.
- The optional field remains backward-compatible with stored comparison and collection payloads.

## Approaches

1. **Selected — parse the article page already being read.** No additional network traffic and the smallest change. It exposes the date after the existing article analysis, but does not yet prevent old articles from being opened.
2. Parse search-result listings. This could support pre-read filtering later, but requires fragile per-site list markup and is outside this first step.

## Implementation boundary

Add a small publication-date parser, expose an optional publication date on `PageSnapshot` and `GlobalOffer`, preserve it through offer creation and article refreshes, and render it in both Global Search result views. Tests cover supported metadata, invalid/missing metadata, Italian display formatting, and table sorting with unavailable dates.
