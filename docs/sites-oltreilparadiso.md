English | [Italiano](sites-oltreilparadiso.it.md)

# Oltre il Paradiso

JSpider supports individual video articles, including documentaries, docuseries, TV programs, animation, concerts, theatre and sport. Known video categories or a video-track report establish the scope. Books, software, games and audio-only content remain excluded; index pages do not open the sidebar.

Open the article while logged in and click JSpider. The extension reads the article's MediaInfo/AVInaptic report, including raw BBCode and closed spoilers. Direct Filestore/Terabytez links, RAR passwords and IMDb references are extracted only from the article body. TV technical data describe a sample episode.

JSpider uses the site's internal search for the current title only. It checks title aliases or matching IMDb IDs, year, media kind and seasons before including another version. It reads at most three result pages and twenty candidate articles, with three concurrent article requests. Failed discovery keeps the current article usable and shows a warning. If a TV season cannot be identified, only the current article is offered. This describes the single-article path. Oltre il Paradiso also has a provider in the separate [Global Search](global-search.md) flow.

On the inspected pages no thanks operation is required. **Conferma le versioni selezionate** validates already readable links locally. The adapter performs GET requests only.

Some releases provide only containers. Keeplinks has an [experimental manual CAPTCHA flow on the selected version](keeplinks.md), independent of the local bridge. Filecrypt has an [experimental original-page verification and local link extraction flow](filecrypt.md). Containers are not archive links, and the version cannot be submitted until direct links for a supported host are available. Report data remain visible for comparison.

The parser recognizes Italian MediaInfo labels `Dimensione` and `Dimensione della traccia`, keeping file, video and audio sizes separate. Italian dot thousands separators in MiB/MB quantities are supported, for example `1.024MiB` = 1 GiB. When a DVD report describes a single VOB, the displayed size and duration belong to that file, not to the whole disc.

## Video-only search

Global Search and sidebar related-edition discovery share `src/sites/oltreilparadiso/search.config.json`. Requests use advanced title-only search with repeated `catlist[]` video category parameters: movies and documentaries, series and docuseries, TV programs, theatre, animation, concerts, music videos and sport. Books, ebooks, games, software and audio-only music no longer occupy the result pages read by JSpider.

Category IDs come from the site's native search form and include video subcategories. The filter remains on every result page, with 12 results per page. Subsequent title, year, media-kind and season checks remain active. Other sites retain their own parameters.

## Domain changes

The primary domain is `https://oltreilparadiso.dad`; global searches start there. The previous `.tel`, `.link` and `.fans` domains remain explicitly allowed aliases for existing links. Reload the extension and site pages after this change to apply the updated Chromium permissions.

The exact allowed origins and Chromium match patterns are centralized in the `oltreilparadiso` entry of `src/sites/catalog.json`. The adapter and toolbar routing use the same definition; article keys use `oltreilparadiso:<article-id>`, independently of the hostname.

When the site moves, update that catalog entry, run `npm run verify`, and reload the extension. Requests use the article's current allowed origin. New origins are not trusted automatically. The separate development bridge has its own `allowedOrigins` configuration.
