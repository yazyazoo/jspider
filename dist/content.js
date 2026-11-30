"use strict";
(() => {
  // src/sites/catalog.json
  var catalog_default = [
    {
      siteId: "titanhd",
      siteName: "TitanHD",
      origins: [
        "https://titanhd.space"
      ],
      articleMatches: [
        "https://titanhd.space/catalogo/*"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    },
    {
      siteId: "laforestaincantata",
      siteName: "La Foresta Incantata",
      origins: [
        "https://laforestaincantata.me"
      ],
      articleMatches: [
        "https://laforestaincantata.me/index.php*"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    },
    {
      siteId: "ddlitalia",
      siteName: "DDLItalia",
      origins: [
        "https://www.ddlitalia.biz"
      ],
      articleMatches: [
        "https://www.ddlitalia.biz/*.html"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    },
    {
      siteId: "oltreilparadiso",
      siteName: "Oltre il Paradiso",
      origins: [
        "https://oltreilparadiso.fans"
      ],
      articleMatches: [
        "https://oltreilparadiso.fans/*.html"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    },
    {
      siteId: "clubnews",
      siteName: "ClubNews",
      origins: [
        "https://clubnews.biz",
        "https://www.clubnews.biz"
      ],
      articleMatches: [
        "https://clubnews.biz/*.html",
        "https://clubnews.biz/index.php*",
        "https://www.clubnews.biz/*.html",
        "https://www.clubnews.biz/index.php*"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    },
    {
      siteId: "ctrlhits",
      siteName: "CtrlHits",
      origins: [
        "https://ctrlhits.online"
      ],
      articleMatches: [
        "https://ctrlhits.online/*.html",
        "https://ctrlhits.online/index.php*"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    },
    {
      siteId: "mondowarezz",
      siteName: "MondoWarezz",
      origins: [
        "https://mondowarezz.cz"
      ],
      articleMatches: [
        "https://mondowarezz.cz/*.html",
        "https://mondowarezz.cz/index.php*"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    },
    {
      siteId: "lostplanet",
      siteName: "LostPlanet",
      origins: [
        "https://lostplanet.online"
      ],
      articleMatches: [
        "https://lostplanet.online/*.html",
        "https://lostplanet.online/index.php*"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    },
    {
      siteId: "hditaliabits",
      siteName: "HDItaliaBits",
      origins: [
        "https://hditaliabits.online"
      ],
      articleMatches: [
        "https://hditaliabits.online/*.html",
        "https://hditaliabits.online/index.php*"
      ],
      searchMatches: [],
      capabilities: {
        article: true,
        search: false
      }
    }
  ];

  // src/sites/catalog.ts
  var siteDefinitions = catalog_default;
  function requireSiteDefinition(siteId) {
    const definition9 = siteDefinitions.find((candidate) => candidate.siteId === siteId);
    if (!definition9) throw new Error(`Unknown site definition: ${siteId}`);
    return definition9;
  }

  // src/domain/release-identity.ts
  var clean = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
  var normalize = (value) => clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  function identityFromLabel(raw, mediaKind, body = "", imdbId = "") {
    const title = clean(raw.split(/\s*[-–—:]?\s*stagion[ei]\b|\s*\((?:19|20)\d{2}|\s+\bS\d{1,2}(?:E\d+)?\b/i)[0]).replace(/\s*[-–—:]\s*$/, "");
    const year = raw.match(/\((19\d{2}|20\d{2})\b/)?.[1] ?? "";
    const seasonText = raw.match(/\bstagion[ei]\s+(\d+(?:\s*(?:[-–,/&+]|\be\b)\s*\d+)*)/i)?.[1] ?? raw.match(/\bS(\d{1,2})(?:E\d+)?\b/i)?.[1] ?? "";
    let seasons = seasonText.match(/\d+/g)?.map(Number) ?? [];
    if (seasons.length === 2 && /[-–]/.test(seasonText) && seasons[1] > seasons[0] && seasons[1] - seasons[0] < 100) {
      seasons = Array.from({ length: seasons[1] - seasons[0] + 1 }, (_, n) => seasons[0] + n);
    }
    seasons = [...new Set(seasons)].sort((a, b) => a - b);
    const aliases = [title];
    const intro = body.split(/^\s*(?:General|Generale)\s*$|\[\s*(?:Info sul file|About file)\s*\]/im)[0] ?? "";
    for (const line of intro.split("\n")) {
      const alias = line.match(/^\s*Titolo(?:\s+(?:originale|italiano))?\s*:\s*(.+)$/i)?.[1];
      if (alias) aliases.push(alias);
    }
    return { title, year, mediaKind, seasons, aliases: [...new Set(aliases.map(normalize).filter(Boolean))], imdbId };
  }
  function sameScope(left, right) {
    return Boolean(left.title && right.title && left.year && left.year === right.year && left.mediaKind === right.mediaKind && left.seasons.join(",") === right.seasons.join(","));
  }
  function sameIdentity(left, right) {
    if (!sameScope(left, right) || left.imdbId && right.imdbId && left.imdbId !== right.imdbId) return false;
    return Boolean(left.imdbId && left.imdbId === right.imdbId) || left.aliases.some((alias) => right.aliases.includes(alias));
  }
  function potentialMatch(left, right) {
    return sameScope(left, right) && left.aliases.some((a) => right.aliases.some((b) => a === b || a.startsWith(b + " ") || b.startsWith(a + " ")));
  }

  // src/sites/video-scope.config.json
  var video_scope_config_default = {
    nonVideoPaths: [
      "/software/",
      "/sezione-software/",
      "/software-",
      "/audio-software/",
      "/audio-software-samples/",
      "/video-software/",
      "/libri/",
      "/libreria/",
      "/ebooks/",
      "/e-books/",
      "/ebook/",
      "/fumetti/",
      "/manga/",
      "/riviste/",
      "/audiolibri/",
      "/audiobook/",
      "/giochi/",
      "/sezione-giochi/",
      "/giochi-",
      "/videogiochi/",
      "/games/",
      "/admin/",
      "/account/",
      "/login/",
      "/logout/"
    ]
  };

  // src/sites/video-scope.ts
  var isNonVideoPath = (path) => video_scope_config_default.nonVideoPaths.some((prefix) => path.toLowerCase().startsWith(prefix));
  var hasVideoReport = (text) => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(text);
  var isEpisodicTitle = (label) => identityFromLabel(label, "tv").seasons.length > 0 || /\b(?:docuserie|miniserie|serie\s*tv|programmi?\s*tv)\b/i.test(label);
  var hasVideoReleaseHint = (label) => /\.(?:mkv|mp4|avi|m2ts|ts|vob|webm)\b|\b(?:web[ .-]?dl|web[ .-]?rip|blu[ .-]?ray|b[dr]rip|dvd(?:rip|scr|[ -]?[59])?|hdtv|pdtv|vhsrip|remux|untouched|[xh][ .-]?26[45]|hevc|xvid|divx|(?:360|480|540|576|720|1080|1440|2160)[pi]|4k|full\s*hd)\b/i.test(label);
  function videoMediaKind(label, preferred, knownVideo, report) {
    if (!knownVideo && !report) throw new Error("Categoria o contenuto non video: libri, software e contenuti solo audio non sono supportati.");
    return isEpisodicTitle(label) ? "tv" : preferred ?? "movie";
  }

  // src/sites/dle/urls.ts
  function createUrlPolicy(definition9, profile) {
    const canonicalOrigin = definition9.origins[0];
    const hosts = definition9.origins.map((origin) => new URL(origin).hostname);
    const excluded = (path) => isNonVideoPath(path) || profile.excludedPaths.some((prefix) => path.includes(prefix));
    const kind = (path) => {
      if (excluded(path)) return null;
      if (profile.tvPaths.some((prefix) => path.startsWith(prefix))) return "tv";
      if (profile.moviePaths.some((prefix) => path.startsWith(prefix))) return "movie";
      return null;
    };
    function checked(value, legacy = false) {
      const url = new URL(value);
      if (url.protocol !== "https:" && !(legacy && url.protocol === "http:") || url.username || url.password || url.port || !hosts.includes(url.hostname)) {
        throw new Error("Origine " + definition9.siteName + " non autorizzata.");
      }
      return url;
    }
    function id(value) {
      const url = new URL(value);
      return url.pathname.match(/\/([1-9]\d*)-[^/]+\.html$/i)?.[1] ?? (url.pathname === "/index.php" ? url.searchParams.get("newsid") : "") ?? "";
    }
    function normalize2(value, legacy = false) {
      const url = checked(value, legacy);
      if (url.pathname === "/index.php") {
        const ids = url.searchParams.getAll("newsid");
        if (ids.length !== 1 || !/^[1-9]\d*$/.test(ids[0]) || [...url.searchParams.keys()].some((key) => !["newsid", "utm_source", "utm_medium", "utm_campaign"].includes(key))) {
          throw new Error("Apri un articolo " + definition9.siteName + ".");
        }
        return canonicalOrigin + "/index.php?newsid=" + ids[0];
      }
      if (!id(value) || excluded(url.pathname)) {
        throw new Error("Apri un articolo video di " + definition9.siteName + ".");
      }
      return canonicalOrigin + url.pathname;
    }
    function mediaKind(document2, value, label = "", report = false) {
      const fromPath = kind(new URL(value).pathname);
      const categories = /* @__PURE__ */ new Set();
      const videoPath = (path) => (profile.videoPaths ?? []).some((prefix) => path.startsWith(prefix));
      let knownVideo = Boolean(fromPath) || videoPath(new URL(value).pathname);
      for (const anchor of document2.querySelectorAll(profile.categorySelector)) {
        try {
          const url = checked(new URL(anchor.getAttribute("href") ?? "", value).href, true);
          if (excluded(url.pathname)) throw new Error("category_excluded");
          knownVideo ||= videoPath(url.pathname);
          const match = kind(url.pathname);
          if (match) categories.add(match);
        } catch (reason) {
          if (reason instanceof Error && reason.message === "category_excluded") {
            throw new Error("Categoria non video: libri, software, giochi e audio non sono supportati.");
          }
        }
      }
      const preferred = fromPath ?? (categories.has("tv") ? "tv" : categories.has("movie") ? "movie" : null);
      return videoMediaKind(label, preferred, knownVideo || categories.size > 0, report);
    }
    return { normalize: normalize2, kind, id, checked, mediaKind, canonicalOrigin };
  }

  // src/domain/archive-links.ts
  var ARCHIVE_HOSTS = ["filestore.me", "terabytez.org"];
  function normalizeArchiveUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url = new URL(value);
      const knownHost = ARCHIVE_HOSTS.includes(url.hostname);
      const directArchive = /\.(?:rar|rev)$/i.test(url.pathname);
      const bareFileId = /^\/[a-z0-9]{12}\/?$/i.test(url.pathname) && !url.search && !url.hash;
      if (url.protocol !== "https:" || !knownHost || url.port || url.username || url.password) {
        return null;
      }
      return directArchive || bareFileId ? url.href : null;
    } catch {
      return null;
    }
  }

  // src/collectors/keeplinks/config.json
  var config_default = {
    origins: [
      "https://www.keeplinks.org",
      "https://keeplinks.org"
    ],
    matches: [
      "https://www.keeplinks.org/p*/*",
      "https://keeplinks.org/p*/*"
    ],
    containerPath: "^/p\\d{1,3}/[a-z0-9]{4,64}/?$",
    captchaPath: "/coolcaptcha/captcha.php",
    timeoutMs: 12e3,
    maxHtmlBytes: 2097152,
    maxImageBytes: 262144
  };

  // src/collectors/keeplinks/protocol.ts
  function normalizeKeeplinksUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url = new URL(value);
      if (!config_default.origins.includes(url.origin) || url.username || url.password || url.port || url.search || url.hash || !new RegExp(config_default.containerPath, "i").test(url.pathname)) return null;
      return config_default.origins[0] + url.pathname;
    } catch {
      return null;
    }
  }

  // src/collectors/filecrypt/config.json
  var config_default2 = {
    origins: [
      "https://filecrypt.cc",
      "https://www.filecrypt.cc",
      "https://filecrypt.co",
      "https://www.filecrypt.co",
      "https://filecrypt.to",
      "https://www.filecrypt.to"
    ],
    matches: [
      "https://filecrypt.cc/Container/*",
      "https://www.filecrypt.cc/Container/*",
      "https://filecrypt.co/Container/*",
      "https://www.filecrypt.co/Container/*",
      "https://filecrypt.to/Container/*",
      "https://www.filecrypt.to/Container/*"
    ],
    containerPath: "^/Container/[a-f0-9]{6,64}\\.html$",
    maxPayloadBytes: 2097152,
    maxLinks: 1e4,
    pollMs: 1500,
    sessionTimeoutMs: 3e5,
    readyTimeoutMs: 15e3
  };

  // src/collectors/filecrypt/protocol.ts
  function normalizeFilecryptUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url = new URL(value);
      if (!config_default2.origins.includes(url.origin) || url.username || url.password || url.port || !new RegExp(config_default2.containerPath, "i").test(url.pathname)) return null;
      return url.origin + url.pathname;
    } catch {
      return null;
    }
  }

  // src/collectors/registry.ts
  function resolveCollector(value) {
    const keeplinks = normalizeKeeplinksUrl(value);
    if (keeplinks) return { id: "keeplinks", label: "Keeplinks", url: keeplinks };
    const filecrypt = normalizeFilecryptUrl(value);
    return filecrypt ? { id: "filecrypt", label: "Filecrypt", url: filecrypt } : null;
  }
  function normalizeInteractiveCollectorUrl(value) {
    return resolveCollector(value)?.url ?? null;
  }

  // src/domain/technical.ts
  var RESOLUTION_PROFILES = [
    { maxWidth: 640, maxHeight: 360, resolution: 360 },
    { maxWidth: 864, maxHeight: 480, resolution: 480 },
    { maxWidth: 776, maxHeight: 592, resolution: 576 },
    { maxWidth: 960, maxHeight: 544, resolution: 540 },
    { maxWidth: 1024, maxHeight: 576, resolution: 576 },
    { maxWidth: 1332, maxHeight: 720, resolution: 720 },
    { maxWidth: 1998, maxHeight: 1080, resolution: 1080 },
    { maxWidth: 2664, maxHeight: 1440, resolution: 1440 },
    { maxWidth: 4096, maxHeight: 2160, resolution: 2160 }
  ];
  function resolutionFromDimensions(width, height) {
    if (width === null || height === null || width <= 0 || height <= 0) return null;
    return RESOLUTION_PROFILES.find(
      (profile) => width <= profile.maxWidth && height <= profile.maxHeight
    )?.resolution ?? null;
  }
  function parseQuantity(text, type, italianGrouping = false) {
    const match = String(text ?? "").match(
      /([\d][\d\s.,]*)\s*(kb\/s|Mb\/s|Gb\/s|b\/s|kbps|Mbps|Gbps|bps|GiB|MiB|GB|MB)\b/i
    );
    if (!match?.[1] || !match[2]) return null;
    const unit = match[2].toLowerCase().replace(/^(k|m|g)?bps$/, (_all, prefix) => `${prefix || ""}b/s`);
    let digits = match[1].replace(/\s/g, "");
    if (digits.includes(",")) digits = digits.replace(/\./g, "").replace(",", ".");
    else if ((type === "bitrate" && ["kb/s", "b/s"].includes(unit) || type === "bytes" && italianGrouping && ["mib", "mb"].includes(unit)) && /^\d{1,3}(?:\.\d{3})+$/.test(digits)) digits = digits.replace(/\./g, "");
    const value = Number(digits);
    const units = type === "bytes" ? { gib: 1024 ** 3, mib: 1024 ** 2, gb: 1e9, mb: 1e6 } : { "b/s": 1, "kb/s": 1e3, "mb/s": 1e6, "gb/s": 1e9 };
    const multiplier = units[unit];
    return value > 0 && multiplier ? value * multiplier : null;
  }
  function parseDuration(text) {
    let total = 0;
    const pattern = /(\d+(?:[.,]\d+)?)\s*(hours?|ore|ora|h|o|minut[oi]|minutes?|min|m|second[oi]|seconds?|sec|s)(?=\s|\d|$)/gi;
    for (const match of String(text ?? "").matchAll(pattern)) {
      const amount = Number(match[1]?.replace(",", "."));
      const unit = match[2]?.toLowerCase() ?? "";
      total += amount * (/^(?:h|o)/.test(unit) ? 3600 : /^m/.test(unit) ? 60 : 1);
    }
    return total || null;
  }
  function classifySource(label) {
    if (/\b(?:untouched|remux|bdremux)\b/i.test(label)) return "untouched";
    if (/\bweb[ .-]?dl\b/i.test(label)) return "source";
    if (/\b(?:re-?encode|encode|codifica|web-?rip|bd-?rip|br-?rip|x264|x265)\b/i.test(label)) return "encode";
    return "unknown";
  }
  function parseTechnicalReport(report, label = "", summary = "") {
    const sections = { general: {}, video: {} };
    let section = "general";
    const italianReport = /^\s*Generale\s*$/im.test(String(report ?? ""));
    const aliases = {
      formato: "format",
      dimensione: "file size",
      "dimensione file": "file size",
      durata: "duration",
      "bitrate totale": "overall bit rate",
      bitrate: "bit rate",
      "bitrate nominale": "nominal bit rate",
      larghezza: "width",
      altezza: "height",
      "profondit\xE0 bit": "bit depth",
      "dimensione traccia": "stream size",
      "dimensione della traccia": "stream size",
      "frequenza fotogrammi": "frame rate",
      "formato hdr": "hdr format"
    };
    for (const line of String(report ?? "").split(/\r?\n/)) {
      const heading = line.trim();
      if (/^Video(?: #\d+)?$/i.test(heading)) {
        section = "video";
        continue;
      }
      if (/^(?:General|Generale)$/i.test(heading)) {
        section = "general";
        continue;
      }
      if (/^(?:Audio|Text|Testo|Menu|Image|Immagine|Other|Altro)(?: #\d+)?$/i.test(heading)) {
        section = "other";
        continue;
      }
      const pair = line.match(/^\s*([^:]+?)\s*:\s*(.+)$/);
      if (pair?.[1] && pair[2] && section !== "other") {
        const key = pair[1].trim().toLowerCase();
        sections[section][aliases[key] ?? key] = pair[2].trim();
      }
    }
    const general = sections.general;
    const video = sections.video;
    const hint = `${video.format ?? ""} ${label} ${summary}`;
    const codec = /\b(?:HEVC|H[. ]?265|x265)\b/i.test(hint) ? "HEVC" : /\b(?:AVC|H[. ]?264|x264)\b/i.test(hint) ? "H264" : /\bAV1\b/i.test(hint) ? "AV1" : "";
    const depth = String(video["bit depth"] ?? summary).match(/\b(8|10|12)\s*bits?\b/i);
    const width = Number((video.width ?? "").replace(/\D/g, "")) || null;
    const height = Number((video.height ?? "").replace(/\D/g, "")) || null;
    const namedResolution = Number(label.match(/\b(2160|1080|720|576|480)p\b/i)?.[1]);
    const resolution = resolutionFromDimensions(width, height) ?? namedResolution ?? (/\b4K\b/i.test(label) ? 2160 : null);
    const videoBytes = parseQuantity(video["stream size"], "bytes", italianReport);
    const duration = parseDuration(video.duration ?? general.duration);
    const explicitVideoBitrate = parseQuantity(video["bit rate"] ?? video["nominal bit rate"], "bitrate") ?? parseQuantity(summary, "bitrate");
    const videoBitrate = explicitVideoBitrate ?? (videoBytes !== null && duration !== null ? videoBytes * 8 / duration : null);
    const totalBytes = parseQuantity(general["file size"], "bytes", italianReport);
    const overallBitrate = parseQuantity(general["overall bit rate"], "bitrate") ?? (totalBytes !== null && duration !== null ? totalBytes * 8 / duration : null);
    const hdrHint = [video["hdr format"], label, summary].filter(Boolean).join(" ");
    const hdr = [
      /Dolby Vision|\bDV\b/i.test(hdrHint) ? "DV" : "",
      /HDR10\+|HDR10 Plus/i.test(hdrHint) ? "HDR10+" : "",
      /\bHDR10\b/i.test(hdrHint) ? "HDR10" : "",
      /\bHLG\b/i.test(hdrHint) ? "HLG" : ""
    ].filter(Boolean).join(" / ") || (/\bHDR\b/i.test(hdrHint) ? "HDR" : /\bSDR\b/i.test(hdrHint) ? "SDR" : "");
    const sourceFamily = /blu[ .-]?ray|bdremux|bdrip|br-?rip/i.test(label) ? "bluray" : /\bweb[ .-]?(?:dl|rip)\b/i.test(label) ? "web" : "";
    const provider = /\b(?:AMZN|Amazon)\b/i.test(label) ? "amazon" : /\b(?:Netflix|NF)\b/i.test(label) ? "netflix" : /\b(?:iTunes|iT[ .-]WEB)\b/i.test(label) ? "itunes" : /\b(?:Movies Anywhere|MA[ .-]WEB)\b/i.test(label) ? "movies-anywhere" : /\b(?:DSNP|Disney)\b/i.test(label) ? "disney" : /\b(?:ATVP|Apple TV)\b/i.test(label) ? "apple" : "";
    const fpsMatch = video["frame rate"]?.match(/\d+(?:[.,]\d+)?/);
    return {
      codec,
      bitDepth: depth?.[1] ? Number(depth[1]) : null,
      resolution,
      width,
      height,
      videoBitrate,
      overallBitrate,
      videoBytes,
      totalBytes,
      duration,
      fps: fpsMatch?.[0] ? Number(fpsMatch[0].replace(",", ".")) : null,
      hdr,
      category: classifySource(label),
      sourceFamily,
      provider,
      bitrateEstimated: explicitVideoBitrate === null && videoBitrate !== null
    };
  }

  // src/domain/text-report.ts
  function domText(node) {
    if (!node) return "";
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? "";
    const element = node;
    if (/^(?:SCRIPT|STYLE|NOSCRIPT)$/.test(element.nodeName)) return "";
    if (element.nodeName === "BR") return "\n";
    const value = [...node.childNodes].map(domText).join("");
    return /^(?:DIV|P|PRE|LI|TR|SECTION|ARTICLE|H[1-6])$/.test(element.nodeName) ? `
${value}
` : value;
  }
  function bytes(value) {
    const match = String(value ?? "").match(/([\d][\d\s.,]*)\s*bytes\b/i);
    return match?.[1] ? Number(match[1].replace(/\D/g, "")) || null : null;
  }
  function seconds(value) {
    const text = String(value ?? "");
    const explicit = text.match(/\(([\d.,]+)\s*s\)/i);
    const clock = text.match(/\b(\d{1,3}):(\d{2}):(\d{2}(?:[.,]\d+)?)\b/);
    if (explicit?.[1]) return Number(explicit[1].replace(",", ".")) || null;
    return clock?.[1] && clock[2] && clock[3] ? Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3].replace(",", ".")) : null;
  }
  function parseTextReport(report, label) {
    const hint = /\bVU\b/i.test(label) ? `${label} untouched` : label;
    const base = parseTechnicalReport(report, hint);
    if (!/\[\s*(?:Info sul file|About file|Traccia video|Video track)\s*\]/i.test(report)) {
      return base;
    }
    const sections = {
      general: {},
      video: {},
      relevant: {}
    };
    let current = "general";
    for (const line of report.split(/\r?\n/)) {
      const header = line.match(/^\s*\[\s*(.*?)\s*\]\s*$/);
      if (header?.[1]) {
        current = /^(?:Info sul file|About file|Info generiche|Generic infos)$/i.test(header[1]) ? "general" : /^(?:Traccia video|Video track)$/i.test(header[1]) ? "video" : /^(?:Dati rilevanti|Relevant data)$/i.test(header[1]) ? "relevant" : "other";
        continue;
      }
      const pair = line.match(/^\s*([^:]+?)\s*:\s*(.+)$/);
      if (pair?.[1] && pair[2] && current !== "other") sections[current][pair[1].trim().toLowerCase()] = pair[2].trim();
    }
    const general = sections.general;
    const video = sections.video;
    const relevant = sections.relevant;
    const duration = seconds(general.durata ?? general.duration) ?? seconds(video.durata ?? video["duration (bs)"]);
    const videoBytes = bytes(video["dimensione stream"] ?? video["stream size"]);
    const totalBytes = bytes(general.dimensione ?? general.size);
    const explicitVideoBitrate = parseQuantity(video["bitrate (bs)"] ?? video.bitrate, "bitrate");
    const resolutionText = String(video.risoluzione ?? video.resolution ?? relevant.risoluzione ?? relevant.resolution ?? "");
    const resolutionMatch = resolutionText.match(/(\d+)\s*x\s*(\d+)/i);
    const width = resolutionMatch?.[1] ? Number(resolutionMatch[1]) : null;
    const height = resolutionMatch?.[2] ? Number(resolutionMatch[2]) : null;
    const codec = parseTechnicalReport("", String(video["codec id"] ?? "")).codec || base.codec;
    const fpsMatch = String(video.framerate ?? "").match(/\d+(?:[.,]\d+)?/);
    return {
      ...base,
      codec,
      width,
      height,
      resolution: resolutionFromDimensions(width, height) ?? base.resolution,
      duration,
      totalBytes,
      videoBytes,
      videoBitrate: explicitVideoBitrate ?? (videoBytes !== null && duration !== null ? videoBytes * 8 / duration : null),
      bitrateEstimated: explicitVideoBitrate === null && videoBytes !== null && duration !== null,
      overallBitrate: totalBytes !== null && duration !== null ? totalBytes * 8 / duration : null,
      fps: fpsMatch?.[0] ? Number(fpsMatch[0].replace(",", ".")) : null
    };
  }

  // src/sites/dle/read.ts
  var clean2 = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
  function parseDleArticle(document2, value, definition9, profile) {
    const policy = createUrlPolicy(definition9, profile);
    let sourceUrl = policy.normalize(value);
    const id = policy.id(sourceUrl);
    const canonical = document2.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? document2.querySelector('meta[property="og:url"]')?.getAttribute("content");
    if (canonical) {
      let target;
      try {
        target = policy.normalize(new URL(canonical, value).href, true);
      } catch {
      }
      if (target) {
        if (policy.id(target) !== id) throw new Error("L\u2019articolo restituito non corrisponde alla scheda richiesta.");
        sourceUrl = target;
      }
    }
    const label = clean2(document2.querySelector(profile.titleSelector)?.textContent);
    const body = document2.querySelector(profile.bodySelector);
    if (!body || !label) throw new Error("Articolo " + definition9.siteName + " non leggibile: verifica pagina e accesso.");
    const text = domText(body);
    const mediaKind = policy.mediaKind(document2, sourceUrl, label, hasVideoReport(text));
    const urlValues = [text, ...[...body.querySelectorAll("a[href],textarea,input[value]")].map((element) => element.getAttribute("href") ?? ("value" in element ? String(element.value) : ""))];
    const urls2 = [...new Set(urlValues.flatMap((value2) => value2.match(/https?:\/\/[^\s<>"']+/gi) ?? []).map((value2) => value2.replace(/[),.;]+$/, "")))];
    const imdbId = urls2.flatMap((value2) => {
      try {
        const url = new URL(value2);
        return /^(?:www\.)?imdb\.com$/i.test(url.hostname) ? url.pathname.match(/^\/title\/(tt\d+)(?:\/|$)/)?.[1] ?? [] : [];
      } catch {
        return [];
      }
    })[0] ?? "";
    const identity3 = identityFromLabel(label, mediaKind, text, imdbId);
    const reports = [...body.querySelectorAll(".text_spoiler,pre,code")].filter((node) => node.id !== "thanks").map(domText).filter((value2) => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(value2));
    const report = reports[0] ?? "";
    const technical = parseTextReport(report, label);
    const warnings = report ? [] : ["MediaInfo assente o incompleto per questa versione."];
    if (reports.length > 1) warnings.push("Pi\xF9 report nello stesso articolo: dati tecnici del primo come riferimento.");
    const locked = Boolean(document2.querySelector(profile.thanksSelector)) || /(?:testo nascosto.{0,80}ringrazi|per vedere i links.{0,80}ringrazi|necessario ringraziare)/i.test(text);
    const links = [...new Set(urls2.map(normalizeArchiveUrl).filter((url) => url !== null))];
    const collectors = [...new Set(urls2.map(normalizeInteractiveCollectorUrl).filter((url) => url !== null))];
    const unsupportedCollectors = urls2.filter((value2) => {
      try {
        return /(?:^|\.)(?:filecrypt\.(?:cc|co|to)|keeplinks\.[a-z]+|lficrypt\.[a-z]+)$/i.test(new URL(value2).hostname) && !normalizeInteractiveCollectorUrl(value2);
      } catch {
        return false;
      }
    });
    const password2 = clean2(text.match(/^\s*(?:password(?:\s+(?:rar|archivio|archivi|estrazione))?|psw)\s*:\s*([^\r\n]+)$/im)?.[1] ?? "");
    const variant = {
      key: definition9.siteId + ":" + id,
      articleId: id,
      articleUrl: sourceUrl,
      packageName: label,
      password: password2,
      links,
      linksLoaded: !locked,
      locked,
      technical,
      collectors,
      unsupportedCollectors,
      ...mediaKind === "tv" ? { technicalSample: true } : {},
      ...mediaKind === "tv" && identity3.seasons.length === 1 ? { season: identity3.seasons[0] } : {},
      ...!locked && !links.length && (collectors.length || unsupportedCollectors.length) ? {
        linkError: collectors.length ? "Link protetti: sblocca " + [...new Set(collectors.map((url) => resolveCollector(url).label))].join("/") + " nella versione selezionata." : "Contenitore non supportato: servono link diretti Filestore o Terabytez."
      } : {}
    };
    return { identity: identity3, snapshot: {
      siteId: definition9.siteId,
      siteName: definition9.siteName,
      sourceUrl,
      title: identity3.title,
      year: identity3.year,
      mediaKind,
      imdbId,
      variants: [variant],
      supportsThanks: true,
      thanksMode: "selection",
      warnings
    } };
  }

  // src/sites/dle/config.json
  var config_default3 = {
    maxRelated: 20,
    concurrency: 3,
    timeoutMs: 3e4,
    thanksEndpoint: "/engine/ajax/thanks.php",
    maxSearchPages: 2,
    searchPageSize: 15
  };

  // src/sites/dle/network.ts
  function createDleClient(document2, value, definition9, profile, reader = parseDleArticle) {
    const policy = createUrlPolicy(definition9, profile);
    const origin = policy.checked(value).origin;
    const parser = document2.defaultView?.DOMParser ?? globalThis.DOMParser;
    async function request(value2, init = {}) {
      const canonical = new URL(value2);
      if (canonical.origin !== policy.canonicalOrigin) throw new Error("Destinazione del sito non autorizzata.");
      const target = new URL(canonical.pathname + canonical.search, origin).href;
      const fetcher = document2.defaultView?.fetch?.bind(document2.defaultView) ?? ((url, options) => globalThis.fetch(url, options));
      const response = await fetcher(target, {
        ...init,
        method: init.method ?? "GET",
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(config_default3.timeoutMs)
      });
      if (!response.ok) throw new Error(definition9.siteName + " non disponibile (HTTP " + response.status + ").");
      if (response.redirected || response.url && new URL(response.url).origin !== origin) throw new Error("Redirect del sito non autorizzato.");
      return response.text();
    }
    const readDocument4 = async (url) => new parser().parseFromString(await request(url), "text/html");
    const read = async (url) => {
      const target = policy.normalize(url);
      return reader(await readDocument4(target), target, definition9, profile);
    };
    return { request, read, readDocument: readDocument4 };
  }

  // src/sites/dle/article.ts
  function createDleAdapter(definition9, profile, reader = parseDleArticle) {
    const policy = createUrlPolicy(definition9, profile);
    const states4 = /* @__PURE__ */ new WeakMap();
    const revisions2 = /* @__PURE__ */ new WeakMap();
    const fingerprint = (document2) => [profile.titleSelector, profile.bodySelector, profile.categorySelector].map((selector) => [...document2.querySelectorAll(selector)].map((node) => node.innerHTML).join("\n")).join("\n");
    const snapshot = (state) => ({
      ...state.primary.snapshot,
      variants: [...state.pages.values()].flatMap((page) => page.snapshot.variants),
      warnings: [.../* @__PURE__ */ new Set([...state.warnings, ...[...state.pages.values()].flatMap((page) => page.snapshot.warnings ?? [])])]
    });
    function stateFor(document2, value) {
      const url = policy.normalize(value);
      const old = states4.get(document2);
      if (old && old.fingerprint === fingerprint(document2) && policy.id(old.primary.snapshot.sourceUrl) === policy.id(url)) return old;
      const primary = reader(document2, value, definition9, profile);
      return { primary, pages: /* @__PURE__ */ new Map([[primary.snapshot.sourceUrl, primary]]), fingerprint: fingerprint(document2), warnings: [] };
    }
    function readPage5(document2, value) {
      return snapshot(stateFor(document2, value));
    }
    async function loadPage4(document2, value) {
      const state = stateFor(document2, value);
      const revision = (revisions2.get(document2) ?? 0) + 1;
      revisions2.set(document2, revision);
      const primary = state.primary;
      const targets = /* @__PURE__ */ new Map();
      const canDiscover = primary.identity.year && (primary.identity.mediaKind !== "tv" || primary.identity.seasons.length);
      function collect(document3, selector) {
        for (const anchor of document3.querySelectorAll(selector)) {
          try {
            const target = policy.normalize(new URL(anchor.getAttribute("href") ?? "", value).href, true);
            const id = policy.id(target);
            if (id === primary.snapshot.variants[0].articleId) continue;
            const label = anchor.querySelector(".relatedtitle")?.textContent ?? anchor.querySelector("img[alt]")?.getAttribute("alt") ?? anchor.textContent ?? "";
            const kind = isEpisodicTitle(label) ? "tv" : policy.kind(new URL(target).pathname) ?? primary.identity.mediaKind;
            if (potentialMatch(primary.identity, identityFromLabel(label.trim(), kind))) targets.set(id, target);
          } catch {
          }
        }
      }
      if (canDiscover) collect(document2, profile.relatedSelector);
      else state.warnings.push("Altre codifiche non aggregate: anno o stagione non identificati.");
      const client3 = createDleClient(document2, value, definition9, profile, reader);
      if (canDiscover && !targets.size && profile.searchResultSelector) {
        let pages2 = 1;
        for (let page = 1; page <= Math.min(pages2, config_default3.maxSearchPages); page++) {
          const url = new URL("/index.php", policy.canonicalOrigin);
          url.search = new URLSearchParams({
            do: "search",
            subaction: "search",
            story: primary.identity.title,
            titleonly: "3",
            full_search: "1",
            all_word_seach: "1",
            search_start: String(page),
            result_from: String((page - 1) * config_default3.searchPageSize + 1)
          }).toString();
          try {
            const results2 = await client3.readDocument(url.href);
            collect(results2, profile.searchResultSelector);
            for (const control of results2.querySelectorAll("[onclick]")) {
              const number = Number(control.getAttribute("onclick")?.match(/\blist_submit\(\s*(\d+)\s*\)/)?.[1]);
              if (Number.isInteger(number) && number > pages2) pages2 = number;
            }
            if (targets.size >= config_default3.maxRelated) break;
          } catch (reason) {
            state.warnings.push("Ricerca codifiche del titolo non disponibile: " + (reason instanceof Error ? reason.message : "errore"));
            break;
          }
        }
        if (pages2 > config_default3.maxSearchPages) state.warnings.push("Ricerca codifiche limitata a " + config_default3.maxSearchPages + " pagine.");
      }
      if (targets.size > config_default3.maxRelated) state.warnings.push("Lettura limitata a " + config_default3.maxRelated + " codifiche dello stesso titolo.");
      const selected = [...targets.values()].slice(0, config_default3.maxRelated);
      const results = new Array(selected.length);
      let next = 0;
      async function worker() {
        while (next < selected.length) {
          const index = next++;
          try {
            const page = await client3.read(selected[index]);
            if (sameIdentity(primary.identity, page.identity)) results[index] = page;
          } catch (reason) {
            state.warnings.push("Codifica collegata non letta: " + (reason instanceof Error ? reason.message : "errore"));
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(config_default3.concurrency, selected.length) }, worker));
      if (revisions2.get(document2) !== revision || fingerprint(document2) !== state.fingerprint) return readPage5(document2, value);
      const pages = /* @__PURE__ */ new Map([[primary.snapshot.sourceUrl, primary]]);
      for (const page of results) if (page) pages.set(page.snapshot.sourceUrl, page);
      const updated = { ...state, pages };
      states4.set(document2, updated);
      return snapshot(updated);
    }
    async function thankSelected4(document2, value, variantKeys) {
      const state = stateFor(document2, value);
      const selected = [...new Set(variantKeys)];
      const variants = snapshot(state).variants;
      if (!selected.length || selected.some((key) => !variants.some((variant) => variant.key === key))) {
        throw new Error("Seleziona versioni disponibili prima di ringraziare.");
      }
      const revision = (revisions2.get(document2) ?? 0) + 1;
      revisions2.set(document2, revision);
      const client3 = createDleClient(document2, value, definition9, profile, reader);
      const thanked = [], already = [], failed = [];
      const groups = /* @__PURE__ */ new Map();
      for (const key of selected) {
        const url = variants.find((variant) => variant.key === key).articleUrl;
        groups.set(url, [...groups.get(url) ?? [], key]);
      }
      const remember = (page) => {
        state.pages.set(page.snapshot.sourceUrl, page);
        if (page.snapshot.sourceUrl === state.primary.snapshot.sourceUrl) state.primary = page;
      };
      for (const [articleUrl, keys] of groups) {
        const variant = variants.find((variant2) => variant2.key === keys[0]);
        try {
          let page = await client3.read(articleUrl);
          if (!sameIdentity(state.primary.identity, page.identity)) throw new Error("Titolo, anno o stagione cambiati: aggiorna JSpider.");
          if (fingerprint(document2) !== state.fingerprint) throw new Error("Articolo modificato: aggiorna JSpider.");
          remember(page);
          const selectedVariants = () => keys.map((key) => {
            const fresh = page.snapshot.variants.find((variant2) => variant2.key === key);
            if (!fresh) throw new Error("Versione non pi\xF9 disponibile: aggiorna JSpider.");
            return fresh;
          });
          const locked = selectedVariants().some((variant2) => variant2.locked);
          if (locked) {
            let postError;
            try {
              await client3.request(policy.canonicalOrigin + config_default3.thanksEndpoint, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
                body: new URLSearchParams({ thanks: "tanksForNews", news_id: variant.articleId }).toString()
              });
            } catch (reason) {
              postError = reason;
            }
            page = await client3.read(articleUrl);
            if (!sameIdentity(state.primary.identity, page.identity)) throw new Error("Titolo, anno o stagione cambiati: aggiorna JSpider.");
            remember(page);
            if (selectedVariants().some((variant2) => variant2.locked)) {
              throw postError ?? new Error("Ringraziamento non confermato da " + definition9.siteName + ".");
            }
          }
          (locked ? thanked : already).push(...keys);
        } catch (reason) {
          failed.push(...keys.map((key) => ({ key, error: reason instanceof Error ? reason.message : "Ringraziamento non riuscito." })));
        }
      }
      if (revisions2.get(document2) === revision && fingerprint(document2) === state.fingerprint) states4.set(document2, state);
      return { context: readPage5(document2, value), thanks: { thanked, already, failed } };
    }
    return {
      id: definition9.siteId,
      name: definition9.siteName,
      patterns: [...definition9.articleMatches],
      matches(value) {
        try {
          return Boolean(policy.normalize(value));
        } catch {
          return false;
        }
      },
      normalizeUrl: (value) => policy.normalize(value),
      readPage: readPage5,
      loadPage: loadPage4,
      thankSelected: thankSelected4
    };
  }

  // src/sites/hditaliabits/read.ts
  function parseHdiArticle(document2, value, definition9, profile) {
    const primary = parseDleArticle(document2, value, definition9, profile);
    const picker = document2.querySelector(profile.bodySelector)?.querySelector(".dl-picker");
    if (!picker) return primary;
    const articleId2 = primary.snapshot.variants[0].articleId;
    if (picker.getAttribute("data-dl-page") !== articleId2) throw new Error("Selettore versioni di un altro articolo.");
    const panels = [...picker.querySelectorAll(".dl-picker__detail[data-dl-quality]")];
    if (!panels.length) throw new Error("Versioni HDItaliaBits non leggibili.");
    const seen = /* @__PURE__ */ new Set();
    const warnings = [];
    const variants = panels.map((panel) => {
      const quality = panel.getAttribute("data-dl-quality")?.trim() ?? "";
      const seasonPanel = panel.closest(".dl-picker__season[data-dl-season]");
      const rawSeason = seasonPanel?.getAttribute("data-dl-season");
      const season = primary.snapshot.mediaKind === "tv" && rawSeason != null ? Number(rawSeason) : void 0;
      if (season !== void 0 && (!/^[0-9]+$/.test(rawSeason) || !Number.isSafeInteger(season))) {
        throw new Error("Stagione HDItaliaBits non valida.");
      }
      const suffix = (season === void 0 ? "" : "s" + season + ":") + quality;
      if (!quality || seen.has(suffix)) throw new Error("Identificatore versione HDItaliaBits ambiguo.");
      seen.add(suffix);
      const button = [...(seasonPanel ?? picker).querySelectorAll(".dl-picker__version[data-dl-quality]")].find((node) => node.getAttribute("data-dl-quality") === quality);
      const packageName = panel.getAttribute("data-dl-package")?.trim() || button?.getAttribute("title")?.trim();
      const label = button?.getAttribute("title")?.trim() || packageName;
      if (!label) throw new Error("Nome versione HDItaliaBits mancante.");
      const copy = document2.cloneNode(true);
      copy.querySelector(profile.titleSelector).textContent = label;
      copy.querySelector(profile.bodySelector).replaceChildren(panel.cloneNode(true));
      const parsed = parseDleArticle(copy, value, definition9, profile);
      warnings.push(...(parsed.snapshot.warnings ?? []).map((warning) => label + ": " + warning));
      return {
        ...parsed.snapshot.variants[0],
        packageName,
        key: definition9.siteId + ":" + articleId2 + ":" + suffix,
        ...season === void 0 ? {} : { season }
      };
    });
    return { identity: primary.identity, snapshot: { ...primary.snapshot, variants, warnings: [...new Set(warnings)] } };
  }

  // src/sites/hditaliabits/profile.json
  var profile_default = {
    titleSelector: ".short-item .short-head h1",
    bodySelector: ".short-item .full-text",
    relatedSelector: ".oq-item a[href]",
    thanksSelector: '#thx [onclick*="tanksForNews"], .dl-picker__locked [data-dl-action="thanks"]',
    categorySelector: ".short-item .short-bottom a[href]",
    moviePaths: [
      "/film/"
    ],
    tvPaths: [
      "/televisione-serie-tv/",
      "/televisione-serie-tv/programmi-tv/",
      "/programmi-tv/",
      "/docuserie/"
    ],
    excludedPaths: [],
    videoPaths: [
      "/anime-e-cartoon/",
      "/musica/video/",
      "/documentari/",
      "/sport/",
      "/anime/"
    ]
  };

  // src/sites/hditaliabits/module.ts
  var definition = requireSiteDefinition("hditaliabits");
  var hdiItaliaBitsModule = {
    definition,
    article: createDleAdapter(definition, profile_default, parseHdiArticle)
  };

  // src/sites/clubnews/profile.json
  var profile_default2 = {
    titleSelector: "#news-title",
    bodySelector: "#dle-content > .Dwrapper:first-child .entry-content",
    relatedSelector: "#dle-content .relate2 a[href], #dle-content > .Dwrapper:first-child .entry-content a[href]",
    thanksSelector: '#thx [onclick*="tanksForNews"]',
    categorySelector: "#dle-content > .Dwrapper:first-child .section_bg > a[href]",
    moviePaths: [
      "/film/",
      "/film-4k-uhd/",
      "/film-4k-uhd-video-untouched/",
      "/film-4k-uhd-bdrip-2160p/",
      "/film-bluray-full-hdr-4k/",
      "/sezione-film-hevc/",
      "/micro-hd-1080p/",
      "/micro-hd-720p/"
    ],
    tvPaths: [
      "/sezione-serie-tv/",
      "/serie-tv-hdtv/",
      "/serie-tv-hevc/",
      "/programmi-tv/"
    ],
    excludedPaths: [],
    searchResultSelector: "#dle-content h2.basetitle .titledefault > a[href]",
    videoPaths: [
      "/anime-cartoni-animati/",
      "/anime/",
      "/streaming/",
      "/documentari-sport/",
      "/sezione-musica-audiovideo/video-musicali/"
    ]
  };

  // src/sites/clubnews/module.ts
  var definition2 = requireSiteDefinition("clubnews");
  var clubNewsModule = {
    definition: definition2,
    article: createDleAdapter(definition2, profile_default2)
  };

  // src/sites/ctrlhits/profile.json
  var profile_default3 = {
    titleSelector: "#news-title",
    bodySelector: "#thx",
    relatedSelector: ".relate2 > li > a[href]",
    thanksSelector: ".thanksbtn[onclick]",
    categorySelector: ".postpadding > .desc a[href]",
    moviePaths: [
      "/films-sd/",
      "/films-hd/",
      "/films-uhd/"
    ],
    tvPaths: [
      "/serie-tv/"
    ],
    excludedPaths: [],
    videoPaths: [
      "/anime/",
      "/anime-hd/",
      "/anime-sd/",
      "/documentari/",
      "/documentari-sport-tv/",
      "/doc-sport-tv-dvd-sd/",
      "/doc-sport-tv-hd/",
      "/sport/",
      "/teatro/",
      "/teatro-dvdrip/",
      "/teatro-dvd/",
      "/concerti-video-hd/",
      "/concerti-video-dvd-sd/"
    ]
  };

  // src/sites/ctrlhits/module.ts
  var definition3 = requireSiteDefinition("ctrlhits");
  var ctrlHitsModule = {
    definition: definition3,
    article: createDleAdapter(definition3, profile_default3)
  };

  // src/sites/mondowarezz/profile.json
  var profile_default4 = {
    titleSelector: "#dle-content article.full .fone",
    bodySelector: "#dle-content article.full .locandina-short > #thx",
    relatedSelector: "#dle-content article.full ul.relate2 > li > a",
    thanksSelector: '#thx .push_button[onclick*="tanksForNews"]',
    categorySelector: "#dle-content article.full .mw-info a",
    moviePaths: [
      "/films/",
      "/films-uhd/"
    ],
    tvPaths: [
      "/serie-tv/",
      "/cartoni-anime/serie-animate/"
    ],
    excludedPaths: [],
    videoPaths: [
      "/cartoni-anime/",
      "/documentari-sport-tv/",
      "/documentari/",
      "/sport/",
      "/teatro/",
      "/musica/concerti-video-hd/",
      "/musica/concerti-video-dvd-sd/"
    ]
  };

  // src/sites/mondowarezz/module.ts
  var definition4 = requireSiteDefinition("mondowarezz");
  var mondowarezzModule = {
    definition: definition4,
    article: createDleAdapter(definition4, profile_default4)
  };

  // src/sites/lostplanet/profile.json
  var profile_default5 = {
    titleSelector: "#news-title",
    bodySelector: "#dle-content article.story.full .story_c",
    relatedSelector: "#dle-content .related a[href], #dle-content .relate2 a[href], article.story.full .story_c a[href]",
    thanksSelector: '#dle-content article.story.full #thx [onclick*="tanksForNews"]',
    categorySelector: "article.story.full .cat a[href]",
    moviePaths: [
      "/films-hd/",
      "/films-uhd/",
      "/films-sd/"
    ],
    tvPaths: [
      "/serie-tv/",
      "/programmi-tv/",
      "/docuserie/"
    ],
    excludedPaths: [],
    videoPaths: [
      "/musica/video-hd-sd/",
      "/documentari/",
      "/sport/",
      "/teatro/",
      "/documentari-sport-tv-hd/",
      "/documentari-sport-tv-sd/"
    ]
  };

  // src/sites/lostplanet/module.ts
  var definition5 = requireSiteDefinition("lostplanet");
  var lostPlanetModule = { definition: definition5, article: createDleAdapter(definition5, profile_default5) };

  // src/sites/oltreilparadiso/scope.json
  var scope_default = {
    moviePaths: [
      "/film/"
    ],
    tvPaths: [
      "/serie-tv/",
      "/programmi-tv-spettacoli/programmitv/",
      "/animazione-cartoon/serie-animate/"
    ],
    videoPaths: [
      "/programmi-tv-spettacoli/",
      "/animazione-cartoon/",
      "/musica-e-canzoni/concerti/",
      "/musica-e-canzoni/video-musicali/"
    ]
  };

  // src/sites/oltreilparadiso/urls.ts
  var definition6 = requireSiteDefinition("oltreilparadiso");
  function normalizeArticleUrl(value) {
    const url = new URL(value);
    if (!definition6.origins.includes(url.origin) || url.username || url.password || url.port || (isNonVideoPath(url.pathname) || !/^\/(?:[a-z0-9-]+\/)*[1-9]\d*-[a-z0-9][a-z0-9-]*\.html$/i.test(url.pathname))) {
      throw new Error("Apri una scheda video di Oltre il Paradiso.");
    }
    return url.origin + url.pathname;
  }
  function matchesArticleUrl(value) {
    try {
      return Boolean(normalizeArticleUrl(value));
    } catch {
      return false;
    }
  }
  function mediaKindHint(value, label) {
    return isEpisodicTitle(label) || scope_default.tvPaths.some((prefix) => new URL(value).pathname.startsWith(prefix)) ? "tv" : "movie";
  }
  function articleId(value) {
    return new URL(normalizeArticleUrl(value)).pathname.match(/\/(\d+)-[^/]+\.html$/)[1];
  }

  // src/sites/oltreilparadiso/read.ts
  var clean3 = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
  function plainText(node) {
    return domText(node).replace(/\[\/?(?:b|i|u)\]/gi, "").replace(/\[\/?(?:center|code|quote|spoiler)(?:[=\s][^\]]*)?\]/gi, "\n");
  }
  function parseArticle(document2, value) {
    const sourceUrl = normalizeArticleUrl(value);
    const article = document2.querySelector("article.page");
    const body = article?.querySelector(".page__text");
    const label = clean3(article?.querySelector(".page__header h1")?.textContent);
    if (!body || !label) throw new Error("Scheda non leggibile: verifica l\u2019accesso a Oltre il Paradiso.");
    const text = plainText(body);
    const urlValues = [text, ...[...body.querySelectorAll("a[href],textarea,input[value]")].map((element) => element.getAttribute("href") ?? ("value" in element ? String(element.value) : ""))];
    const urls2 = [...new Set(urlValues.flatMap((value2) => value2.match(/https?:\/\/[^\s<>"']+/gi) ?? []).map((value2) => value2.replace(/[),.;]+$/, "")))];
    const imdbId = urls2.flatMap((value2) => {
      try {
        const url = new URL(value2);
        return /^(?:www\.)?imdb\.com$/i.test(url.hostname) ? url.pathname.match(/^\/title\/(tt\d+)(?:\/|$)/)?.[1] ?? [] : [];
      } catch {
        return [];
      }
    })[0] ?? "";
    const path = new URL(sourceUrl).pathname;
    const preferred = scope_default.tvPaths.some((prefix) => path.startsWith(prefix)) ? "tv" : scope_default.moviePaths.some((prefix) => path.startsWith(prefix)) ? "movie" : null;
    const knownVideo = [...scope_default.moviePaths, ...scope_default.tvPaths, ...scope_default.videoPaths].some((prefix) => path.startsWith(prefix));
    const mediaKind = videoMediaKind(label, preferred, knownVideo, hasVideoReport(text));
    const identity3 = identityFromLabel(label, mediaKind, text, imdbId);
    const links = [...new Set(urls2.map(normalizeArchiveUrl).filter((url) => url !== null))];
    const containers = urls2.filter((value2) => {
      try {
        return /(?:^|\.)filecrypt\.(?:cc|co|to)$|(?:^|\.)keeplinks\.(?:org|co)$/i.test(new URL(value2).hostname);
      } catch {
        return false;
      }
    });
    const collectors = containers.map(normalizeInteractiveCollectorUrl).filter((url) => url !== null);
    const unsupportedCollectors = containers.filter((url) => !normalizeInteractiveCollectorUrl(url));
    const reports = [...body.querySelectorAll(".text_spoiler,pre,code")].map(plainText).filter((value2) => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(value2));
    const hasVideoSection = (value2) => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(value2);
    const report = reports[0] ?? (hasVideoSection(text) ? text : "");
    const technical = parseTextReport(report, label);
    if (!Number.isFinite(technical.resolution)) technical.resolution = null;
    const warnings = [];
    if (!report.trim() || technical.videoBitrate === null && technical.width === null) warnings.push("MediaInfo assente o incompleto per questa versione.");
    if (reports.length > 1) warnings.push("Pi\xF9 report nello stesso articolo: dati tecnici della prima versione come riferimento.");
    const id = articleId(sourceUrl);
    const passwordLabel = [...body.querySelectorAll("b,strong")].find((node) => /^(?:password(?:\s+(?:rar|archivio|archivi|estrazione))?|psw)\s*:\s*$/i.test(clean3(node.textContent)));
    let labelledPassword = "";
    for (let node = passwordLabel?.nextSibling; node; node = node.nextSibling) {
      if (/^(?:BR|DIV|P)$/.test(node.nodeName)) break;
      labelledPassword += plainText(node);
    }
    const password2 = clean3(labelledPassword) || text.match(/^\s*(?:password(?:\s+(?:rar|archivio|archivi|estrazione))?|psw)\s*:\s*([^\r\n]+)$/im)?.[1] || "";
    const variant = {
      key: definition6.siteId + ":" + id,
      articleId: id,
      articleUrl: sourceUrl,
      packageName: label,
      password: clean3(password2),
      links,
      linksLoaded: true,
      technical,
      collectors,
      unsupportedCollectors,
      ...mediaKind === "tv" ? { technicalSample: true } : {},
      ...mediaKind === "tv" && identity3.seasons.length === 1 ? { season: identity3.seasons[0] } : {},
      ...!links.length && containers.length ? {
        linkError: collectors.length ? "Link protetti: sblocca " + [...new Set(collectors.map((url) => resolveCollector(url).label))].join("/") + " nella versione selezionata." : "Filecrypt non supportato: servono link diretti Filestore o Terabytez."
      } : {}
    };
    return {
      identity: identity3,
      snapshot: {
        siteId: definition6.siteId,
        siteName: definition6.siteName,
        sourceUrl,
        title: identity3.title,
        year: identity3.year,
        mediaKind,
        imdbId,
        variants: [variant],
        supportsThanks: false,
        thanksMode: "validate-selection",
        warnings,
        thanksHint: "I link sono gi\xE0 leggibili. Questo pulsante conferma soltanto le versioni selezionate, senza scrivere sul sito."
      }
    };
  }

  // src/sites/oltreilparadiso/discovery.ts
  var MAX_PAGES = 3;
  var MAX_ARTICLES = 20;
  var CONCURRENCY = 3;
  function searchUrl(primary, page) {
    const url = new URL("/index.php", primary.snapshot.sourceUrl);
    const title = primary.identity.title;
    url.search = new URLSearchParams({
      do: "search",
      subaction: "search",
      story: title.length < 3 ? title + " " + primary.identity.year : title,
      search_start: String(page),
      full_search: "0"
    }).toString();
    return url.href;
  }
  async function discoverVersions(primary, read) {
    const warnings = [], pages = [];
    if (!primary.identity.year) return { pages, warnings: ["Ricerca delle altre codifiche saltata: anno dell\u2019articolo non identificato."] };
    if (primary.identity.mediaKind === "tv" && !primary.identity.seasons.length) {
      return { pages, warnings: ["Altre codifiche non aggregate: stagione non identificata nel titolo. La versione corrente resta disponibile."] };
    }
    const candidates = /* @__PURE__ */ new Map();
    let pageCount = 1;
    for (let page = 1; page <= Math.min(pageCount, MAX_PAGES); page++) {
      try {
        const document2 = await read(searchUrl(primary, page));
        const anchors = [...document2.querySelectorAll("main .card__title a[href]")];
        if (!anchors.length && !/(?:nessun|nessuno|nessuna|non.{0,80}(?:trovato|trovati)).{0,80}risultat|(?:trovati|trovato)\s+0\s+risultat/i.test(plainText(document2.querySelector("main")))) {
          throw new Error("risultati non leggibili o ricerca temporaneamente limitata dal sito");
        }
        for (const anchor of anchors) {
          try {
            const url = normalizeArticleUrl(new URL(anchor.getAttribute("href") ?? "", primary.snapshot.sourceUrl).href);
            if (new URL(url).origin !== new URL(primary.snapshot.sourceUrl).origin) continue;
            const id = articleId(url);
            if (id === primary.snapshot.variants[0].articleId) continue;
            const kind = mediaKindHint(url, anchor.textContent ?? "");
            if (potentialMatch(primary.identity, identityFromLabel(anchor.textContent ?? "", kind))) candidates.set(id, url);
          } catch {
          }
        }
        for (const element of document2.querySelectorAll("[onclick]")) {
          const number = Number(element.getAttribute("onclick")?.match(/\blist_submit\(\s*(\d+)\s*\)/)?.[1]);
          if (Number.isInteger(number) && number > pageCount) pageCount = number;
        }
        if (candidates.size >= MAX_ARTICLES) break;
      } catch (reason) {
        warnings.push("Altre codifiche non disponibili: " + (reason instanceof Error ? reason.message : "errore di lettura"));
        break;
      }
    }
    if (pageCount > MAX_PAGES || candidates.size > MAX_ARTICLES) warnings.push("Ricerca limitata a 3 pagine e 20 articoli dello stesso titolo.");
    const targets = [...candidates.values()].slice(0, MAX_ARTICLES);
    const results = new Array(targets.length);
    let next = 0;
    const worker = async () => {
      while (next < targets.length) {
        const index = next++;
        try {
          const target = targets[index];
          const candidate = parseArticle(await read(target), target);
          if (sameIdentity(primary.identity, candidate.identity)) results[index] = candidate;
        } catch (reason) {
          warnings.push("Codifica collegata non letta: " + (reason instanceof Error ? reason.message : "errore di lettura"));
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, worker));
    for (const result of results) if (result) pages.push(result);
    return { pages, warnings };
  }

  // src/sites/oltreilparadiso/article.ts
  var states = /* @__PURE__ */ new WeakMap();
  var revisions = /* @__PURE__ */ new WeakMap();
  var markup = (document2) => (document2.querySelector("article.page .page__header")?.innerHTML ?? "") + "\n" + (document2.querySelector("article.page .page__text")?.innerHTML ?? "");
  function readPage(document2, value) {
    const live = parseArticle(document2, value);
    const state = states.get(document2);
    if (!state || state.sourceUrl !== live.snapshot.sourceUrl || state.markup !== markup(document2) || !sameIdentity(state.primary.identity, live.identity)) return live.snapshot;
    return {
      ...live.snapshot,
      variants: [live, ...state.pages].flatMap((page) => page.snapshot.variants),
      warnings: [
        ...live.snapshot.warnings ?? [],
        ...state.warnings,
        ...state.pages.flatMap((page) => page.snapshot.warnings ?? [])
      ]
    };
  }
  async function loadPage(document2, value) {
    const primary = parseArticle(document2, value);
    const originalMarkup = markup(document2);
    const revision = (revisions.get(document2) ?? 0) + 1;
    revisions.set(document2, revision);
    const origin = new URL(primary.snapshot.sourceUrl).origin;
    const fetcher = document2.defaultView?.fetch?.bind(document2.defaultView) ?? globalThis.fetch;
    const parser = document2.defaultView?.DOMParser ?? globalThis.DOMParser;
    const read = async (url) => {
      if (new URL(url).origin !== origin) throw new Error("Origine del sito non autorizzata.");
      const response = await fetcher(url, {
        method: "GET",
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(3e4)
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return new parser().parseFromString(await response.text(), "text/html");
    };
    const found = await discoverVersions(primary, read);
    if (revisions.get(document2) === revision && markup(document2) === originalMarkup) {
      states.set(document2, {
        sourceUrl: primary.snapshot.sourceUrl,
        markup: originalMarkup,
        primary,
        pages: found.pages,
        warnings: found.warnings
      });
    }
    return readPage(document2, value);
  }
  var oltreIlParadisoAdapter = {
    id: definition6.siteId,
    name: definition6.siteName,
    patterns: [...definition6.articleMatches],
    matches: matchesArticleUrl,
    normalizeUrl: normalizeArticleUrl,
    readPage,
    loadPage
  };

  // src/sites/oltreilparadiso/module.ts
  var oltreIlParadisoModule = { definition: definition6, article: oltreIlParadisoAdapter };

  // src/sites/ddlitalia/article.ts
  var definition7 = requireSiteDefinition("ddlitalia");
  var ORIGIN = definition7.origins[0];
  var MAX_RELATED = 20;
  var states2 = /* @__PURE__ */ new WeakMap();
  var clean4 = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
  var normalized = (value) => clean4(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  function normalizeUrl(value) {
    const url = new URL(value);
    if (url.origin !== ORIGIN || url.username || url.password || url.port || !/^\/[1-9]\d*-[a-z0-9][a-z0-9-]*\.html$/i.test(url.pathname)) {
      throw new Error("Apri un articolo DDLItalia.");
    }
    return ORIGIN + url.pathname;
  }
  function identity(label, body = "") {
    const seasonText = label.match(/\bstagion[ei]\s+(\d+(?:\s*[-–,/]\s*\d+)*)/i)?.[1] ?? label.match(/\bS(\d{1,2})(?:E\d+)?\b/i)?.[1] ?? "";
    const seasons = seasonText.match(/\d+/g)?.map(Number) ?? [];
    const title = clean4(label.split(/\s*[-–—:]?\s*stagion[ei]\b|\s*\((?:19|20)\d{2}|\s+\bS\d{1,2}(?:E\d+)?\b/i)[0]).replace(/\s*[-–—:]\s*$/, "");
    const aliases = [title];
    for (const line of body.split("\n")) {
      const alias = line.match(/^\s*Titolo (?:originale|italiano)\s*:\s*(.+)$/i)?.[1];
      if (alias) aliases.push(alias);
    }
    return {
      title,
      year: label.match(/\((19\d{2}|20\d{2})\b/)?.[1] ?? "",
      mediaKind: seasons.length || isEpisodicTitle(label) ? "tv" : "movie",
      seasons,
      aliases: aliases.map(normalized)
    };
  }
  function sameTitle(left, right) {
    if (left.imdbId && right.imdbId && left.imdbId !== right.imdbId) return false;
    const a = identity(left.variants[0]?.packageName ?? "");
    const b = identity(right.variants[0]?.packageName ?? "");
    return Boolean(left.title && right.title && left.year && left.year === right.year && left.mediaKind === right.mediaKind && normalized(left.title) === normalized(right.title) && a.seasons.join(",") === b.seasons.join(","));
  }
  function foundUrls(node) {
    const values = [domText(node), ...[...node.querySelectorAll("a[href],textarea,input[value]")].map((element) => element.getAttribute("href") ?? ("value" in element ? String(element.value) : ""))];
    return [...new Set(values.flatMap((value) => value.match(/https?:\/\/[^\s<>"']+/gi) ?? []).map((value) => value.replace(/[),.;]+$/, "")))];
  }
  function readDocument(document2, value) {
    const sourceUrl = normalizeUrl(value);
    const story = document2.querySelector("#full-story");
    const raw = clean4(document2.querySelector("#news-title")?.textContent);
    if (!story || !raw) throw new Error("Articolo DDLItalia non leggibile: verifica accesso e pagina.");
    const text = domText(story);
    if (!hasVideoReport(text) && !hasVideoReleaseHint(raw) && !isEpisodicTitle(raw)) {
      throw new Error("Contenuto non video: libri, software e contenuti solo audio non sono supportati.");
    }
    const info = identity(raw, text);
    const urls2 = foundUrls(story);
    const imdbId = urls2.flatMap((value2) => {
      try {
        const url = new URL(value2);
        return /^(?:www\.)?imdb\.com$/i.test(url.hostname) ? url.pathname.match(/^\/title\/(tt\d+)(?:\/|$)/)?.[1] ?? [] : [];
      } catch {
        return [];
      }
    })[0] ?? "";
    const locked = Boolean(story.querySelector('#thx [onclick*="tanksForNews"]')) || /necessario ringraziare per visualizzare/i.test(domText(story));
    const links = [...new Set(urls2.map(normalizeArchiveUrl).filter((url) => url !== null))];
    const collectors = urls2.map(normalizeInteractiveCollectorUrl).filter((url) => url !== null);
    const unsupportedCollectors = urls2.filter((value2) => {
      if (normalizeInteractiveCollectorUrl(value2)) return false;
      try {
        return /(?:^|\.)filecrypt\.(?:cc|co|to)$/i.test(new URL(value2).hostname);
      } catch {
        return false;
      }
    });
    const report = [...story.querySelectorAll(".text_spoiler,pre,code")].map(domText).filter((text2) => /\b(?:Video|Traccia video|Video track)\b/i.test(text2)).join("\n");
    const hint = raw.replace(/\buntouche\b/gi, "untouched");
    const password2 = domText(story).match(/^\s*(?:password(?:\s+(?:rar|archivio|archivi|estrazione))?|psw)\s*:\s*([^\r\n]+)$/im)?.[1] ?? "";
    const articleId2 = new URL(sourceUrl).pathname.match(/^\/(\d+)-/)[1];
    const variant = {
      key: "ddlitalia:" + articleId2,
      packageName: raw,
      articleUrl: sourceUrl,
      articleId: articleId2,
      password: clean4(password2),
      links,
      linksLoaded: !locked,
      locked,
      technical: parseTextReport(report, hint),
      collectors,
      unsupportedCollectors,
      ...unsupportedCollectors.length ? { linkError: "Filecrypt non \xE8 supportato da JSpider." } : {},
      ...info.seasons.length === 1 ? { season: info.seasons[0], technicalSample: true } : {}
    };
    return {
      siteId: definition7.siteId,
      siteName: definition7.siteName,
      sourceUrl,
      title: info.title,
      year: info.year,
      mediaKind: info.mediaKind,
      imdbId,
      variants: [variant],
      supportsThanks: true,
      thanksMode: "selection",
      warnings: []
    };
  }
  function markup2(document2) {
    return document2.querySelector("#full-story")?.innerHTML ?? "";
  }
  function readPage2(document2, value) {
    const live = readDocument(document2, value);
    const state = states2.get(document2);
    if (!state || state.sourceUrl !== live.sourceUrl || !sameTitle(live, state.pages.get(live.sourceUrl))) return live;
    if (state.markup !== markup2(document2)) {
      state.pages.set(live.sourceUrl, live);
      state.markup = markup2(document2);
    }
    return { ...state.pages.get(live.sourceUrl), variants: [...state.pages.values()].flatMap((page) => page.variants), warnings: [...state.warnings] };
  }
  function client(document2) {
    const fetcher = document2.defaultView?.fetch?.bind(document2.defaultView) ?? globalThis.fetch;
    const request = async (url, init = {}) => {
      if (new URL(url).origin !== ORIGIN) throw new Error("Destinazione DDLItalia non autorizzata.");
      const response = await fetcher(url, {
        ...init,
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(3e4)
      });
      if (!response.ok) throw new Error("DDLItalia non disponibile (" + response.status + ").");
      return response.text();
    };
    const page = async (url) => {
      const parser = document2.defaultView?.DOMParser ?? globalThis.DOMParser;
      const target = normalizeUrl(url);
      const d = new parser().parseFromString(await request(target), "text/html");
      return { document: d, snapshot: readDocument(d, target) };
    };
    return { request, page };
  }
  function related(document2, primary) {
    const reference = identity(primary.variants[0].packageName, domText(document2.querySelector("#full-story")));
    return [...new Set([...document2.querySelectorAll(".relate2 a[href],a.small_news[href],#full-story a[href]")].flatMap((anchor) => {
      try {
        const target = normalizeUrl(new URL(anchor.getAttribute("href") ?? "", primary.sourceUrl).href);
        if (target === primary.sourceUrl) return [];
        const label = clean4(anchor.querySelector(".relatedtitle")?.textContent ?? anchor.querySelector("img[alt]")?.getAttribute("alt") ?? anchor.textContent);
        const candidate = identity(label);
        return candidate.year === reference.year && candidate.mediaKind === reference.mediaKind && candidate.seasons.join(",") === reference.seasons.join(",") && reference.aliases.includes(normalized(candidate.title)) ? [target] : [];
      } catch {
        return [];
      }
    }))];
  }
  async function loadPage2(document2, value) {
    const live = readDocument(document2, value);
    const previous = states2.get(document2);
    const primary = previous?.sourceUrl === live.sourceUrl && previous.markup === markup2(document2) && sameTitle(live, previous.pages.get(live.sourceUrl)) ? previous.pages.get(live.sourceUrl) : live;
    const state = { sourceUrl: primary.sourceUrl, markup: markup2(document2), pages: /* @__PURE__ */ new Map([[primary.sourceUrl, primary]]), warnings: [] };
    const targets = related(document2, primary);
    if (targets.length > MAX_RELATED) state.warnings.push("Mostrati al massimo 20 articoli collegati.");
    const network = client(document2);
    let next = 0;
    const results = new Array(Math.min(targets.length, MAX_RELATED));
    const reader = async () => {
      while (next < results.length) {
        const index = next++;
        try {
          const fresh = await network.page(targets[index]);
          if (sameTitle(primary, fresh.snapshot)) results[index] = fresh.snapshot;
        } catch (reason) {
          state.warnings.push("Articolo collegato non letto: " + (reason instanceof Error ? reason.message : "errore sconosciuto"));
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, results.length) }, reader));
    for (const page of results) if (page) state.pages.set(page.sourceUrl, page);
    if (markup2(document2) !== state.markup) return readPage2(document2, value);
    const latest = states2.get(document2);
    if (latest?.sourceUrl === state.sourceUrl && latest.markup === state.markup && sameTitle(primary, latest.pages.get(state.sourceUrl))) {
      for (const [target, page] of latest.pages) {
        const captured = state.pages.get(target);
        const requested = target === state.sourceUrl || targets.slice(0, MAX_RELATED).includes(target);
        if (requested && (!captured || captured.variants.some((variant) => variant.locked)) && !page.variants.some((variant) => variant.locked) && sameTitle(primary, page)) {
          state.pages.set(target, page);
        }
      }
    }
    states2.set(document2, state);
    return readPage2(document2, value);
  }
  async function thankSelected(document2, value, variantKeys) {
    const current = readPage2(document2, value);
    const keys = [...new Set(variantKeys)];
    if (!keys.length || keys.some((key) => !current.variants.some((variant) => variant.key === key))) {
      throw new Error("Seleziona versioni disponibili prima di ringraziare.");
    }
    const existing = states2.get(document2);
    const state = existing?.sourceUrl === current.sourceUrl && sameTitle(current, existing.pages.get(current.sourceUrl)) ? existing : {
      sourceUrl: current.sourceUrl,
      markup: markup2(document2),
      pages: /* @__PURE__ */ new Map([[current.sourceUrl, current]]),
      warnings: []
    };
    const network = client(document2);
    const thanked = [], already = [];
    const failed = [];
    for (const key of keys) {
      const variant = current.variants.find((item) => item.key === key);
      try {
        let fresh = (await network.page(variant.articleUrl)).snapshot;
        if (!sameTitle(current, fresh)) throw new Error("Titolo, anno o stagione cambiati. Aggiorna il pannello.");
        const wasLocked = fresh.variants[0].locked;
        if (wasLocked) {
          let postError;
          try {
            await network.request(ORIGIN + "/engine/ajax/thankspro.php", {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
              body: new URLSearchParams({ thanks: "tanksForNews", news_id: variant.articleId }).toString()
            });
          } catch (reason) {
            postError = reason;
          }
          fresh = (await network.page(variant.articleUrl)).snapshot;
          if (!sameTitle(current, fresh) || fresh.variants[0].locked) {
            throw postError ?? new Error("Ringraziamento non confermato da DDLItalia.");
          }
        }
        state.pages.set(fresh.sourceUrl, fresh);
        (wasLocked ? thanked : already).push(key);
      } catch (reason) {
        failed.push({ key, error: reason instanceof Error ? reason.message : "Ringraziamento non riuscito." });
      }
    }
    states2.set(document2, state);
    return { context: readPage2(document2, value), thanks: { thanked, already, failed } };
  }
  var ddlItaliaAdapter = {
    id: definition7.siteId,
    name: definition7.siteName,
    patterns: [...definition7.articleMatches],
    matches(value) {
      try {
        return Boolean(normalizeUrl(value));
      } catch {
        return false;
      }
    },
    normalizeUrl,
    readPage: readPage2,
    loadPage: loadPage2,
    thankSelected
  };

  // src/sites/ddlitalia/module.ts
  var ddlItaliaModule = {
    definition: requireSiteDefinition("ddlitalia"),
    article: ddlItaliaAdapter
  };

  // src/sites/laforestaincantata/lficrypt.ts
  function normalizeLfiCryptUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || !["lficrypt.org", "www.lficrypt.org"].includes(url.hostname) || url.port || url.username || url.password || !/^\/[a-z0-9]{6,32}\.html$/i.test(url.pathname) || url.search) return null;
      return `https://lficrypt.org${url.pathname}`;
    } catch {
      return null;
    }
  }
  async function resolveLfiCrypt(value, request) {
    const collectorUrl = normalizeLfiCryptUrl(value);
    if (!collectorUrl) throw new Error("Raccoglitore LFiCrypt non valido.");
    const raw = await request(collectorUrl);
    if (raw === null || typeof raw !== "object" || Array.isArray(raw) || raw.ok !== true || !Array.isArray(raw.links) || raw.links.length > 1e4) {
      throw new Error("LFiCrypt non ha restituito una lista di link valida.");
    }
    const links = [...new Set(raw.links.map(normalizeArchiveUrl).filter((link) => link !== null))];
    if (!links.length) throw new Error("Nessun link Filestore o Terabytez disponibile nel raccoglitore LFiCrypt.");
    return links;
  }

  // src/sites/laforestaincantata/urls.ts
  var definition8 = requireSiteDefinition("laforestaincantata");
  function normalizeUrl2(value) {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port || url.pathname !== "/index.php" || url.searchParams.getAll("newsid").length !== 1 || !/^[1-9]\d*$/.test(url.searchParams.get("newsid") ?? "")) {
      throw new Error("Apri un articolo della Foresta Incantata.");
    }
    url.protocol = "https:";
    if (!definition8.origins.includes(url.origin)) throw new Error("Dominio Foresta non supportato.");
    return url.origin + "/index.php?newsid=" + url.searchParams.get("newsid");
  }

  // src/sites/laforestaincantata/article.ts
  var siteDefinition = requireSiteDefinition("laforestaincantata");
  var states3 = /* @__PURE__ */ new WeakMap();
  var clean5 = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
  var normalized2 = (value) => clean5(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  function identity2(raw, body = "") {
    const year = raw.match(/\((19\d{2}|20\d{2})/)?.[1] ?? "";
    const seasonText = raw.match(/stagion[ei]\s+(\d+(?:\s*[-–,/]\s*\d+)*)/i)?.[1];
    let seasons = seasonText ? [...new Set((seasonText.match(/\d+/g) ?? []).map(Number))] : [];
    if (seasonText && seasons.length === 2 && /[-–]/.test(seasonText) && seasons[1] > seasons[0] && seasons[1] - seasons[0] < 100) {
      seasons = Array.from({ length: seasons[1] - seasons[0] + 1 }, (_, index) => seasons[0] + index);
    }
    const episodic = isEpisodicTitle(raw);
    const title = clean5(raw.split(/\s*[-–—:]?\s*stagion[ei]\b|\s*\((?:19|20)\d{2}/i)[0]).replace(/\s*[-–—:]\s*$/, "");
    const aliases = [title];
    for (const line of body.split("\n")) {
      const match = line.match(/^\s*Titolo (?:originale|italiano)\s*:\s*(.+)$/i);
      if (match?.[1]) aliases.push(clean5(match[1]));
    }
    const mediaKind = episodic ? "tv" : hasVideoReport(body) || hasVideoReleaseHint(raw) ? "movie" : "";
    return { title, year, seasons, aliases: aliases.map(normalized2).filter(Boolean), mediaKind };
  }
  function sameTitle2(left, right) {
    return Boolean(left.title && right.title && left.mediaKind && left.mediaKind === right.mediaKind && left.year && left.year === right.year && left.seasons.join(",") === right.seasons.join(",") && left.aliases.some((alias) => right.aliases.includes(alias)));
  }
  function urls(node) {
    const values = [...node.querySelectorAll('a[href],textarea,input[name="urls"],[data-jd-link]')].flatMap((element) => [element.getAttribute("href"), "value" in element ? element.value : null, element.getAttribute("data-jd-link")]).filter((value) => Boolean(value));
    values.push(domText(node));
    return [...new Set(values.flatMap((value) => value.match(/https?:\/\/[^\s<>"']+/gi) ?? []).map((value) => value.replace(/[),.;]+$/, "")))];
  }
  function password(node) {
    const explicit = [...node.querySelectorAll('input[name="passwords"],textarea[name="passwords"]')].map((element) => element.value).find(Boolean);
    if (explicit) return clean5(explicit);
    const found = domText(node).match(/^\s*(?:password(?:\s+(?:archivio|rar|archivi|estrazione))?|psw)\s*:\s*([^\r\n]+)$/im);
    return found?.[1] ? clean5(found[1]) : "";
  }
  function readDocument2(document2, value) {
    const sourceUrl = normalizeUrl2(value);
    const articleId2 = new URL(sourceUrl).searchParams.get("newsid") ?? "";
    const story = document2.querySelector("#full-story");
    if (!story) throw new Error("Articolo non leggibile: verifica di essere connesso alla Foresta.");
    const raw = clean5(document2.querySelector('meta[property="og:title"]')?.content ?? document2.querySelector("#dle-content .title")?.textContent ?? document2.title.split(" \xBB ")[0]);
    if (!raw) throw new Error("Titolo articolo non disponibile.");
    const info = identity2(raw, domText(story));
    const cards = [...story.querySelectorAll("[data-film-version-card]")];
    const articleLocked = Boolean(story.querySelector('#thx [onclick*="tanksForNews"]'));
    const allCodings = /\btutte\s+le\s+codifiche(?:\s+disponibili)?\b/i.test(raw);
    const outsideCards = story.cloneNode(true);
    outsideCards.querySelectorAll("[data-film-version-card]").forEach((element) => element.remove());
    const commonPassword = password(outsideCards);
    const seen = /* @__PURE__ */ new Map();
    const variants = (cards.length ? cards : [story]).map((card) => {
      const label = clean5(card.querySelector(".film-version-card-read__badge,.film-version-card-read__title,.film-version-name,.film-version-title,.film-version-card__title")?.textContent ?? card.querySelector("[data-report-panel] .film-version-report__title")?.textContent?.replace(/^Report\s*-\s*/i, "") ?? (cards.length ? domText(card).trim().split("\n").find((line) => clean5(line)) : ""));
      const foundUrls2 = urls(card);
      const directLinks = foundUrls2.map(normalizeArchiveUrl).filter((link) => link !== null);
      const collectors = foundUrls2.map((value2) => normalizeLfiCryptUrl(value2) ?? normalizeInteractiveCollectorUrl(value2)).filter((link) => link !== null);
      const unsupportedCollectors = foundUrls2.filter((url) => {
        if (normalizeInteractiveCollectorUrl(url)) return false;
        try {
          return /(?:^|\.)filecrypt\.(?:cc|co|to)$/i.test(new URL(url).hostname);
        } catch {
          return false;
        }
      });
      const slug = cards.length ? normalized2(label || "versione").replace(/ /g, "-") : "article";
      const count = (seen.get(slug) ?? 0) + 1;
      seen.set(slug, count);
      const key = `foresta:${articleId2}:${slug}${count > 1 ? `-${count}` : ""}`;
      const reportNodes = cards.length ? [...card.querySelectorAll("[data-report-panel]")] : [...card.querySelectorAll(".text_spoiler,pre")];
      const report = reportNodes.map(domText).filter((text) => /\b(?:Video|Traccia video|Video track|Codec ID|Format|Formato)\b/i.test(text)).join("\n");
      const technical = parseTextReport(report, cards.length ? `${label} ${raw}` : raw);
      return {
        key,
        packageName: cards.length ? `${info.title}${info.year ? ` (${info.year})` : ""} \u2014 ${label}` : raw,
        articleUrl: sourceUrl,
        articleId: articleId2,
        password: password(card) || commonPassword,
        links: [...new Set(directLinks)],
        collectors: [...new Set(collectors)],
        unsupportedCollectors,
        linksLoaded: !articleLocked || cards.length > 0 || directLinks.length > 0 || collectors.length > 0,
        technical,
        ...!cards.length && articleLocked && directLinks.length === 0 && collectors.length === 0 ? { locked: true } : {},
        ...info.seasons.length === 1 ? { season: info.seasons[0], technicalSample: true } : {}
      };
    });
    const imdbId = [...story.querySelectorAll("a[href]")].flatMap((anchor) => {
      try {
        const url = new URL(anchor.href);
        const match = /^(?:www\.)?imdb\.com$/.test(url.hostname) ? url.pathname.match(/^\/title\/(tt\d+)\/?$/) : null;
        return match?.[1] ? [match[1]] : [];
      } catch {
        return [];
      }
    })[0] ?? "";
    return {
      siteId: "laforestaincantata",
      siteName: "La Foresta Incantata",
      sourceUrl,
      title: info.title,
      year: info.year,
      mediaKind: info.mediaKind,
      imdbId,
      supportsThanks: true,
      thanksMode: allCodings ? articleLocked && cards.length === 0 ? "unlock-container" : "validate-selection" : "selection",
      thanksHint: "Il ringraziamento pu\xF2 costare 1 doblone per articolo. Pi\xF9 versioni dello stesso articolo vengono sbloccate insieme.",
      variants,
      warnings: []
    };
  }
  function snapshotIdentity(snapshot) {
    return identity2(`${snapshot.title} (${snapshot.year}) ${snapshot.mediaKind === "tv" ? "serie tv" : "WEB-DL"}`);
  }
  function markup3(document2) {
    return document2.querySelector("#full-story")?.innerHTML;
  }
  function readPage3(document2, value) {
    const live = readDocument2(document2, value);
    const state = states3.get(document2);
    if (!state || state.sourceUrl !== live.sourceUrl || !sameTitle2(state.identity, snapshotIdentity(live))) return live;
    if (state.liveMarkup !== markup3(document2)) {
      state.liveMarkup = markup3(document2);
      state.pages.set(live.sourceUrl, live);
    }
    const primary = state.pages.get(live.sourceUrl) ?? live;
    return {
      ...primary,
      variants: [...state.pages.values()].flatMap((page) => page.variants),
      warnings: [...state.warnings]
    };
  }
  function client2(document2, sourceUrl) {
    const origin = new URL(normalizeUrl2(sourceUrl)).origin;
    const fetcher = document2.defaultView?.fetch?.bind(document2.defaultView) ?? globalThis.fetch;
    if (typeof fetcher !== "function") throw new Error("Connessione al sito non disponibile.");
    const request = async (url, init = {}) => {
      if (new URL(url).origin !== origin) throw new Error("Destinazione non autorizzata.");
      const response = await fetcher(url, {
        method: "GET",
        ...init,
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store"
      });
      if (!response.ok) throw new Error(`Sito non disponibile (${response.status}).`);
      return response.text();
    };
    const page = async (url) => {
      const target = normalizeUrl2(url);
      const parser = document2.defaultView?.DOMParser ?? globalThis.DOMParser;
      return readDocument2(new parser().parseFromString(await request(target), "text/html"), target);
    };
    const resolve = async (context) => {
      for (const variant of context.variants) {
        const links = [...variant.links];
        const errors = [];
        delete variant.linkError;
        for (const collector of variant.collectors ?? []) {
          if (normalizeInteractiveCollectorUrl(collector)) continue;
          try {
            links.push(...await resolveLfiCrypt(collector, async (target) => JSON.parse(await request(
              `${origin}/engine/ajax/lficrypt_links.php?url=${encodeURIComponent(target)}`
            ))));
          } catch (reason) {
            errors.push(reason instanceof Error ? reason.message : "errore sconosciuto");
          }
        }
        variant.links = [...new Set(links)];
        if (errors.length) variant.linkError = `LFiCrypt: ${errors.join(" ")}`;
        if (!variant.links.length && variant.collectors?.some(normalizeInteractiveCollectorUrl)) {
          variant.linkError = "Link protetti: sblocca i contenitori nella versione selezionata.";
        }
        if (variant.unsupportedCollectors?.length) {
          variant.linkError = `${variant.linkError ? `${variant.linkError} ` : ""}Filecrypt non \xE8 supportato da JSpider.`;
        }
      }
      return context;
    };
    return { request, page, resolve };
  }
  function related2(document2, sourceUrl) {
    const anchors = [...document2.querySelectorAll("#lfi-similar-section a[href],#ajax-articolisimili a[href],#full-story a[href]")];
    return [...new Set(anchors.flatMap((anchor) => {
      try {
        const url = normalizeUrl2(new URL(anchor.getAttribute("href") ?? "", sourceUrl).href);
        return url === sourceUrl ? [] : [url];
      } catch {
        return [];
      }
    }))];
  }
  async function loadPage3(document2, value) {
    const live = readDocument2(document2, value);
    const network = client2(document2, value);
    const primary = await network.resolve(live);
    const state = {
      sourceUrl: primary.sourceUrl,
      identity: snapshotIdentity(primary),
      liveMarkup: markup3(document2),
      pages: /* @__PURE__ */ new Map([[primary.sourceUrl, primary]]),
      warnings: []
    };
    const candidates = related2(document2, primary.sourceUrl);
    if (candidates.length > 20) state.warnings.push("Mostrati al massimo 20 articoli collegati.");
    const targets = candidates.slice(0, 20);
    const results = new Array(targets.length);
    let next = 0;
    const reader = async () => {
      while (next < targets.length) {
        const index = next++;
        const target = targets[index];
        if (!target) continue;
        try {
          const page = await network.page(target);
          if (sameTitle2(state.identity, snapshotIdentity(page))) {
            results[index] = { target, page: await network.resolve(page) };
          } else results[index] = { target };
        } catch (reason) {
          results[index] = {
            target,
            error: `Articolo ${new URL(target).searchParams.get("newsid")} non letto: ${reason instanceof Error ? reason.message : "errore sconosciuto"}`
          };
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, targets.length) }, reader));
    for (const result of results) {
      if (result?.page) state.pages.set(result.target, result.page);
      if (result?.error) state.warnings.push(result.error);
    }
    states3.set(document2, state);
    return readPage3(document2, value);
  }
  async function thankSelected2(document2, value, variantKeys) {
    const current = readPage3(document2, value);
    const selection = [...new Set(variantKeys)];
    if (!selection.length || selection.some((key) => !current.variants.some((variant) => variant.key === key))) {
      throw new Error("Seleziona versioni disponibili prima di ringraziare.");
    }
    const existing = states3.get(document2);
    const state = existing && existing.sourceUrl === current.sourceUrl ? existing : {
      sourceUrl: current.sourceUrl,
      identity: snapshotIdentity(current),
      liveMarkup: markup3(document2),
      pages: /* @__PURE__ */ new Map([[current.sourceUrl, current]]),
      warnings: []
    };
    const network = client2(document2, value);
    const thanked = [];
    const already = [];
    const failed = [];
    const replacements = {};
    const groups = /* @__PURE__ */ new Map();
    for (const key of selection) {
      const variant = current.variants.find((item) => item.key === key);
      if (!variant?.articleUrl) throw new Error("Articolo sorgente della versione non disponibile.");
      const group = groups.get(variant.articleUrl) ?? [];
      group.push(key);
      groups.set(variant.articleUrl, group);
    }
    for (const [target, selectedKeys] of groups) {
      try {
        let fresh = await network.page(target);
        if (!sameTitle2(snapshotIdentity(current), snapshotIdentity(fresh))) {
          throw new Error("Titolo, anno o stagione dell\u2019articolo sono cambiati. Aggiorna il pannello.");
        }
        const wasLocked = fresh.variants.some((variant) => variant.locked);
        if (wasLocked) {
          if (selectedKeys.some((key) => !current.variants.find((variant) => variant.key === key)?.locked)) {
            throw new Error("L\u2019accesso ai link \xE8 cambiato. Aggiorna il pannello prima di ringraziare.");
          }
          let postError;
          try {
            const newsId = new URL(target).searchParams.get("newsid") ?? "";
            const body = new URLSearchParams({ thanks: "tanksForNews", news_id: newsId }).toString();
            const responseText = await network.request(new URL("/engine/ajax/thanks.php", target).href, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
              body
            });
            if (responseText.startsWith("LFI_DOBLONI_ERROR:")) {
              throw new Error(responseText.slice("LFI_DOBLONI_ERROR:".length).trim().slice(0, 300));
            }
          } catch (reason) {
            postError = reason instanceof Error ? reason : new Error("Ringraziamento non riuscito.");
          }
          fresh = await network.page(target);
          if (!sameTitle2(snapshotIdentity(current), snapshotIdentity(fresh)) || fresh.variants.some((variant) => variant.locked)) {
            throw postError ?? new Error("Ringraziamento non confermato dal sito.");
          }
        }
        fresh = await network.resolve(fresh);
        state.pages.set(target, fresh);
        for (const key of selectedKeys) {
          (wasLocked ? thanked : already).push(key);
          if (!fresh.variants.some((variant) => variant.key === key)) {
            replacements[key] = fresh.variants.map((variant) => variant.key);
          }
        }
        if (target === current.sourceUrl && wasLocked) {
          const widget = document2.querySelector("#thx");
          if (widget) {
            widget.replaceChildren(document2.createTextNode("Articolo ringraziato \xB7 link aggiornati nel pannello JSpider"));
            state.liveMarkup = markup3(document2);
          }
        }
      } catch (reason) {
        const error = reason instanceof Error ? reason.message : "Ringraziamento non riuscito.";
        failed.push(...selectedKeys.map((key) => ({ key, error })));
      }
    }
    states3.set(document2, state);
    return { context: readPage3(document2, value), thanks: { thanked, already, failed, replacements } };
  }
  var laForestaAdapter = {
    id: siteDefinition.siteId,
    name: siteDefinition.siteName,
    patterns: [...siteDefinition.articleMatches],
    matches(value) {
      try {
        return new URL(value).protocol === "https:" && Boolean(normalizeUrl2(value));
      } catch {
        return false;
      }
    },
    normalizeUrl: normalizeUrl2,
    readPage: readPage3,
    loadPage: loadPage3,
    thankSelected: thankSelected2
  };

  // src/sites/laforestaincantata/module.ts
  var laForestaModule = {
    definition: requireSiteDefinition("laforestaincantata"),
    article: laForestaAdapter
  };

  // src/sites/titanhd/article.ts
  var siteDefinition2 = requireSiteDefinition("titanhd");
  function pageUrl(value) {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "titanhd.space" || url.port || url.username || url.password || !/^\/catalogo\/\d+\/?$/.test(url.pathname)) {
      throw new Error("Apri una scheda titolo TitanHD.");
    }
    return `${url.origin}${url.pathname.replace(/\/$/, "")}`;
  }
  function flattenStructured(value) {
    if (Array.isArray(value)) return value.flatMap(flattenStructured);
    if (value === null || typeof value !== "object") return [];
    const record = value;
    return [record, ...flattenStructured(record["@graph"])];
  }
  function entries(document2) {
    const releasePanels = [...document2.querySelectorAll("[data-rel-panel]")];
    const qualities = releasePanels.length ? releasePanels : [...document2.querySelectorAll("[data-hl]")];
    const items = [];
    for (const quality of qualities) {
      const seasonPanels = [...quality.querySelectorAll("[data-season-panel]")];
      for (const panel of seasonPanels.length ? seasonPanels : [quality]) {
        const node = panel.matches("[data-hl]") ? panel : panel.querySelector("[data-hl]");
        const releaseKey = panel.getAttribute("data-version-key") ?? node?.getAttribute("data-hl-key") ?? "release";
        const qualityTabId = quality.getAttribute("aria-labelledby");
        const seasonTabId = panel.getAttribute("aria-labelledby");
        const qualityTab = qualityTabId ? document2.getElementById(qualityTabId) : null;
        const seasonTab = panel !== quality && seasonTabId ? document2.getElementById(seasonTabId) : null;
        const seasonText = seasonTab?.textContent ?? panel.querySelector("h3")?.textContent ?? "";
        const season = panel !== quality ? Number(releaseKey.match(/^s(\d+)(?:\||$)/i)?.[1] ?? seasonText.match(/Stagione\s+(\d+)/i)?.[1]) || null : null;
        items.push({
          panel,
          qualityTab,
          seasonTab,
          season,
          releaseKey,
          key: `${releaseKey}:${items.length}`
        });
      }
    }
    return items;
  }
  function videoTile(panel) {
    return [...panel.querySelectorAll(".vm-tile")].find((item) => item.querySelector("strong")?.textContent?.trim() === "Video");
  }
  var refreshedPages = /* @__PURE__ */ new WeakMap();
  function structuredMedia(document2) {
    return [...document2.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
      try {
        return flattenStructured(JSON.parse(script.textContent ?? ""));
      } catch {
        return [];
      }
    }).find((item) => {
      const values = Array.isArray(item["@type"]) ? item["@type"] : [item["@type"]];
      return values.some((value) => value === "Movie" || value === "TVSeries");
    }) ?? {};
  }
  function readDocument3(document2, value) {
    const sourceUrl = pageUrl(value);
    const media = structuredMedia(document2);
    const types = Array.isArray(media["@type"]) ? media["@type"] : [media["@type"]];
    const mediaKind = types.includes("Movie") ? "movie" : types.includes("TVSeries") ? "tv" : "";
    const imdbId = [...document2.querySelectorAll("a[href]")].flatMap((anchor) => {
      try {
        const url = new URL(anchor.getAttribute("href") ?? "", sourceUrl);
        const match = /^(?:www\.)?imdb\.com$/.test(url.hostname) ? url.pathname.match(/^\/title\/(tt\d+)/) : null;
        return match?.[1] ? [match[1]] : [];
      } catch {
        return [];
      }
    })[0] ?? "";
    const title = typeof media.name === "string" ? media.name : document2.querySelector("h1")?.textContent?.trim() ?? "";
    const variants = entries(document2).map((entry) => {
      const { panel, qualityTab, season, key, releaseKey } = entry;
      const node = panel.matches("[data-hl]") ? panel : panel.querySelector("[data-hl]");
      let packageName = node?.getAttribute("data-hl-package") ?? [title, qualityTab?.textContent ?? panel.querySelector("h3")?.textContent].filter(Boolean).join(" \u2014 ").replace(/\s+/g, " ").trim();
      if (season !== null && !new RegExp(`\\b(?:S0*${season}|Stagione\\s*${season})\\b`, "i").test(packageName)) {
        packageName += ` \u2014 Stagione ${season}`;
      }
      const summary = [...videoTile(panel)?.querySelectorAll("span") ?? []].map((item) => item.textContent ?? "").join(" ");
      const label = `${packageName} ${qualityTab?.textContent ?? ""} ${releaseKey.replace(/\|/g, " ")}`;
      const technical = parseTechnicalReport(
        panel.querySelector(".vm-report pre, pre")?.textContent ?? "",
        label,
        summary
      );
      technical.totalBytes ??= parseQuantity(panel.querySelector(".vm-size")?.textContent, "bytes");
      const links = node ? [...node.querySelectorAll("[data-hl-links]")].flatMap((element) => (element.getAttribute("data-hl-links") ?? "").split(/\s+/)).map(normalizeArchiveUrl).filter((link) => link !== null) : [];
      return {
        key,
        packageName,
        password: node?.getAttribute("data-hl-password") ?? "",
        links: [...new Set(links)],
        linksLoaded: node !== null,
        technical,
        ...season !== null ? { season, technicalSample: true } : {},
        ...panel.querySelector('[data-locked="1"]') && !links.length ? { locked: true } : {}
      };
    });
    return {
      siteId: "titanhd",
      siteName: "TitanHD",
      supportsThanks: true,
      sourceUrl,
      title,
      year: String(media.datePublished ?? "").slice(0, 4),
      imdbId,
      mediaKind,
      variants
    };
  }
  function readPage4(document2, value) {
    const current = readDocument3(document2, value);
    const refreshed = refreshedPages.get(document2);
    if (!refreshed || refreshed.sourceUrl !== current.sourceUrl) return current;
    const known = new Map(refreshed.variants.map((variant) => [variant.key, variant]));
    current.variants = current.variants.map((variant) => {
      const replacement = known.get(variant.key);
      return variant.links.length || !replacement?.links.length ? variant : replacement;
    });
    return current;
  }
  async function thankSelected3(document2, value, variantKeys) {
    const sourceUrl = pageUrl(value);
    const knownEntries = new Map(entries(document2).map((entry) => [entry.key, entry]));
    const keys = [...new Set(variantKeys)];
    if (!keys.length || keys.some((key) => !knownEntries.has(key))) {
      throw new Error("Seleziona versioni disponibili prima di ringraziare.");
    }
    const mediaId = document2.querySelector(".rel-picker[data-media-id]")?.getAttribute("data-media-id");
    if (!mediaId || typeof globalThis.fetch !== "function") {
      throw new Error("Dati per il ringraziamento non disponibili. Aggiorna la pagina.");
    }
    const request = async (url, options) => {
      const response = await globalThis.fetch(url, {
        ...options,
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store"
      });
      if (response.status === 401) throw new Error("Accedi di nuovo a TitanHD prima di ringraziare.");
      if (!response.ok) throw new Error(`TitanHD non ha confermato la richiesta (${response.status}).`);
      if (response.url && !response.url.startsWith("https://titanhd.space/")) {
        throw new Error("Risposta da un sito diverso.");
      }
      return response;
    };
    const refresh = async () => {
      const response = await request(sourceUrl, { method: "GET" });
      if (response.url && pageUrl(response.url) !== sourceUrl) throw new Error("Pagina cambiata durante il ringraziamento.");
      const snapshotDocument = new DOMParser().parseFromString(await response.text(), "text/html");
      if (snapshotDocument.querySelector(".rel-picker[data-media-id]")?.getAttribute("data-media-id") !== mediaId) {
        throw new Error("Pagina del titolo non disponibile. Accedi al sito e riprova.");
      }
      const context = readDocument3(snapshotDocument, sourceUrl);
      if (keys.some((key) => !context.variants.some((variant) => variant.key === key))) {
        throw new Error("Versioni cambiate. Aggiorna il pannello e riprova.");
      }
      return { context, entries: new Map(entries(snapshotDocument).map((entry) => [entry.key, entry])) };
    };
    let fresh = await refresh();
    const thanked = [];
    const already = [];
    const failed = [];
    const accepted = [];
    for (const key of keys) {
      if (fresh.context.variants.find((variant) => variant.key === key)?.links.length) {
        already.push(key);
        continue;
      }
      try {
        const entry = fresh.entries.get(key);
        const button = entry?.panel.querySelector("button[data-thanks][data-release-key]");
        if (!entry || !button || button.getAttribute("data-release-key") !== entry.releaseKey) {
          throw new Error("Pulsante Ringrazia non disponibile per questa versione.");
        }
        if (button.disabled || button.getAttribute("aria-disabled") === "true") {
          throw new Error("Ringraziamento non disponibile o gi\xE0 in corso.");
        }
        await request("https://titanhd.space/api/media/thanks", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mediaId, releaseKey: entry.releaseKey })
        });
        accepted.push(key);
      } catch (reason) {
        failed.push({ key, error: reason instanceof Error ? reason.message : "Ringraziamento non riuscito." });
      }
    }
    if (accepted.length) {
      try {
        fresh = await refresh();
        for (const key of accepted) {
          if (fresh.context.variants.find((variant) => variant.key === key)?.links.length) thanked.push(key);
          else failed.push({ key, error: "Ringraziamento inviato, ma link non ancora disponibili." });
        }
      } catch (reason) {
        const detail = reason instanceof Error ? reason.message : "errore sconosciuto";
        failed.push(...accepted.map((key) => ({ key, error: `Ringraziamento inviato; aggiornamento non riuscito: ${detail}` })));
      }
    }
    refreshedPages.set(document2, fresh.context);
    return { context: fresh.context, thanks: { thanked, already, failed } };
  }
  var titanHdAdapter = {
    id: siteDefinition2.siteId,
    name: siteDefinition2.siteName,
    patterns: [...siteDefinition2.articleMatches],
    matches(value) {
      try {
        pageUrl(value);
        return true;
      } catch {
        return false;
      }
    },
    normalizeUrl: pageUrl,
    readPage: readPage4,
    thankSelected: thankSelected3
  };

  // src/sites/titanhd/module.ts
  var titanHdModule = {
    definition: requireSiteDefinition("titanhd"),
    article: titanHdAdapter
  };

  // src/sites/registry.ts
  var siteModules = [
    titanHdModule,
    laForestaModule,
    ddlItaliaModule,
    oltreIlParadisoModule,
    clubNewsModule,
    ctrlHitsModule,
    mondowarezzModule,
    lostPlanetModule,
    hdiItaliaBitsModule
  ];
  function resolveArticleModule(url, modules = siteModules) {
    const matches = modules.filter((module) => {
      try {
        return module.article?.matches(url) === true;
      } catch {
        return false;
      }
    });
    return matches.length === 1 ? matches[0] : null;
  }

  // src/content/overlay.ts
  var OVERLAY_WIDTHS = [420, 520, 650, 780, 900];
  var OVERLAY_STORAGE_KEY = "jspider.overlayWidth";
  var DEFAULT_WIDTH = 650;
  var HOST_ID = "jspider-overlay-host";
  function supportedWidth(value) {
    return typeof value === "number" && OVERLAY_WIDTHS.includes(value) ? value : DEFAULT_WIDTH;
  }
  function createOverlayController(document2, runtimeUrl, storage) {
    let currentWidth = DEFAULT_WIDTH;
    let frame = null;
    let work = Promise.resolve();
    const readPersistedWidth = async () => {
      const stored = await storage.get(OVERLAY_STORAGE_KEY);
      currentWidth = supportedWidth(stored[OVERLAY_STORAGE_KEY]);
    };
    const state = () => ({ open: frame?.isConnected === true, width: currentWidth });
    const applyWidth = (target, width) => {
      target.style.width = `${width}px`;
      target.style.maxWidth = "calc(100vw - 24px)";
    };
    const enqueue = (operation) => {
      const next = work.then(operation, operation);
      work = next.then(() => void 0, () => void 0);
      return next;
    };
    const toggle = () => enqueue(async () => {
      if (frame?.isConnected) {
        document2.getElementById(HOST_ID)?.remove();
        frame = null;
        return state();
      }
      await readPersistedWidth();
      document2.getElementById(HOST_ID)?.remove();
      const host = document2.createElement("div");
      host.id = HOST_ID;
      const shadow = host.attachShadow({ mode: "open" });
      const style = document2.createElement("style");
      style.textContent = ":host{all:initial}iframe{position:fixed;top:12px;right:12px;height:calc(100vh - 24px);z-index:2147483646;border:1px solid #3b525b;border-radius:18px;box-shadow:0 16px 70px #000a;background:#111d27}";
      frame = document2.createElement("iframe");
      frame.title = "JSpider \u2014 versioni, TMDB e TaskFlow";
      frame.src = runtimeUrl("sidebar.html?surface=overlay");
      applyWidth(frame, currentWidth);
      shadow.append(style, frame);
      (document2.body ?? document2.documentElement).append(host);
      return state();
    });
    const resize = (width) => enqueue(async () => {
      if (!OVERLAY_WIDTHS.includes(width)) {
        throw new Error("Seleziona una larghezza JSpider supportata.");
      }
      currentWidth = width;
      if (frame?.isConnected) applyWidth(frame, width);
      await storage.set({ [OVERLAY_STORAGE_KEY]: width });
      return state();
    });
    const status = () => enqueue(async () => {
      if (!frame?.isConnected) await readPersistedWidth();
      return state();
    });
    return { toggle, resize, status };
  }

  // src/content/index.ts
  var overlay = createOverlayController(
    document,
    (path) => chrome.runtime.getURL(path),
    {
      get: (key) => chrome.storage.local.get(key),
      set: (items) => chrome.storage.local.set(items)
    }
  );
  async function handle(message) {
    const adapter = resolveContentArticle(location.href);
    if (!adapter) throw new Error("Questa pagina non \xE8 supportata da JSpider.");
    if (message.action === "overlay.toggle") return overlay.toggle();
    if (message.action === "overlay.status") return overlay.status();
    if (message.action === "overlay.resize") return overlay.resize(Number(message.width));
    if (message.action === "snapshot" || message.action === "refresh") {
      return adapter.loadPage ? adapter.loadPage(document, location.href) : adapter.readPage(document, location.href);
    }
    if (message.action === "thank") {
      if (!adapter.thankSelected) throw new Error("Il sito non supporta il ringraziamento da JSpider.");
      return adapter.thankSelected(document, location.href, message.variantKeys ?? []);
    }
    throw new Error("Azione pagina non supportata.");
  }
  function resolveContentArticle(url) {
    return resolveArticleModule(url)?.article ?? null;
  }
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.target !== "content") return void 0;
    void handle(message).then(
      (data) => sendResponse({ ok: true, data }),
      (reason) => sendResponse({
        ok: false,
        error: { message: reason instanceof Error ? reason.message : "Operazione pagina non riuscita." }
      })
    );
    return true;
  });
})();
