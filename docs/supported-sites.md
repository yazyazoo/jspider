English | [Italiano](supported-sites.it.md)

# Supported sites

JSpider supports **9 sites**. All nine have a single-article adapter and a provider for [Global Search](global-search.md).

| Site | Configured domains |
| --- | --- |
| TitanHD | [titanhd.space](https://titanhd.space) |
| La Foresta Incantata | [laforestaincantata.me](https://laforestaincantata.me) |
| DDLItalia | [www.ddlitalia.biz](https://www.ddlitalia.biz) |
| Oltre il Paradiso | [oltreilparadiso.eu](https://oltreilparadiso.eu), [oltreilparadiso.foo](https://oltreilparadiso.foo), [oltreilparadiso.dad](https://oltreilparadiso.dad), [oltreilparadiso.tel](https://oltreilparadiso.tel), [oltreilparadiso.link](https://oltreilparadiso.link), [oltreilparadiso.fans](https://oltreilparadiso.fans) |
| ClubNews | [clubnews.biz](https://clubnews.biz), [www.clubnews.biz](https://www.clubnews.biz) |
| CtrlHits | [ctrlhits.online](https://ctrlhits.online) |
| MondoWarezz | [mondowarezz.cz](https://mondowarezz.cz) |
| LostPlanet | [lostplanet.online](https://lostplanet.online) |
| HDItaliaBits | [hditaliabits.online](https://hditaliabits.online) |

The configured origins and capabilities come from [src/sites/catalog.json](../src/sites/catalog.json). This list describes extension support; it does not guarantee that a site is reachable or that the current browser session is authenticated.

## What is supported

- Single-article mode reads the open title and compatible linked editions, compares MediaInfo and offers the normal workflow controls.
- Global Search uses each site's internal title search. It compares available candidates across sites and imports selected Filestore/Terabytez releases into JSpider in the same browser tab; hosts and workflow are chosen after import.
- Video categories include films, TV series, documentaries, docuseries, TV programs, animation, concerts, theatre and sport. Books, software, games and audio-only posts are excluded.
- Thanks is explicit. Hidden versions/MediaInfo can be loaded from their global-result card; interactive Keeplinks/Filecrypt verification remains assisted.
- For TV releases, duration and file sizes usually describe the report's sample episode. Identified seasons are compared separately; these values are not season totals.

Log in to the sites in the browser profile running JSpider. The Local Bridge is a development aid and is not required for normal use.

## Site-specific guides

- [Operator manual](operator-manual.md): the shared title validation, version selection and workflow flow, including TitanHD, Foresta and DDLItalia.
- [Oltre il Paradiso](sites-oltreilparadiso.md): article parsing, related editions and domain changes.
- [ClubNews, CtrlHits, MondoWarezz and LostPlanet](sites-dle.md): the four profiles sharing the DLE article flow. That page is not the complete list of supported sites.
- [HDItaliaBits](sites-hditaliabits.md): quality/season panels, sample MediaInfo and its relationship with TitanHD.
- [Global Search](global-search.md): all nine providers, candidate ranking, explicit thanks and same-tab collection import.

When a domain changes, update the catalog and any site URL policy/profile that explicitly uses that origin, then rebuild the extension as described in [Development](development.md).

CtrlHits reads the complete main article body, including MediaInfo and containers outside the thanks box. Comments and related articles remain outside the selected release’s links.
