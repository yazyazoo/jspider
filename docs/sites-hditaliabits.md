# HDItaliaBits

[Italiano](sites-hditaliabits.it.md)

Open a film or TV article on https://hditaliabits.online/ in your authenticated Chromium browser and click JSpider. The development bridge is not required.

HDItaliaBits and TitanHD share releases and can publish identical RAR URLs. They have separate page layouts, adapters and article identities. HDItaliaBits is not redirected to TitanHD.

The quality picker exposes several versions in a single article. JSpider reads every quality panel, including hidden panels, keeping its release name, MediaInfo and archive/container links together. A missing report stays missing; another quality's report is never substituted. Older single-version articles use the existing text-report reader, including series archives stored as raw text. TV technical data describes a sample episode; the season comes from the current heading when unambiguous.

Related editions are read only from the article's other-quality links. Actual title/year/media kind/season and available IMDb IDs are checked before adding them. This is the single-article path. HDItaliaBits also participates in [Global Search](global-search.md), using its internal title search without requiring an exact phrase. Neither path scans the entire catalog. Recognized video categories or a video-track report establish the scope; a numeric URL alone is insufficient. Documentaries, TV programs, animation and music videos are included. A season in the heading identifies TV even when film/documentary category links coexist.

Confirm the selected versions using the normal thanks button. JSpider refreshes the article, thanks it once if locked even when multiple qualities are selected, then reads it again. Only a fresh confirmation unlocks the selected versions. Already thanked articles need no new thanks. Keeplinks/Filecrypt use the existing assisted unlocking flow. Loading/thanks does not create TaskFlow workflows or submit links to JD.

The module is isolated under src/sites/hditaliabits. It supplies a quality-aware reader to the shared DLE adapter/network flow. Selectors and category paths are in profile.json; allowed origins and manifest patterns are in the site catalog. Follow logs retain the HDItaliaBits article URL; a TitanHD article is a different source even when archive URLs coincide.

Read-only checks on 29 November 2026 covered five Coyote vs. Acme qualities, three Street Fighter qualities, and the legacy La famiglia Panini season article with 54 archive URLs across Filestore and Terabytez. Live thanks/Create/Start were not executed; requests and confirmation were tested with simulated responses.

Also checked Blade Runner 2099 with three qualities in its season picker. The season package name is kept separate from the sample episode filename; identifiers include the season to distinguish equal quality names across seasons.

Identical nested pre/code MediaInfo is counted once. Complete-series panels retain their season scope without a false missing-season warning; genuinely different reports or incomplete scopes still produce warnings. On Pennyworth, nine versions across seasons 1–3 remain separate, with independent per-season proposals based on equivalent video bitrate.
