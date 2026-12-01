# ClubNews, CtrlHits, MondoWarezz and LostPlanet

[Italiano](sites-dle.it.md)

This guide covers **four of the nine supported sites**; see the [complete catalog](supported-sites.md) for all integrations.

These four article adapters use the existing sidebar flow. They support films
and all other video content: documentaries, docuseries, TV programs, animation,
concerts, theatre and sport. Books, software, games and audio-only content remain
excluded. Mixed music sections need a specific video category or a video-track report.

| Site | Current origins | Article body |
| --- | --- | --- |
| ClubNews | clubnews.biz, www.clubnews.biz | first article entry-content |
| CtrlHits | ctrlhits.online | thx wrapper |
| MondoWarezz | mondowarezz.cz | full article locandina-short/thx |
| LostPlanet | lostplanet.online | full story story_c |

The browser must already be authenticated. Open an individual article and click
the JSpider extension icon. Reports inside collapsed spoilers are readable without
opening them or thanking first. MediaInfo and AVInaptic use the existing technical
parser; TV technical values describe the report's sample episode.

JSpider reads related links for the current title and then checks the actual
article title/aliases, year, media kind, season and available IMDb IDs. A matching
link label alone is insufficient. Discovery is limited to 20 articles with three
concurrent requests. ClubNews additionally uses a title-only GET search when
related links contain no candidates, limited to two search-result pages.
It uses the advanced form with full_search=1 and titleonly=3 (Titles), never
the default Articles/full-text search. Search
results are filtered by the same film/TV scope and identity checks. This describes same-title discovery in single-article mode. The separate [Global Search](global-search.md) compares candidates across all nine sites and imports cross-site collections. Neither flow scans the entire article index.

Mixed featured articles are accepted with recognized video categories or a real
video-track report. Book/software/game categories remain excluded even when the
body contains a copied report; a year in the title alone is insufficient. MondoWarezz's disclaimer h1 is deliberately
ignored. Episode counts come from the current heading, never an outdated slug.

**Ringrazia le versioni selezionate** operates only on selected article IDs.
The adapter first reads the current article, sends the site's known thanks form
only when locked, and reads the article again to confirm unlocking. Failed
confirmation stays an error. Already unlocked articles require no new thanks.
Collector URLs are handed to the existing Keeplinks/Filecrypt modules, not
submitted as archive URLs. No JD/TaskFlow operation occurs while loading or
thanking versions.

Profiles are isolated in src/sites/SITE/profile.json; module.ts registers the
profile with the shared DLE adapter. Network limits and the observed thanks
endpoint are in src/sites/dle/config.json. Allowed origins remain in the site
catalog and are projected to the compiled manifest. The development bridge is
not needed by the installed extension.

Authenticated read-only checks covered one film and one series per site on
29 November 2026. Example film discovery returned four Prometheus editions on
ClubNews, seven Fammi il piacere editions on CtrlHits, two Sunny Dancer editions
on MondoWarezz and three Smetto quando voglio 2 editions on LostPlanet. Counts
depend on current article links/search results. No live thanks or workflows
were submitted during verification; thanks requests and confirmation were tested
with simulated responses. Complete-disc posts without a usable video report keep
missing metrics empty rather than guessing.

In this version assisted thanks also requires a readable year in the site heading; yearless articles are outside the verified cases.
