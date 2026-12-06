var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};

// src/search/config.json
var config_default;
var init_config = __esm({
  "src/search/config.json"() {
    config_default = {
      parallelSites: 3,
      requestTimeoutMs: 3e4,
      siteTimeoutMs: 12e4,
      tabReadyTimeoutMs: 3e4,
      pollIntervalMs: 1e3,
      maxArticlesPerSite: 24,
      maxSearchPages: 3,
      sessionLifetimeMs: 36e5,
      existingTabProbeTimeoutMs: 2e3
    };
  }
});

// src/domain/release-identity.ts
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
  const originals = [];
  const intro = body.split(/^\s*(?:General|Generale)\s*$|\[\s*(?:Info sul file|About file)\s*\]/im)[0] ?? "";
  for (const line of intro.split("\n")) {
    const alias = line.match(/^\s*Titolo(?:\s+(?:originale|italiano))?\s*:\s*(.+)$/i)?.[1];
    if (alias) aliases.push(alias);
    const original = line.match(/^\s*Titolo\s+originale\s*:\s*(.+)$/i)?.[1];
    if (original) originals.push(normalize(original));
  }
  const bilingual = title.split(/\s+[-–—]\s+/).map(clean);
  if (bilingual.length === 2 && bilingual.some((part) => originals.includes(normalize(part)))) aliases.push(...bilingual);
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
var clean, normalize;
var init_release_identity = __esm({
  "src/domain/release-identity.ts"() {
    "use strict";
    clean = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
    normalize = (value) => clean(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }
});

// src/search/identity.ts
function matchesGlobalIdentity(query2, snapshot, variant, body = "") {
  const reject = { matches: false, provisional: false };
  const seasons = variant.season !== void 0 ? [variant.season] : identityFromLabel(variant.packageName, query2.mediaKind).seasons;
  const sameImdb = Boolean(query2.imdbId && query2.imdbId === snapshot.imdbId);
  const yearConflict = Boolean(query2.year && snapshot.year && query2.year !== snapshot.year);
  const provisionalSeasonYear = query2.mediaKind === "tv" && seasons.length > 0;
  if (yearConflict && !sameImdb && !provisionalSeasonYear && !(query2.mediaKind === "tv" && query2.season !== void 0 && seasons.includes(query2.season))) return reject;
  if (snapshot.mediaKind && query2.mediaKind !== snapshot.mediaKind) return reject;
  if (query2.imdbId && snapshot.imdbId && query2.imdbId !== snapshot.imdbId) return reject;
  const candidate2 = identityFromLabel(snapshot.title, query2.mediaKind, body, snapshot.imdbId);
  const reference = identityFromLabel(query2.title, query2.mediaKind);
  if (![...candidate2.aliases, ...snapshot.titleAliases ?? []].some((alias) => reference.aliases.includes(alias)) && !(query2.imdbId && query2.imdbId === snapshot.imdbId)) return reject;
  if (query2.mediaKind === "movie" && seasons.length) return reject;
  if (query2.mediaKind === "tv" && query2.season !== void 0 && seasons.length && !seasons.includes(query2.season)) return reject;
  return { matches: true, provisional: !sameImdb && (yearConflict || !snapshot.year) || !snapshot.mediaKind || query2.mediaKind === "tv" && !seasons.length };
}
var init_identity = __esm({
  "src/search/identity.ts"() {
    "use strict";
    init_release_identity();
  }
});

// src/sites/catalog.json
var catalog_default;
var init_catalog = __esm({
  "src/sites/catalog.json"() {
    catalog_default = [
      {
        siteId: "titanhd",
        siteName: "TitanHD",
        origins: [
          "https://titanhd.space"
        ],
        articleMatches: [
          "https://titanhd.space/catalogo/*"
        ],
        searchMatches: [
          "https://titanhd.space/*"
        ],
        capabilities: {
          article: true,
          search: true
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
        searchMatches: [
          "https://laforestaincantata.me/*"
        ],
        capabilities: {
          article: true,
          search: true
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
        searchMatches: [
          "https://www.ddlitalia.biz/*"
        ],
        capabilities: {
          article: true,
          search: true
        }
      },
      {
        siteId: "oltreilparadiso",
        siteName: "Oltre il Paradiso",
        origins: [
          "https://oltreilparadiso.link",
          "https://oltreilparadiso.fans"
        ],
        articleMatches: [
          "https://oltreilparadiso.link/*.html",
          "https://oltreilparadiso.fans/*.html"
        ],
        searchMatches: [
          "https://oltreilparadiso.link/*",
          "https://oltreilparadiso.fans/*"
        ],
        capabilities: {
          article: true,
          search: true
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
        searchMatches: [
          "https://clubnews.biz/*",
          "https://www.clubnews.biz/*"
        ],
        capabilities: {
          article: true,
          search: true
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
        searchMatches: [
          "https://ctrlhits.online/*"
        ],
        capabilities: {
          article: true,
          search: true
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
        searchMatches: [
          "https://mondowarezz.cz/*"
        ],
        capabilities: {
          article: true,
          search: true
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
        searchMatches: [
          "https://lostplanet.online/*"
        ],
        capabilities: {
          article: true,
          search: true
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
        searchMatches: [
          "https://hditaliabits.online/*"
        ],
        capabilities: {
          article: true,
          search: true
        }
      }
    ];
  }
});

// src/sites/catalog.ts
function requireSiteDefinition(siteId) {
  const definition9 = siteDefinitions.find((candidate2) => candidate2.siteId === siteId);
  if (!definition9) throw new Error(`Unknown site definition: ${siteId}`);
  return definition9;
}
var siteDefinitions;
var init_catalog2 = __esm({
  "src/sites/catalog.ts"() {
    "use strict";
    init_catalog();
    siteDefinitions = catalog_default;
  }
});

// src/sites/video-scope.config.json
var video_scope_config_default;
var init_video_scope_config = __esm({
  "src/sites/video-scope.config.json"() {
    video_scope_config_default = {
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
  }
});

// src/sites/video-scope.ts
function videoMediaKind(label, preferred, knownVideo, report) {
  if (!knownVideo && !report) throw new Error("Categoria o contenuto non video: libri, software e contenuti solo audio non sono supportati.");
  return isEpisodicTitle(label) ? "tv" : preferred ?? "movie";
}
var isNonVideoPath, hasVideoReport, isEpisodicTitle, hasVideoReleaseHint;
var init_video_scope = __esm({
  "src/sites/video-scope.ts"() {
    "use strict";
    init_release_identity();
    init_video_scope_config();
    isNonVideoPath = (path) => video_scope_config_default.nonVideoPaths.some((prefix2) => path.toLowerCase().startsWith(prefix2));
    hasVideoReport = (text) => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(text);
    isEpisodicTitle = (label) => identityFromLabel(label, "tv").seasons.length > 0 || /\b(?:docuserie|miniserie|serie\s*tv|programmi?\s*tv)\b/i.test(label);
    hasVideoReleaseHint = (label) => /\.(?:mkv|mp4|avi|m2ts|ts|vob|webm)\b|\b(?:web[ .-]?dl|web[ .-]?rip|blu[ .-]?ray|b[dr]rip|dvd(?:rip|scr|[ -]?[59])?|hdtv|pdtv|vhsrip|remux|untouched|[xh][ .-]?26[45]|hevc|xvid|divx|(?:360|480|540|576|720|1080|1440|2160)[pi]|4k|full\s*hd)\b/i.test(label);
  }
});

// src/sites/dle/urls.ts
function createUrlPolicy(definition9, profile) {
  const canonicalOrigin = definition9.origins[0];
  const hosts = definition9.origins.map((origin) => new URL(origin).hostname);
  const excluded = (path) => isNonVideoPath(path) || profile.excludedPaths.some((prefix2) => path.includes(prefix2));
  const kind = (path) => {
    if (excluded(path)) return null;
    if (profile.tvPaths.some((prefix2) => path.startsWith(prefix2))) return "tv";
    if (profile.moviePaths.some((prefix2) => path.startsWith(prefix2))) return "movie";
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
  function normalize3(value, legacy = false) {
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
    const videoPath = (path) => (profile.videoPaths ?? []).some((prefix2) => path.startsWith(prefix2));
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
  return { normalize: normalize3, kind, id, checked, mediaKind, canonicalOrigin };
}
var init_urls = __esm({
  "src/sites/dle/urls.ts"() {
    "use strict";
    init_video_scope();
  }
});

// src/domain/archive-links.ts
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
function selectArchiveLinks(values, hosts) {
  const selected = new Set(hosts.filter((host) => ARCHIVE_HOSTS.includes(host)));
  return [...new Set(values.map(normalizeArchiveUrl).filter((value) => value !== null))].filter((value) => selected.has(new URL(value).hostname));
}
var ARCHIVE_HOSTS;
var init_archive_links = __esm({
  "src/domain/archive-links.ts"() {
    "use strict";
    ARCHIVE_HOSTS = ["filestore.me", "terabytez.org"];
  }
});

// src/collectors/keeplinks/config.json
var config_default2;
var init_config2 = __esm({
  "src/collectors/keeplinks/config.json"() {
    config_default2 = {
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
      maxImageBytes: 262144,
      linkSelectors: [
        ".livelbl a[href]",
        "textarea.link_textarea",
        ".lcf .lcf-lb .lcf-l a[href]"
      ]
    };
  }
});

// src/collectors/keeplinks/protocol.ts
function normalizeKeeplinksUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (!config_default2.origins.includes(url.origin) || url.username || url.password || url.port || url.search || url.hash || !new RegExp(config_default2.containerPath, "i").test(url.pathname)) return null;
    return config_default2.origins[0] + url.pathname;
  } catch {
    return null;
  }
}
var init_protocol = __esm({
  "src/collectors/keeplinks/protocol.ts"() {
    "use strict";
    init_config2();
    init_archive_links();
  }
});

// src/collectors/filecrypt/config.json
var config_default3;
var init_config3 = __esm({
  "src/collectors/filecrypt/config.json"() {
    config_default3 = {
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
  }
});

// src/collectors/filecrypt/protocol.ts
function normalizeFilecryptUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (!config_default3.origins.includes(url.origin) || url.username || url.password || url.port || !new RegExp(config_default3.containerPath, "i").test(url.pathname)) return null;
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}
function sameFilecryptContainer(left, right) {
  const a = normalizeFilecryptUrl(left);
  const b = normalizeFilecryptUrl(right);
  return Boolean(a && b && new URL(a).pathname.toLowerCase() === new URL(b).pathname.toLowerCase());
}
var init_protocol2 = __esm({
  "src/collectors/filecrypt/protocol.ts"() {
    "use strict";
    init_config3();
  }
});

// src/collectors/registry.ts
function resolveCollector(value) {
  const keeplinks2 = normalizeKeeplinksUrl(value);
  if (keeplinks2) return { id: "keeplinks", label: "Keeplinks", url: keeplinks2 };
  const filecrypt2 = normalizeFilecryptUrl(value);
  return filecrypt2 ? { id: "filecrypt", label: "Filecrypt", url: filecrypt2 } : null;
}
function normalizeInteractiveCollectorUrl(value) {
  return resolveCollector(value)?.url ?? null;
}
var init_registry = __esm({
  "src/collectors/registry.ts"() {
    "use strict";
    init_protocol();
    init_protocol2();
  }
});

// src/domain/avinaptic-report.ts
function normalizeAvinapticReport(report) {
  const sectionName = (line) => line.trim().replace(/^\[\s*|\s*\]$/g, "").trim();
  const lines = report.split(/\r?\n/);
  const names = lines.map(sectionName);
  if (!names.some((name) => /^(?:Info sul file|About file)$/i.test(name)) || !names.some((name) => /^(?:Traccia video|Video track)$/i.test(name))) return report;
  return lines.map((line) => {
    const name = sectionName(line);
    if (/^(?:Info sul file|About file|Info generiche|Generic infos|Traccia video|Video track|Dati rilevanti|Relevant data|Magic|Edition entry|Capitoli|Chapters?|Menu)$/i.test(name) || /^(?:Traccia audio|Audio track)\b/i.test(name)) return "[ " + name + " ]";
    const pair = line.trim().match(/^(\S.*?)\s{2,}(\S.*)$/);
    if (!pair) return line;
    return pair[1].replace(/:\s*$/, "") + ": " + pair[2].replace(/^:\s*/, "");
  }).join("\n");
}
var init_avinaptic_report = __esm({
  "src/domain/avinaptic-report.ts"() {
    "use strict";
  }
});

// src/domain/audio.ts
function parseAudioTracks(report, rate) {
  const tracks = [];
  const descriptors = [...report.matchAll(/^(?:Traccia\s+n\.|Track\s*(?:n\.|#)?)\s*\d+\s*:\s*audio\s*\(([^)]+)\)[^{\r\n]*(?:\{([^}]+)\})?/gim)].map((match) => ({ codec: match[1].replace(/^A_/, ""), language: match[2] ?? "" }));
  let ordinal = 0;
  let track = null;
  const flush = () => {
    if (track && (track.codec || track.language || track.channels || track.bitrate !== null))
      tracks.push(track);
    track = null;
  };
  for (const raw of report.split(/\r?\n/)) {
    const line = raw.trim();
    const disc = line.match(/^AUDIO\s*:\s*(.+)$/i);
    if (disc) {
      flush();
      const parts = disc[1].split("/").map((value2) => value2.trim());
      tracks.push({ language: parts[0] ?? "", codec: parts[1] ?? "", channels: parts.find((value2) => /^\d+\.\d+$/.test(value2)) ?? "", bitrate: rate(parts.find((value2) => /(?:kbps|Mbps|kb\/s|Mb\/s)/i.test(value2)) ?? "") });
      continue;
    }
    if (/^Audio(?:\s*#?\d+)?$/i.test(line) || /^\[\s*(?:Traccia audio|Audio track)\b/i.test(line)) {
      flush();
      ordinal = Number(line.match(/(\d+)\s*\]?$/)?.[1]) || ordinal + 1;
      const descriptor = descriptors[ordinal - 1];
      track = { language: descriptor?.language ?? "", codec: descriptor?.codec ?? "", channels: "", bitrate: null };
      continue;
    }
    if (/^(?:General|Generale|Video|Text|Testo|Menu|Image|Other)(?:\s*#?\d+)?$/i.test(line) || /^\[/.test(line)) {
      flush();
      continue;
    }
    if (!track)
      continue;
    const pair = line.match(/^([^:]+):\s*(.+)$/);
    if (!pair)
      continue;
    const key = pair[1].trim().toLowerCase(), value = pair[2].trim();
    if (/^(?:language|lingua)$/.test(key))
      track.language = value;
    if (/^(?:format|formato|codec id)$/.test(key) && (!track.codec || key !== "codec id"))
      track.codec = value.replace(/^A_/, "");
    if (/^(?:channel\(s\)|channels|canali)$/.test(key))
      track.channels = value.match(/\d+(?:\.\d+)?/)?.[0] ?? value;
    if (/^(?:bit rate|bitrate|bitrate \(bs\)|nominal bit rate)$/.test(key))
      track.bitrate = rate(value);
  }
  flush();
  return tracks;
}
var init_audio = __esm({
  "src/domain/audio.ts"() {
    "use strict";
  }
});

// src/domain/technical.ts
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
  const unit = match[2].toLowerCase().replace(/^(k|m|g)?bps$/, (_all, prefix2) => `${prefix2 || ""}b/s`);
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
  const named = label.match(/(?:\b|FHD)(2160|1080|720|576|480)p\b/i)?.[1];
  const namedResolution = named ? Number(named) : null;
  const resolution = resolutionFromDimensions(width, height) ?? namedResolution ?? (/\b(?:4K)+\b/i.test(label) ? 2160 : null);
  const videoBytes = parseQuantity(video["stream size"], "bytes", italianReport);
  const duration = parseDuration(video.duration ?? general.duration);
  const explicitVideoBitrate = parseQuantity(video["bit rate"] ?? video["nominal bit rate"], "bitrate") ?? parseQuantity(summary, "bitrate");
  const videoBitrate2 = explicitVideoBitrate ?? (videoBytes !== null && duration !== null ? videoBytes * 8 / duration : null);
  const totalBytes = parseQuantity(general["file size"], "bytes", italianReport);
  const overallBitrate = parseQuantity(general["overall bit rate"], "bitrate") ?? (totalBytes !== null && duration !== null ? totalBytes * 8 / duration : null);
  const hdrHint = [video["hdr format"], label, summary].filter(Boolean).join(" ");
  const hdr = [
    /Dolby Vision|\bDV\b/i.test(hdrHint) ? "DV" : "",
    /HDR10\+|HDR10 Plus/i.test(hdrHint) ? "HDR10+" : "",
    /\bHDR10\b/i.test(hdrHint) ? "HDR10" : "",
    /\bHLG\b/i.test(hdrHint) ? "HLG" : ""
  ].filter(Boolean).join(" / ") || (/\bHDR\b/i.test(hdrHint) ? "HDR" : /\bSDR\b/i.test(hdrHint) ? "SDR" : "");
  const fpsMatch = video["frame rate"]?.match(/\d+(?:[.,]\d+)?/);
  return {
    codec,
    bitDepth: depth?.[1] ? Number(depth[1]) : null,
    resolution,
    width,
    height,
    videoBitrate: videoBitrate2,
    overallBitrate,
    videoBytes,
    totalBytes,
    duration,
    fps: fpsMatch?.[0] ? Number(fpsMatch[0].replace(",", ".")) : null,
    hdr,
    audio: parseAudioTracks(String(report ?? ""), (value) => parseQuantity(value, "bitrate")),
    bitrateEstimated: explicitVideoBitrate === null && videoBitrate2 !== null
  };
}
var RESOLUTION_PROFILES;
var init_technical = __esm({
  "src/domain/technical.ts"() {
    "use strict";
    init_audio();
    RESOLUTION_PROFILES = [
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
  }
});

// src/domain/bdinfo-report.ts
function byteCount(value) {
  const text = value?.match(/^([\d][\d, .]*)\s*bytes\b/i)?.[1];
  const count = text ? Number(text.replace(/\D/g, "")) : 0;
  return Number.isSafeInteger(count) && count > 0 ? count : null;
}
function clock(value) {
  const match = value?.match(/^(\d+):([0-5]\d):([0-5]\d(?:[.,]\d+)?)/);
  if (!match) return null;
  const seconds2 = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3].replace(",", "."));
  return seconds2 > 0 ? seconds2 : null;
}
function parseBdInfoReport(report, base) {
  const fields = /* @__PURE__ */ new Map();
  for (const line of report.split(/\r?\n/)) {
    const match = line.match(/^\s*([a-z][a-z ]*)\s*:\s*(.+)$/i);
    if (match && !fields.has(match[1].trim().toLowerCase())) fields.set(match[1].trim().toLowerCase(), match[2].trim());
  }
  const video = fields.get("video");
  if (!video || !/\.mpls\b/i.test(fields.get("playlist") ?? "") || !(fields.has("disc title") || fields.has("disc label") || fields.has("disc size"))) return null;
  const metadata = parseTechnicalReport("", video, video);
  const rate = video.split("/").map((part) => part.trim()).find((part) => /^[\d.,]+\s*(?:kbps|Mbps|Gbps|kb\/s|Mb\/s|Gb\/s)\b/i.test(part));
  const videoRate = rate?.replace(/^(\d{1,3}(?:,\d{3})+)(?=\s*(?:kbps|kb\/s)\b)/i, (value) => value.replace(/,/g, ""));
  const fps = video.match(/\/\s*(\d+(?:[.,]\d+)?)\s*fps\b/i)?.[1];
  return {
    ...base,
    codec: metadata.codec || base.codec,
    resolution: metadata.resolution ?? base.resolution,
    bitDepth: metadata.bitDepth ?? base.bitDepth,
    hdr: metadata.hdr || base.hdr,
    duration: clock(fields.get("length")),
    totalBytes: byteCount(fields.get("disc size")) ?? byteCount(fields.get("size")),
    overallBitrate: parseQuantity(fields.get("total bitrate"), "bitrate"),
    videoBitrate: parseQuantity(videoRate, "bitrate"),
    videoBytes: null,
    fps: fps ? Number(fps.replace(",", ".")) : null,
    bitrateEstimated: false
  };
}
var init_bdinfo_report = __esm({
  "src/domain/bdinfo-report.ts"() {
    "use strict";
    init_technical();
  }
});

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
  const clock2 = text.match(/\b(\d{1,3}):(\d{2}):(\d{2}(?:[.,]\d+)?)\b/);
  if (explicit?.[1]) return Number(explicit[1].replace(",", ".")) || null;
  return clock2?.[1] && clock2[2] && clock2[3] ? Number(clock2[1]) * 3600 + Number(clock2[2]) * 60 + Number(clock2[3].replace(",", ".")) : null;
}
function parseTextReport(report, label) {
  report = normalizeAvinapticReport(report);
  const base = parseTechnicalReport(report, label);
  const disc = parseBdInfoReport(report, base);
  if (disc) return disc;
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
var init_text_report = __esm({
  "src/domain/text-report.ts"() {
    "use strict";
    init_avinaptic_report();
    init_bdinfo_report();
    init_technical();
  }
});

// src/sites/dle/read.ts
function parseDleArticle(document2, value, definition9, profile) {
  const policy = createUrlPolicy(definition9, profile);
  let sourceUrl2 = policy.normalize(value);
  const id = policy.id(sourceUrl2);
  const canonical = document2.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? document2.querySelector('meta[property="og:url"]')?.getAttribute("content");
  if (canonical) {
    let target;
    try {
      target = policy.normalize(new URL(canonical, value).href, true);
    } catch {
    }
    if (target) {
      if (policy.id(target) !== id) throw new Error("L\u2019articolo restituito non corrisponde alla scheda richiesta.");
      sourceUrl2 = target;
    }
  }
  const label = clean2(document2.querySelector(profile.titleSelector)?.textContent);
  const body = document2.querySelector(profile.bodySelector);
  if (!body || !label) throw new Error("Articolo " + definition9.siteName + " non leggibile: verifica pagina e accesso.");
  const text = domText(body);
  const mediaKind = policy.mediaKind(document2, sourceUrl2, label, hasVideoReport(text));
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
  const reports = [...new Set([...body.querySelectorAll(".text_spoiler,pre,code")].filter((node) => node.id !== "thanks").map((node) => domText(node).trim()).filter((value2) => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(value2)))];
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
    articleUrl: sourceUrl2,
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
    sourceUrl: sourceUrl2,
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
var clean2;
var init_read = __esm({
  "src/sites/dle/read.ts"() {
    "use strict";
    init_archive_links();
    init_registry();
    init_text_report();
    init_release_identity();
    init_urls();
    init_video_scope();
    clean2 = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
  }
});

// src/sites/dle/config.json
var config_default4;
var init_config4 = __esm({
  "src/sites/dle/config.json"() {
    config_default4 = {
      maxRelated: 20,
      concurrency: 3,
      timeoutMs: 3e4,
      thanksEndpoint: "/engine/ajax/thanks.php",
      maxSearchPages: 2,
      searchPageSize: 15
    };
  }
});

// src/sites/dle/network.ts
function createDleClient(document2, value, definition9, profile, reader = parseDleArticle) {
  const policy = createUrlPolicy(definition9, profile);
  const origin = policy.checked(value).origin;
  const parser = document2.defaultView?.DOMParser ?? globalThis.DOMParser;
  async function request2(value2, init = {}) {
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
      signal: AbortSignal.timeout(config_default4.timeoutMs)
    });
    if (!response.ok) throw new Error(definition9.siteName + " non disponibile (HTTP " + response.status + ").");
    if (response.redirected || response.url && new URL(response.url).origin !== origin) throw new Error("Redirect del sito non autorizzato.");
    return response.text();
  }
  const readDocument4 = async (url) => new parser().parseFromString(await request2(url), "text/html");
  const read = async (url) => {
    const target = policy.normalize(url);
    return reader(await readDocument4(target), target, definition9, profile);
  };
  return { request: request2, read, readDocument: readDocument4 };
}
var init_network = __esm({
  "src/sites/dle/network.ts"() {
    "use strict";
    init_urls();
    init_read();
    init_config4();
  }
});

// src/sites/dle/article.ts
function createDleAdapter(definition9, profile, reader = parseDleArticle) {
  const policy = createUrlPolicy(definition9, profile);
  const states4 = /* @__PURE__ */ new WeakMap();
  const revisions2 = /* @__PURE__ */ new WeakMap();
  const fingerprint = (document2) => [profile.titleSelector, profile.bodySelector, profile.categorySelector].map((selector) => [...document2.querySelectorAll(selector)].map((node) => node.innerHTML).join("\n")).join("\n");
  const snapshot = (state2) => ({
    ...state2.primary.snapshot,
    variants: [...state2.pages.values()].flatMap((page) => page.snapshot.variants),
    warnings: [.../* @__PURE__ */ new Set([...state2.warnings, ...[...state2.pages.values()].flatMap((page) => page.snapshot.warnings ?? [])])]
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
    const state2 = stateFor(document2, value);
    const revision = (revisions2.get(document2) ?? 0) + 1;
    revisions2.set(document2, revision);
    const primary = state2.primary;
    const targets = /* @__PURE__ */ new Map();
    const canDiscover = primary.identity.year && (primary.identity.mediaKind !== "tv" || primary.identity.seasons.length);
    const seasonsKnownInPage = Boolean(primary.identity.year) && primary.identity.mediaKind === "tv" && primary.snapshot.variants.length > 0 && primary.snapshot.variants.every((variant) => Number.isSafeInteger(variant.season) && variant.season >= 0);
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
    else if (!seasonsKnownInPage) state2.warnings.push("Altre codifiche non aggregate: anno o stagione non identificati.");
    const client3 = createDleClient(document2, value, definition9, profile, reader);
    if (canDiscover && !targets.size && profile.searchResultSelector) {
      let pages2 = 1;
      for (let page = 1; page <= Math.min(pages2, config_default4.maxSearchPages); page++) {
        const url = new URL("/index.php", policy.canonicalOrigin);
        url.search = new URLSearchParams({
          do: "search",
          subaction: "search",
          story: primary.identity.title,
          titleonly: "3",
          full_search: "1",
          all_word_seach: "1",
          search_start: String(page),
          result_from: String((page - 1) * config_default4.searchPageSize + 1)
        }).toString();
        try {
          const results2 = await client3.readDocument(url.href);
          collect(results2, profile.searchResultSelector);
          for (const control of results2.querySelectorAll("[onclick]")) {
            const number = Number(control.getAttribute("onclick")?.match(/\blist_submit\(\s*(\d+)\s*\)/)?.[1]);
            if (Number.isInteger(number) && number > pages2) pages2 = number;
          }
          if (targets.size >= config_default4.maxRelated) break;
        } catch (reason) {
          state2.warnings.push("Ricerca codifiche del titolo non disponibile: " + (reason instanceof Error ? reason.message : "errore"));
          break;
        }
      }
      if (pages2 > config_default4.maxSearchPages) state2.warnings.push("Ricerca codifiche limitata a " + config_default4.maxSearchPages + " pagine.");
    }
    if (targets.size > config_default4.maxRelated) state2.warnings.push("Lettura limitata a " + config_default4.maxRelated + " codifiche dello stesso titolo.");
    const selected = [...targets.values()].slice(0, config_default4.maxRelated);
    const results = new Array(selected.length);
    let next = 0;
    async function worker() {
      while (next < selected.length) {
        const index = next++;
        try {
          const page = await client3.read(selected[index]);
          if (sameIdentity(primary.identity, page.identity)) results[index] = page;
        } catch (reason) {
          state2.warnings.push("Codifica collegata non letta: " + (reason instanceof Error ? reason.message : "errore"));
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(config_default4.concurrency, selected.length) }, worker));
    if (revisions2.get(document2) !== revision || fingerprint(document2) !== state2.fingerprint) return readPage5(document2, value);
    const pages = /* @__PURE__ */ new Map([[primary.snapshot.sourceUrl, primary]]);
    for (const page of results) if (page) pages.set(page.snapshot.sourceUrl, page);
    const updated = { ...state2, pages };
    states4.set(document2, updated);
    return snapshot(updated);
  }
  async function thankSelected4(document2, value, variantKeys) {
    const state2 = stateFor(document2, value);
    const selected = [...new Set(variantKeys)];
    const variants = snapshot(state2).variants;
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
      state2.pages.set(page.snapshot.sourceUrl, page);
      if (page.snapshot.sourceUrl === state2.primary.snapshot.sourceUrl) state2.primary = page;
    };
    for (const [articleUrl, keys] of groups) {
      const variant = variants.find((variant2) => variant2.key === keys[0]);
      try {
        let page = await client3.read(articleUrl);
        if (!sameIdentity(state2.primary.identity, page.identity)) throw new Error("Titolo, anno o stagione cambiati: aggiorna JSpider.");
        if (fingerprint(document2) !== state2.fingerprint) throw new Error("Articolo modificato: aggiorna JSpider.");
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
            await client3.request(policy.canonicalOrigin + config_default4.thanksEndpoint, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
              body: new URLSearchParams({ thanks: "tanksForNews", news_id: variant.articleId }).toString()
            });
          } catch (reason) {
            postError = reason;
          }
          page = await client3.read(articleUrl);
          if (!sameIdentity(state2.primary.identity, page.identity)) throw new Error("Titolo, anno o stagione cambiati: aggiorna JSpider.");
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
    if (revisions2.get(document2) === revision && fingerprint(document2) === state2.fingerprint) states4.set(document2, state2);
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
var init_article = __esm({
  "src/sites/dle/article.ts"() {
    "use strict";
    init_release_identity();
    init_urls();
    init_read();
    init_network();
    init_video_scope();
    init_config4();
  }
});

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
    const label = [button?.getAttribute("title")?.trim(), packageName].filter(Boolean).join(" ");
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
var init_read2 = __esm({
  "src/sites/hditaliabits/read.ts"() {
    "use strict";
    init_read();
  }
});

// src/sites/hditaliabits/profile.json
var profile_default;
var init_profile = __esm({
  "src/sites/hditaliabits/profile.json"() {
    profile_default = {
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
  }
});

// src/sites/hditaliabits/module.ts
var definition, hdiItaliaBitsModule;
var init_module = __esm({
  "src/sites/hditaliabits/module.ts"() {
    "use strict";
    init_catalog2();
    init_article();
    init_read2();
    init_profile();
    definition = requireSiteDefinition("hditaliabits");
    hdiItaliaBitsModule = {
      definition,
      article: createDleAdapter(definition, profile_default, parseHdiArticle)
    };
  }
});

// src/sites/clubnews/profile.json
var profile_default2;
var init_profile2 = __esm({
  "src/sites/clubnews/profile.json"() {
    profile_default2 = {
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
  }
});

// src/sites/clubnews/module.ts
var definition2, clubNewsModule;
var init_module2 = __esm({
  "src/sites/clubnews/module.ts"() {
    "use strict";
    init_catalog2();
    init_article();
    init_profile2();
    definition2 = requireSiteDefinition("clubnews");
    clubNewsModule = {
      definition: definition2,
      article: createDleAdapter(definition2, profile_default2)
    };
  }
});

// src/sites/ctrlhits/profile.json
var profile_default3;
var init_profile3 = __esm({
  "src/sites/ctrlhits/profile.json"() {
    profile_default3 = {
      titleSelector: "#news-title",
      bodySelector: "#maincontent > .postpadding",
      relatedSelector: ".relate2 > li > a[href]",
      thanksSelector: ".thanksbtn[onclick]",
      categorySelector: "#maincontent > .postpadding > .desc a[href]",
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
  }
});

// src/sites/ctrlhits/module.ts
var definition3, ctrlHitsModule;
var init_module3 = __esm({
  "src/sites/ctrlhits/module.ts"() {
    "use strict";
    init_catalog2();
    init_article();
    init_profile3();
    definition3 = requireSiteDefinition("ctrlhits");
    ctrlHitsModule = {
      definition: definition3,
      article: createDleAdapter(definition3, profile_default3)
    };
  }
});

// src/sites/mondowarezz/profile.json
var profile_default4;
var init_profile4 = __esm({
  "src/sites/mondowarezz/profile.json"() {
    profile_default4 = {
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
  }
});

// src/sites/mondowarezz/module.ts
var definition4, mondowarezzModule;
var init_module4 = __esm({
  "src/sites/mondowarezz/module.ts"() {
    "use strict";
    init_catalog2();
    init_article();
    init_profile4();
    definition4 = requireSiteDefinition("mondowarezz");
    mondowarezzModule = {
      definition: definition4,
      article: createDleAdapter(definition4, profile_default4)
    };
  }
});

// src/sites/lostplanet/profile.json
var profile_default5;
var init_profile5 = __esm({
  "src/sites/lostplanet/profile.json"() {
    profile_default5 = {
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
  }
});

// src/sites/lostplanet/module.ts
var definition5, lostPlanetModule;
var init_module5 = __esm({
  "src/sites/lostplanet/module.ts"() {
    "use strict";
    init_catalog2();
    init_article();
    init_profile5();
    definition5 = requireSiteDefinition("lostplanet");
    lostPlanetModule = { definition: definition5, article: createDleAdapter(definition5, profile_default5) };
  }
});

// src/sites/oltreilparadiso/scope.json
var scope_default;
var init_scope = __esm({
  "src/sites/oltreilparadiso/scope.json"() {
    scope_default = {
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
  }
});

// src/sites/oltreilparadiso/urls.ts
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
  return isEpisodicTitle(label) || scope_default.tvPaths.some((prefix2) => new URL(value).pathname.startsWith(prefix2)) ? "tv" : "movie";
}
function articleId(value) {
  return new URL(normalizeArticleUrl(value)).pathname.match(/\/(\d+)-[^/]+\.html$/)[1];
}
var definition6;
var init_urls2 = __esm({
  "src/sites/oltreilparadiso/urls.ts"() {
    "use strict";
    init_catalog2();
    init_video_scope();
    init_scope();
    definition6 = requireSiteDefinition("oltreilparadiso");
  }
});

// src/sites/oltreilparadiso/read.ts
function plainText(node) {
  return domText(node).replace(/\[\/?(?:b|i|u)\]/gi, "").replace(/\[\/?(?:center|code|quote|spoiler)(?:[=\s][^\]]*)?\]/gi, "\n");
}
function parseArticle(document2, value) {
  const sourceUrl2 = normalizeArticleUrl(value);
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
  const path = new URL(sourceUrl2).pathname;
  const preferred = scope_default.tvPaths.some((prefix2) => path.startsWith(prefix2)) ? "tv" : scope_default.moviePaths.some((prefix2) => path.startsWith(prefix2)) ? "movie" : null;
  const knownVideo = [...scope_default.moviePaths, ...scope_default.tvPaths, ...scope_default.videoPaths].some((prefix2) => path.startsWith(prefix2));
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
  const id = articleId(sourceUrl2);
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
    articleUrl: sourceUrl2,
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
      sourceUrl: sourceUrl2,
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
var clean3;
var init_read3 = __esm({
  "src/sites/oltreilparadiso/read.ts"() {
    "use strict";
    init_archive_links();
    init_registry();
    init_text_report();
    init_urls2();
    init_video_scope();
    init_release_identity();
    init_release_identity();
    clean3 = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
  }
});

// src/sites/search-url.ts
function configuredSearchUrl(config, origin, title, year, page) {
  const url = new URL(config.path, origin);
  for (const [name, value] of Object.entries(config.parameters)) {
    for (const entry of typeof value === "string" ? [value] : value) url.searchParams.append(name, entry);
  }
  const trimmed = title.trim();
  url.searchParams.set(config.queryParameter, trimmed.length < 3 ? (trimmed + " " + year).trim() : trimmed);
  url.searchParams.set(config.pageParameter, String(page));
  if (config.pageParameter === "search_start" && config.parameters.full_search === "1") {
    url.searchParams.set("result_from", String((page - 1) * config.pageSize + 1));
  }
  return url.href;
}
var init_search_url = __esm({
  "src/sites/search-url.ts"() {
    "use strict";
  }
});

// src/sites/oltreilparadiso/search.config.json
var search_config_default;
var init_search_config = __esm({
  "src/sites/oltreilparadiso/search.config.json"() {
    search_config_default = {
      path: "/index.php",
      queryParameter: "story",
      pageParameter: "search_start",
      pageSize: 12,
      parameters: {
        do: "search",
        subaction: "search",
        full_search: "1",
        titleonly: "3",
        showposts: "0",
        all_word_seach: "0",
        "catlist[]": [
          "2",
          "49",
          "128",
          "132",
          "4",
          "5",
          "6",
          "7",
          "9",
          "89",
          "53",
          "129",
          "88",
          "52",
          "97",
          "130",
          "51",
          "87",
          "157",
          "176",
          "143",
          "160",
          "161",
          "162",
          "165",
          "171",
          "172",
          "153",
          "80",
          "135",
          "136",
          "10",
          "99",
          "8",
          "100",
          "54",
          "126",
          "13",
          "118",
          "14",
          "79",
          "131",
          "138",
          "16",
          "15",
          "102",
          "19",
          "41",
          "50",
          "69",
          "70",
          "71",
          "72"
        ]
      },
      resultSelector: "main .card__title a[href]"
    };
  }
});

// src/sites/oltreilparadiso/discovery.ts
function searchUrl(primary, page) {
  return configuredSearchUrl(search_config_default, primary.snapshot.sourceUrl, primary.identity.title, primary.identity.year, page);
}
async function discoverVersions(primary, read) {
  const warnings = [], pages = [];
  if (!primary.identity.year) return { pages, warnings: ["Ricerca delle altre codifiche saltata: anno dell\u2019articolo non identificato."] };
  if (primary.identity.mediaKind === "tv" && !primary.identity.seasons.length) {
    return { pages, warnings: ["Altre codifiche non aggregate: stagione non identificata nel titolo. La versione corrente resta disponibile."] };
  }
  const candidates2 = /* @__PURE__ */ new Map();
  let pageCount = 1;
  for (let page = 1; page <= Math.min(pageCount, MAX_PAGES); page++) {
    try {
      const document2 = await read(searchUrl(primary, page));
      const anchors = [...document2.querySelectorAll(search_config_default.resultSelector)];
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
          if (potentialMatch(primary.identity, identityFromLabel(anchor.textContent ?? "", kind))) candidates2.set(id, url);
        } catch {
        }
      }
      for (const element of document2.querySelectorAll("[onclick]")) {
        const number = Number(element.getAttribute("onclick")?.match(/\blist_submit\(\s*(\d+)\s*\)/)?.[1]);
        if (Number.isInteger(number) && number > pageCount) pageCount = number;
      }
      if (candidates2.size >= MAX_ARTICLES) break;
    } catch (reason) {
      warnings.push("Altre codifiche non disponibili: " + (reason instanceof Error ? reason.message : "errore di lettura"));
      break;
    }
  }
  if (pageCount > MAX_PAGES || candidates2.size > MAX_ARTICLES) warnings.push("Ricerca limitata a 3 pagine e 20 articoli dello stesso titolo.");
  const targets = [...candidates2.values()].slice(0, MAX_ARTICLES);
  const results = new Array(targets.length);
  let next = 0;
  const worker = async () => {
    while (next < targets.length) {
      const index = next++;
      try {
        const target = targets[index];
        const candidate2 = parseArticle(await read(target), target);
        if (sameIdentity(primary.identity, candidate2.identity)) results[index] = candidate2;
      } catch (reason) {
        warnings.push("Codifica collegata non letta: " + (reason instanceof Error ? reason.message : "errore di lettura"));
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, worker));
  for (const result2 of results) if (result2) pages.push(result2);
  return { pages, warnings };
}
var MAX_PAGES, MAX_ARTICLES, CONCURRENCY;
var init_discovery = __esm({
  "src/sites/oltreilparadiso/discovery.ts"() {
    "use strict";
    init_read3();
    init_urls2();
    init_search_url();
    init_search_config();
    MAX_PAGES = 3;
    MAX_ARTICLES = 20;
    CONCURRENCY = 3;
  }
});

// src/sites/oltreilparadiso/article.ts
function readPage(document2, value) {
  const live = parseArticle(document2, value);
  const state2 = states.get(document2);
  if (!state2 || state2.sourceUrl !== live.snapshot.sourceUrl || state2.markup !== markup(document2) || !sameIdentity(state2.primary.identity, live.identity)) return live.snapshot;
  return {
    ...live.snapshot,
    variants: [live, ...state2.pages].flatMap((page) => page.snapshot.variants),
    warnings: [
      ...live.snapshot.warnings ?? [],
      ...state2.warnings,
      ...state2.pages.flatMap((page) => page.snapshot.warnings ?? [])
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
var states, revisions, markup, oltreIlParadisoAdapter;
var init_article2 = __esm({
  "src/sites/oltreilparadiso/article.ts"() {
    "use strict";
    init_discovery();
    init_read3();
    init_urls2();
    states = /* @__PURE__ */ new WeakMap();
    revisions = /* @__PURE__ */ new WeakMap();
    markup = (document2) => (document2.querySelector("article.page .page__header")?.innerHTML ?? "") + "\n" + (document2.querySelector("article.page .page__text")?.innerHTML ?? "");
    oltreIlParadisoAdapter = {
      id: definition6.siteId,
      name: definition6.siteName,
      patterns: [...definition6.articleMatches],
      matches: matchesArticleUrl,
      normalizeUrl: normalizeArticleUrl,
      readPage,
      loadPage
    };
  }
});

// src/sites/oltreilparadiso/module.ts
var oltreIlParadisoModule;
var init_module6 = __esm({
  "src/sites/oltreilparadiso/module.ts"() {
    "use strict";
    init_article2();
    init_urls2();
    init_search_config();
    oltreIlParadisoModule = { definition: definition6, article: oltreIlParadisoAdapter, searchConfiguration: search_config_default };
  }
});

// src/sites/ddlitalia/article.ts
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
  const sourceUrl2 = normalizeUrl(value);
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
  const articleId2 = new URL(sourceUrl2).pathname.match(/^\/(\d+)-/)[1];
  const variant = {
    key: "ddlitalia:" + articleId2,
    packageName: raw,
    articleUrl: sourceUrl2,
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
    sourceUrl: sourceUrl2,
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
  const state2 = states2.get(document2);
  if (!state2 || state2.sourceUrl !== live.sourceUrl || !sameTitle(live, state2.pages.get(live.sourceUrl))) return live;
  if (state2.markup !== markup2(document2)) {
    state2.pages.set(live.sourceUrl, live);
    state2.markup = markup2(document2);
  }
  return { ...state2.pages.get(live.sourceUrl), variants: [...state2.pages.values()].flatMap((page) => page.variants), warnings: [...state2.warnings] };
}
function client(document2) {
  const fetcher = document2.defaultView?.fetch?.bind(document2.defaultView) ?? globalThis.fetch;
  const request2 = async (url, init = {}) => {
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
    const d = new parser().parseFromString(await request2(target), "text/html");
    return { document: d, snapshot: readDocument(d, target) };
  };
  return { request: request2, page };
}
function related(document2, primary) {
  const reference = identity(primary.variants[0].packageName, domText(document2.querySelector("#full-story")));
  return [...new Set([...document2.querySelectorAll(".relate2 a[href],a.small_news[href],#full-story a[href]")].flatMap((anchor) => {
    try {
      const target = normalizeUrl(new URL(anchor.getAttribute("href") ?? "", primary.sourceUrl).href);
      if (target === primary.sourceUrl) return [];
      const label = clean4(anchor.querySelector(".relatedtitle")?.textContent ?? anchor.querySelector("img[alt]")?.getAttribute("alt") ?? anchor.textContent);
      const candidate2 = identity(label);
      return candidate2.year === reference.year && candidate2.mediaKind === reference.mediaKind && candidate2.seasons.join(",") === reference.seasons.join(",") && reference.aliases.includes(normalized(candidate2.title)) ? [target] : [];
    } catch {
      return [];
    }
  }))];
}
async function loadPage2(document2, value) {
  const live = readDocument(document2, value);
  const previous = states2.get(document2);
  const primary = previous?.sourceUrl === live.sourceUrl && previous.markup === markup2(document2) && sameTitle(live, previous.pages.get(live.sourceUrl)) ? previous.pages.get(live.sourceUrl) : live;
  const state2 = { sourceUrl: primary.sourceUrl, markup: markup2(document2), pages: /* @__PURE__ */ new Map([[primary.sourceUrl, primary]]), warnings: [] };
  const targets = related(document2, primary);
  if (targets.length > MAX_RELATED) state2.warnings.push("Mostrati al massimo 20 articoli collegati.");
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
        state2.warnings.push("Articolo collegato non letto: " + (reason instanceof Error ? reason.message : "errore sconosciuto"));
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, results.length) }, reader));
  for (const page of results) if (page) state2.pages.set(page.sourceUrl, page);
  if (markup2(document2) !== state2.markup) return readPage2(document2, value);
  const latest = states2.get(document2);
  if (latest?.sourceUrl === state2.sourceUrl && latest.markup === state2.markup && sameTitle(primary, latest.pages.get(state2.sourceUrl))) {
    for (const [target, page] of latest.pages) {
      const captured = state2.pages.get(target);
      const requested = target === state2.sourceUrl || targets.slice(0, MAX_RELATED).includes(target);
      if (requested && (!captured || captured.variants.some((variant) => variant.locked)) && !page.variants.some((variant) => variant.locked) && sameTitle(primary, page)) {
        state2.pages.set(target, page);
      }
    }
  }
  states2.set(document2, state2);
  return readPage2(document2, value);
}
async function thankSelected(document2, value, variantKeys) {
  const current = readPage2(document2, value);
  const keys = [...new Set(variantKeys)];
  if (!keys.length || keys.some((key) => !current.variants.some((variant) => variant.key === key))) {
    throw new Error("Seleziona versioni disponibili prima di ringraziare.");
  }
  const existing = states2.get(document2);
  const state2 = existing?.sourceUrl === current.sourceUrl && sameTitle(current, existing.pages.get(current.sourceUrl)) ? existing : {
    sourceUrl: current.sourceUrl,
    markup: markup2(document2),
    pages: /* @__PURE__ */ new Map([[current.sourceUrl, current]]),
    warnings: []
  };
  const network = client(document2);
  const thanked = [], already = [];
  const failed = [];
  for (const key of keys) {
    const variant = current.variants.find((item2) => item2.key === key);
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
      state2.pages.set(fresh.sourceUrl, fresh);
      (wasLocked ? thanked : already).push(key);
    } catch (reason) {
      failed.push({ key, error: reason instanceof Error ? reason.message : "Ringraziamento non riuscito." });
    }
  }
  states2.set(document2, state2);
  return { context: readPage2(document2, value), thanks: { thanked, already, failed } };
}
var definition7, ORIGIN, MAX_RELATED, states2, clean4, normalized, ddlItaliaAdapter;
var init_article3 = __esm({
  "src/sites/ddlitalia/article.ts"() {
    "use strict";
    init_archive_links();
    init_registry();
    init_text_report();
    init_catalog2();
    init_video_scope();
    definition7 = requireSiteDefinition("ddlitalia");
    ORIGIN = definition7.origins[0];
    MAX_RELATED = 20;
    states2 = /* @__PURE__ */ new WeakMap();
    clean4 = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
    normalized = (value) => clean4(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    ddlItaliaAdapter = {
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
  }
});

// src/sites/ddlitalia/module.ts
var ddlItaliaModule;
var init_module7 = __esm({
  "src/sites/ddlitalia/module.ts"() {
    "use strict";
    init_catalog2();
    init_article3();
    ddlItaliaModule = {
      definition: requireSiteDefinition("ddlitalia"),
      article: ddlItaliaAdapter
    };
  }
});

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
async function resolveLfiCrypt(value, request2) {
  const collectorUrl = normalizeLfiCryptUrl(value);
  if (!collectorUrl) throw new Error("Raccoglitore LFiCrypt non valido.");
  const raw = await request2(collectorUrl);
  if (raw === null || typeof raw !== "object" || Array.isArray(raw) || raw.ok !== true || !Array.isArray(raw.links) || raw.links.length > 1e4) {
    throw new Error("LFiCrypt non ha restituito una lista di link valida.");
  }
  const links = [...new Set(raw.links.map(normalizeArchiveUrl).filter((link) => link !== null))];
  if (!links.length) throw new Error("Nessun link Filestore o Terabytez disponibile nel raccoglitore LFiCrypt.");
  return links;
}
var init_lficrypt = __esm({
  "src/sites/laforestaincantata/lficrypt.ts"() {
    "use strict";
    init_archive_links();
  }
});

// src/sites/laforestaincantata/urls.ts
function normalizeUrl2(value) {
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port || url.pathname !== "/index.php" || url.searchParams.getAll("newsid").length !== 1 || !/^[1-9]\d*$/.test(url.searchParams.get("newsid") ?? "")) {
    throw new Error("Apri un articolo della Foresta Incantata.");
  }
  url.protocol = "https:";
  if (!definition8.origins.includes(url.origin)) throw new Error("Dominio Foresta non supportato.");
  return url.origin + "/index.php?newsid=" + url.searchParams.get("newsid");
}
var definition8;
var init_urls3 = __esm({
  "src/sites/laforestaincantata/urls.ts"() {
    "use strict";
    init_catalog2();
    definition8 = requireSiteDefinition("laforestaincantata");
  }
});

// src/sites/laforestaincantata/article.ts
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
  const sourceUrl2 = normalizeUrl2(value);
  const articleId2 = new URL(sourceUrl2).searchParams.get("newsid") ?? "";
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
      articleUrl: sourceUrl2,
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
    sourceUrl: sourceUrl2,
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
  const state2 = states3.get(document2);
  if (!state2 || state2.sourceUrl !== live.sourceUrl || !sameTitle2(state2.identity, snapshotIdentity(live))) return live;
  if (state2.liveMarkup !== markup3(document2)) {
    state2.liveMarkup = markup3(document2);
    state2.pages.set(live.sourceUrl, live);
  }
  const primary = state2.pages.get(live.sourceUrl) ?? live;
  return {
    ...primary,
    variants: [...state2.pages.values()].flatMap((page) => page.variants),
    warnings: [...state2.warnings]
  };
}
function client2(document2, sourceUrl2) {
  const origin = new URL(normalizeUrl2(sourceUrl2)).origin;
  const fetcher = document2.defaultView?.fetch?.bind(document2.defaultView) ?? globalThis.fetch;
  if (typeof fetcher !== "function") throw new Error("Connessione al sito non disponibile.");
  const request2 = async (url, init = {}) => {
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
    return readDocument2(new parser().parseFromString(await request2(target), "text/html"), target);
  };
  const resolve = async (context) => {
    for (const variant of context.variants) {
      const links = [...variant.links];
      const errors = [];
      delete variant.linkError;
      for (const collector of variant.collectors ?? []) {
        if (normalizeInteractiveCollectorUrl(collector)) continue;
        try {
          links.push(...await resolveLfiCrypt(collector, async (target) => JSON.parse(await request2(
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
  return { request: request2, page, resolve };
}
function related2(document2, sourceUrl2) {
  const anchors = [...document2.querySelectorAll("#lfi-similar-section a[href],#ajax-articolisimili a[href],#full-story a[href]")];
  return [...new Set(anchors.flatMap((anchor) => {
    try {
      const url = normalizeUrl2(new URL(anchor.getAttribute("href") ?? "", sourceUrl2).href);
      return url === sourceUrl2 ? [] : [url];
    } catch {
      return [];
    }
  }))];
}
async function loadPage3(document2, value) {
  const live = readDocument2(document2, value);
  const network = client2(document2, value);
  const primary = await network.resolve(live);
  const state2 = {
    sourceUrl: primary.sourceUrl,
    identity: snapshotIdentity(primary),
    liveMarkup: markup3(document2),
    pages: /* @__PURE__ */ new Map([[primary.sourceUrl, primary]]),
    warnings: []
  };
  const candidates2 = related2(document2, primary.sourceUrl);
  if (candidates2.length > 20) state2.warnings.push("Mostrati al massimo 20 articoli collegati.");
  const targets = candidates2.slice(0, 20);
  const results = new Array(targets.length);
  let next = 0;
  const reader = async () => {
    while (next < targets.length) {
      const index = next++;
      const target = targets[index];
      if (!target) continue;
      try {
        const page = await network.page(target);
        if (sameTitle2(state2.identity, snapshotIdentity(page))) {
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
  for (const result2 of results) {
    if (result2?.page) state2.pages.set(result2.target, result2.page);
    if (result2?.error) state2.warnings.push(result2.error);
  }
  states3.set(document2, state2);
  return readPage3(document2, value);
}
async function thankSelected2(document2, value, variantKeys) {
  const current = readPage3(document2, value);
  const selection = [...new Set(variantKeys)];
  if (!selection.length || selection.some((key) => !current.variants.some((variant) => variant.key === key))) {
    throw new Error("Seleziona versioni disponibili prima di ringraziare.");
  }
  const existing = states3.get(document2);
  const state2 = existing && existing.sourceUrl === current.sourceUrl ? existing : {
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
    const variant = current.variants.find((item2) => item2.key === key);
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
      state2.pages.set(target, fresh);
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
          state2.liveMarkup = markup3(document2);
        }
      }
    } catch (reason) {
      const error = reason instanceof Error ? reason.message : "Ringraziamento non riuscito.";
      failed.push(...selectedKeys.map((key) => ({ key, error })));
    }
  }
  states3.set(document2, state2);
  return { context: readPage3(document2, value), thanks: { thanked, already, failed, replacements } };
}
var siteDefinition, states3, clean5, normalized2, laForestaAdapter;
var init_article4 = __esm({
  "src/sites/laforestaincantata/article.ts"() {
    "use strict";
    init_archive_links();
    init_registry();
    init_catalog2();
    init_video_scope();
    init_lficrypt();
    init_text_report();
    init_urls3();
    siteDefinition = requireSiteDefinition("laforestaincantata");
    states3 = /* @__PURE__ */ new WeakMap();
    clean5 = (value) => String(value ?? "").replace(/[\t \u00a0]+/g, " ").trim();
    normalized2 = (value) => clean5(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    laForestaAdapter = {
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
  }
});

// src/sites/laforestaincantata/module.ts
var laForestaModule;
var init_module8 = __esm({
  "src/sites/laforestaincantata/module.ts"() {
    "use strict";
    init_catalog2();
    init_article4();
    laForestaModule = {
      definition: requireSiteDefinition("laforestaincantata"),
      article: laForestaAdapter
    };
  }
});

// src/sites/titanhd/article.ts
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
  const record4 = value;
  return [record4, ...flattenStructured(record4["@graph"])];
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
  return [...panel.querySelectorAll(".vm-tile")].find((item2) => item2.querySelector("strong")?.textContent?.trim() === "Video");
}
function structuredMedia(document2) {
  return [...document2.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
    try {
      return flattenStructured(JSON.parse(script.textContent ?? ""));
    } catch {
      return [];
    }
  }).find((item2) => {
    const values = Array.isArray(item2["@type"]) ? item2["@type"] : [item2["@type"]];
    return values.some((value) => value === "Movie" || value === "TVSeries");
  }) ?? {};
}
function readDocument3(document2, value) {
  const sourceUrl2 = pageUrl(value);
  const media = structuredMedia(document2);
  const types = Array.isArray(media["@type"]) ? media["@type"] : [media["@type"]];
  const mediaKind = types.includes("Movie") ? "movie" : types.includes("TVSeries") ? "tv" : "";
  const imdbId = [...document2.querySelectorAll("a[href]")].flatMap((anchor) => {
    try {
      const url = new URL(anchor.getAttribute("href") ?? "", sourceUrl2);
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
    const summary = [...videoTile(panel)?.querySelectorAll("span") ?? []].map((item2) => item2.textContent ?? "").join(" ");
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
    sourceUrl: sourceUrl2,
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
  const sourceUrl2 = pageUrl(value);
  const knownEntries = new Map(entries(document2).map((entry) => [entry.key, entry]));
  const keys = [...new Set(variantKeys)];
  if (!keys.length || keys.some((key) => !knownEntries.has(key))) {
    throw new Error("Seleziona versioni disponibili prima di ringraziare.");
  }
  const mediaId = document2.querySelector(".rel-picker[data-media-id]")?.getAttribute("data-media-id");
  if (!mediaId || typeof globalThis.fetch !== "function") {
    throw new Error("Dati per il ringraziamento non disponibili. Aggiorna la pagina.");
  }
  const request2 = async (url, options) => {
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
    const response = await request2(sourceUrl2, { method: "GET" });
    if (response.url && pageUrl(response.url) !== sourceUrl2) throw new Error("Pagina cambiata durante il ringraziamento.");
    const snapshotDocument = new DOMParser().parseFromString(await response.text(), "text/html");
    if (snapshotDocument.querySelector(".rel-picker[data-media-id]")?.getAttribute("data-media-id") !== mediaId) {
      throw new Error("Pagina del titolo non disponibile. Accedi al sito e riprova.");
    }
    const context = readDocument3(snapshotDocument, sourceUrl2);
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
      await request2("https://titanhd.space/api/media/thanks", {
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
var siteDefinition2, refreshedPages, titanHdAdapter;
var init_article5 = __esm({
  "src/sites/titanhd/article.ts"() {
    "use strict";
    init_archive_links();
    init_technical();
    init_catalog2();
    siteDefinition2 = requireSiteDefinition("titanhd");
    refreshedPages = /* @__PURE__ */ new WeakMap();
    titanHdAdapter = {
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
  }
});

// src/sites/titanhd/module.ts
var titanHdModule;
var init_module9 = __esm({
  "src/sites/titanhd/module.ts"() {
    "use strict";
    init_catalog2();
    init_article5();
    titanHdModule = {
      definition: requireSiteDefinition("titanhd"),
      article: titanHdAdapter
    };
  }
});

// src/sites/registry.ts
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
var siteModules;
var init_registry2 = __esm({
  "src/sites/registry.ts"() {
    "use strict";
    init_module();
    init_module2();
    init_module3();
    init_module4();
    init_module5();
    init_module6();
    init_module7();
    init_module8();
    init_module9();
    siteModules = [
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
  }
});

// src/search/offers.ts
function hostAvailability(variant) {
  if (selectArchiveLinks(variant.links, ["terabytez.org"]).length) return "available";
  return variant.locked || !variant.linksLoaded || Boolean(variant.collectors?.length) ? "locked" : "absent";
}
function offersFromSnapshot(query2, snapshot, articleUrl, body = "", includeAbsent = false) {
  const titleAliases = [.../* @__PURE__ */ new Set([...snapshot.titleAliases ?? [], ...identityFromLabel(snapshot.title, snapshot.mediaKind || query2.mediaKind, body, snapshot.imdbId).aliases])];
  const verifiedSnapshot = { ...snapshot, titleAliases };
  return snapshot.variants.flatMap((variant) => {
    const identity3 = matchesGlobalIdentity(query2, verifiedSnapshot, variant);
    const host = hostAvailability(variant);
    if (!identity3.matches || host === "absent" && !includeAbsent) return [];
    const canThank = snapshot.supportsThanks && Boolean(variant.locked);
    const technical = variant.technical;
    const hasMetrics = [
      technical.duration,
      technical.videoBitrate,
      technical.overallBitrate,
      technical.totalBytes,
      technical.videoBytes,
      technical.width
    ].some((value) => value !== null && value > 0);
    const metadataLocked = canThank && (snapshot.thanksMode === "unlock-container" || !hasMetrics);
    return [{
      id: [snapshot.siteId, articleUrl, variant.key].map(encodeURIComponent).join("|"),
      siteId: snapshot.siteId,
      siteName: snapshot.siteName,
      articleUrl,
      sourceKey: variant.key,
      snapshot: { titleAliases, title: snapshot.title, year: snapshot.year, mediaKind: snapshot.mediaKind, imdbId: snapshot.imdbId },
      variant: { ...variant, articleUrl },
      host,
      ...identity3.provisional ? { identityUncertain: true } : {},
      ...canThank ? { canThank: true, thanksHint: snapshot.thanksHint } : {},
      ...metadataLocked ? { metadataLocked: true } : {}
    }];
  });
}
var init_offers = __esm({
  "src/search/offers.ts"() {
    "use strict";
    init_release_identity();
    init_archive_links();
    init_identity();
  }
});

// src/domain/season-filter.ts
function readSeasonExclusions(value) {
  if (value === void 0) return [];
  if (!Array.isArray(value) || value.some((season) => season !== null && (typeof season !== "number" || !Number.isSafeInteger(season) || season < 0))) throw new Error("Filtro stagioni non valido.");
  return [...new Set(value)];
}

// src/search/background.ts
init_config();

// src/domain/video-comparison.ts
function videoBitrate(info) {
  return info.videoBitrate && info.videoBitrate > 0 ? info.videoBitrate : info.videoBytes && info.duration && info.duration > 0 ? info.videoBytes * 8 / info.duration : 0;
}
function totalBitrate(info) {
  return info.overallBitrate && info.overallBitrate > 0 ? info.overallBitrate : info.totalBytes && info.duration && info.duration > 0 ? info.totalBytes * 8 / info.duration : 0;
}

// src/search/comparison/targets.ts
init_identity();
var unlockKey = (offer) => JSON.stringify([offer.siteId, offer.articleUrl, offer.sourceKey]);
function exactArticleIdentity(query2, snapshot, variant) {
  return snapshot.mediaKind === query2.mediaKind && matchesGlobalIdentity(query2, snapshot, variant).matches && Boolean(query2.imdbId && query2.imdbId === snapshot.imdbId || query2.year && query2.year === snapshot.year);
}
function needsComparisonRead(state2, offer) {
  const reference = state2.comparison?.reference;
  if (!reference?.length) return false;
  const unknownSeason = state2.query.mediaKind === "tv" && offer.variant.season === void 0;
  const sameSeason = unknownSeason || reference.some((ref) => (ref.variant.season ?? null) === (offer.variant.season ?? null));
  const sameResolution = offer.metadataLocked || !offer.variant.technical.resolution || reference.some((ref) => ref.variant.technical.resolution === offer.variant.technical.resolution);
  return sameSeason && sameResolution && Boolean(offer.metadataLocked || !offer.variant.technical.resolution || !videoBitrate(offer.variant.technical) || state2.query.limitMbps > 0 && !totalBitrate(offer.variant.technical));
}
function canAutoUnlock(state2, offer) {
  if (state2.comparison?.stopped || !needsComparisonRead(state2, offer) || !offer.canThank || !offer.variant.locked || !exactArticleIdentity(state2.query, offer.snapshot, offer.variant)) return false;
  if (state2.comparison.attempts[unlockKey(offer)]) return false;
  const site = state2.sites.find((site2) => site2.siteId === offer.siteId);
  return !site || ["complete", "empty"].includes(site.status);
}

// src/search/comparison/merge.ts
function mergeReference(state2, siteId, offers) {
  const reference = state2.comparison?.reference.filter((ref) => ref.siteId === siteId) ?? [];
  const incoming = new Map(offers.map((offer) => [offer.id, offer]));
  const merged = new Map([...reference, ...offers].map((offer) => [offer.id, offer]));
  for (const ref of reference) {
    const fresh = incoming.get(ref.id);
    if (!fresh || fresh.metadataLocked || !ref.variant.locked && fresh.variant.locked) {
      merged.set(ref.id, ref);
      continue;
    }
    merged.set(ref.id, {
      ...fresh,
      ...ref,
      host: fresh.host,
      canThank: Boolean(fresh.canThank),
      metadataLocked: false,
      variant: { ...fresh.variant, packageName: ref.variant.packageName, technical: ref.variant.technical, ...ref.variant.season !== void 0 ? { season: ref.variant.season } : {} }
    });
  }
  return [...merged.values()];
}

// src/search/background.ts
init_catalog2();

// src/search/browser-transport.ts
init_config();
init_catalog2();
var progressRequests = /* @__PURE__ */ new Map();
function receiveSearchProgress(requestId, tabId) {
  const request2 = typeof requestId === "string" ? progressRequests.get(requestId) : void 0;
  if (!request2 || request2.tabId !== tabId) return false;
  request2.notify();
  return true;
}
var siteQueues = /* @__PURE__ */ new Map();
var ownedTabsKey = "jspider.globalSearch.ownedTabs";
var ownershipReady;
var ownershipWrites = Promise.resolve();
var ownedTabs = /* @__PURE__ */ new Map();
var activationListenerRegistered = false;
function registerActivationListener() {
  if (activationListenerRegistered || typeof chrome === "undefined" || !chrome.tabs?.onActivated) return;
  activationListenerRegistered = true;
  chrome.tabs.onActivated.addListener(({ tabId }) => {
    const record4 = ownedTabs.get(tabId);
    if (record4 && !record4.userOwned) {
      record4.userOwned = true;
      void saveOwnership().catch(() => void 0);
    }
  });
}
registerActivationListener();
async function removeUntouchedTab(record4, recovering = false) {
  const tab = await chrome.tabs.get(record4.id).catch(() => void 0);
  const accessed = record4.initialLastAccessed !== void 0 && tab?.lastAccessed !== void 0 && tab.lastAccessed > record4.initialLastAccessed;
  if (tab && (!recovering || record4.initialLastAccessed !== void 0) && !record4.userOwned && !accessed && !tab.active && tab.url === record4.initialUrl && new URL(tab.url).origin === record4.origin) {
    await chrome.tabs.remove(record4.id).catch(() => void 0);
  }
}
function recoverOwnedSearchTabs() {
  registerActivationListener();
  ownershipReady ??= (async () => {
    const value = (await chrome.storage.session.get(ownedTabsKey))[ownedTabsKey];
    if (!Array.isArray(value)) return;
    for (const candidate2 of value) {
      if (!candidate2 || typeof candidate2 !== "object") continue;
      const record4 = candidate2;
      if (typeof record4.id !== "number" || typeof record4.origin !== "string" || typeof record4.initialUrl !== "string") continue;
      try {
        const configured = requireSiteDefinitionForOrigin(record4.origin);
        if (configured && record4.initialUrl === `${record4.origin}/`) await removeUntouchedTab(record4, true);
      } catch {
      }
    }
    await chrome.storage.session.remove(ownedTabsKey);
  })().catch((error) => {
    ownershipReady = void 0;
    throw error;
  });
  return ownershipReady;
}
function requireSiteDefinitionForOrigin(origin) {
  return siteDefinitions.some((definition9) => definition9.origins.includes(origin));
}
function saveOwnership() {
  const value = [...ownedTabs.values()];
  const next = ownershipWrites.catch(() => void 0).then(() => value.length ? chrome.storage.session.set({ [ownedTabsKey]: value }) : chrome.storage.session.remove(ownedTabsKey));
  ownershipWrites = next;
  return next;
}
function abortError() {
  return new Error("Ricerca annullata.");
}
function checkAbort(signal) {
  if (signal?.aborted) throw abortError();
}
function delay(ms, signal) {
  return interruptible(new Promise((resolve) => setTimeout(resolve, ms)), signal);
}
function interruptible(task, signal, timeoutMs) {
  return new Promise((resolve, reject) => {
    const abort = () => finish(() => reject(abortError()));
    let timer;
    const finish = (done) => {
      if (timer) clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      done();
    };
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    signal?.addEventListener("abort", abort, { once: true });
    if (timeoutMs !== void 0) timer = setTimeout(() => finish(() => reject(new Error("Tempo massimo di ricerca superato."))), timeoutMs);
    task.then((result2) => finish(() => resolve(result2)), (error) => finish(() => reject(error)));
  });
}
async function readyTab(tabId, origins, siteId, signal) {
  const deadline = Date.now() + config_default.tabReadyTimeoutMs;
  while (Date.now() < deadline) {
    checkAbort(signal);
    const tab = await chrome.tabs.get(tabId);
    const allowed = tab.url && origins.includes(new URL(tab.url).origin);
    if (tab.status === "complete" && !allowed) throw new Error("Il sito ha reindirizzato a un indirizzo non autorizzato.");
    if (allowed) {
      try {
        const response = await interruptible(chrome.tabs.sendMessage(tabId, { target: "content", action: "search.ping", siteId }), signal, Math.min(config_default.requestTimeoutMs, Math.max(1, deadline - Date.now())));
        if (!response?.ok) throw new Error("Il contenuto del sito non supporta la ricerca. Ricarica la scheda.");
        return;
      } catch (error) {
        if (!/receiving end does not exist|could not establish connection/i.test(String(error))) throw error;
      }
    }
    await delay(config_default.pollIntervalMs, signal);
  }
  throw new Error("Tempo massimo di caricamento del sito superato.");
}
async function probeExistingTab(tabId, siteId, origins, signal) {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab.discarded || tab.frozen || !tab.url || !origins.includes(new URL(tab.url).origin)) return false;
    const reply = await interruptible(chrome.tabs.sendMessage(tabId, { target: "content", action: "search.ping", siteId }), signal, config_default.existingTabProbeTimeoutMs);
    return reply?.ok === true && reply.data === true;
  } catch {
    checkAbort(signal);
    return false;
  }
}
async function withSiteTab(siteId, callback, options = {}) {
  const definition9 = requireSiteDefinition(siteId);
  const previous = siteQueues.get(siteId) ?? Promise.resolve();
  const task = previous.catch(() => void 0).then(async () => {
    checkAbort(options.signal);
    await recoverOwnedSearchTabs();
    let owned;
    try {
      const tabs = await chrome.tabs.query({ url: definition9.origins.map((origin) => `${origin}/*`) });
      let tabId;
      for (const candidate2 of tabs) {
        if (candidate2.id !== void 0 && candidate2.url && definition9.origins.includes(new URL(candidate2.url).origin) && await probeExistingTab(candidate2.id, siteId, definition9.origins, options.signal)) {
          tabId = candidate2.id;
          break;
        }
      }
      if (tabId === void 0) {
        checkAbort(options.signal);
        const origin = definition9.origins[0];
        if (!origin) throw new Error("Nessuna origine configurata per il sito.");
        const created = await chrome.tabs.create({ url: `${origin}/`, active: false });
        if (created.id !== void 0) {
          owned = { id: created.id, origin, initialUrl: `${origin}/`, ...created.lastAccessed !== void 0 ? { initialLastAccessed: created.lastAccessed } : {} };
          ownedTabs.set(created.id, owned);
          await saveOwnership();
        }
        tabId = created.id;
      }
      if (tabId === void 0) throw new Error("Impossibile aprire la scheda del sito.");
      await readyTab(tabId, definition9.origins, siteId, options.signal);
      checkAbort(options.signal);
      if (options.waitForCompletion) return await callback(tabId);
      return await interruptible(callback(tabId), options.signal, options.timeoutMs ?? config_default.siteTimeoutMs);
    } finally {
      if (owned) {
        await removeUntouchedTab(owned);
        ownedTabs.delete(owned.id);
        await saveOwnership();
      }
    }
  });
  siteQueues.set(siteId, task);
  void task.finally(() => {
    if (siteQueues.get(siteId) === task) siteQueues.delete(siteId);
  }).catch(() => void 0);
  return interruptible(task, options.signal);
}
async function browserSearchSite(siteId, query2, signal, onProgress = () => void 0) {
  const definition9 = requireSiteDefinition(siteId);
  const requestId = crypto.randomUUID();
  return withSiteTab(siteId, async (tabId) => {
    progressRequests.set(requestId, { tabId, notify: onProgress });
    const cancel = () => {
      void chrome.tabs.sendMessage(tabId, { target: "content", action: "search.cancel", requestId }).catch(() => void 0);
    };
    signal?.addEventListener("abort", cancel, { once: true });
    let timer;
    try {
      timer = setTimeout(cancel, config_default.siteTimeoutMs);
      const deadline = Date.now() + config_default.tabReadyTimeoutMs;
      let response;
      while (true) {
        checkAbort(signal);
        try {
          response = await chrome.tabs.sendMessage(tabId, { target: "content", action: "search.run", siteId, query: query2, requestId });
          break;
        } catch (error) {
          if (!/receiving end does not exist|could not establish connection/i.test(String(error)) || Date.now() >= deadline) throw error;
          await delay(config_default.pollIntervalMs, signal);
        }
      }
      const envelope = response;
      if (!envelope?.ok || !envelope.data) {
        const message = typeof envelope?.error === "string" ? envelope.error : envelope?.error?.message;
        throw new Error(message || "Il sito non ha restituito una risposta valida.");
      }
      if (envelope.data.siteId !== siteId || !["complete", "empty", "error", "authentication-required"].includes(envelope.data.status) || !Array.isArray(envelope.data.offers)) throw new Error("Risultato del sito non valido.");
      return { ...envelope.data, siteId, siteName: definition9.siteName };
    } finally {
      progressRequests.delete(requestId);
      if (timer) clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
    }
  }, signal ? { signal } : {});
}

// src/search/background.ts
var activeStatuses = /* @__PURE__ */ new Set(["queued", "searching", "analyzing"]);
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function validateGlobalQuery(value) {
  if (!value || typeof value !== "object") throw new Error("Ricerca non valida.");
  const query2 = value;
  if (typeof query2.title !== "string" || !query2.title.trim() || query2.title.trim().length > 200) throw new Error("Inserisci un titolo valido (massimo 200 caratteri).");
  if (typeof query2.year !== "string" || query2.year !== "" && !/^\d{4}$/.test(query2.year)) throw new Error("Anno non valido.");
  if (query2.mediaKind !== "movie" && query2.mediaKind !== "tv") throw new Error("Tipo di contenuto non valido.");
  if (typeof query2.profile !== "string" || !["4k1080", "manual"].includes(query2.profile)) throw new Error("Profilo non valido.");
  if (typeof query2.limitMbps !== "number" || !Number.isFinite(query2.limitMbps) || query2.limitMbps < 0) throw new Error("Limite bitrate non valido.");
  if (query2.season !== void 0 && (typeof query2.season !== "number" || !Number.isInteger(query2.season) || query2.season < 1)) throw new Error("Stagione non valida.");
  if (query2.imdbId !== void 0 && (typeof query2.imdbId !== "string" || query2.imdbId !== "" && !/^tt\d{5,12}$/.test(query2.imdbId))) throw new Error("Identificativo IMDb non valido.");
  return {
    title: query2.title.trim(),
    year: query2.year,
    mediaKind: query2.mediaKind,
    profile: query2.profile,
    limitMbps: query2.limitMbps,
    ...query2.season !== void 0 ? { season: query2.season } : {},
    ...query2.imdbId ? { imdbId: query2.imdbId } : {}
  };
}
var SearchSessions = class {
  constructor(ports) {
    this.ports = ports;
  }
  ports;
  running = /* @__PURE__ */ new Map();
  comparisonClaims = /* @__PURE__ */ new Map();
  storageQueue = Promise.resolve();
  serialized(operation) {
    const next = this.storageQueue.catch(() => void 0).then(operation);
    this.storageQueue = next;
    return next;
  }
  now() {
    return this.ports.now?.() ?? Date.now();
  }
  async start(value, reference) {
    const query2 = validateGlobalQuery(value);
    const state2 = {
      id: this.ports.createId?.() ?? crypto.randomUUID(),
      query: query2,
      sites: this.ports.sites.map((site) => ({ ...site, status: "queued", offers: reference?.filter((ref) => ref.siteId === site.siteId) ?? [] })),
      ...reference?.length ? { comparison: { reference: structuredClone(reference), attempts: {} } } : {},
      done: this.ports.sites.length === 0
    };
    const execution = { cancelled: false, controllers: /* @__PURE__ */ new Set() };
    this.running.set(state2.id, execution);
    try {
      await this.serialized(() => this.ports.write({ state: state2, createdAt: this.now() }));
    } catch (error) {
      this.running.delete(state2.id);
      throw error;
    }
    const initial = structuredClone(state2);
    void this.execute(state2.id, query2, execution).catch(async (error) => {
      execution.cancelled = true;
      execution.controllers.forEach((controller) => controller.abort());
      await this.finishPending(state2.id, `Ricerca interrotta: ${errorMessage(error)}`).catch(() => void 0);
    }).finally(() => {
      this.running.delete(state2.id);
    });
    return initial;
  }
  async get(id) {
    if (typeof id !== "string" || !id) throw new Error("Sessione di ricerca non valida.");
    return this.serialized(async () => {
      const record4 = await this.ports.read(id);
      if (!record4 || this.now() - record4.createdAt >= this.ports.sessionLifetimeMs) return null;
      if (record4.state.comparison) {
        let changed = false;
        for (const [key, attempt] of Object.entries(record4.state.comparison.attempts)) {
          if (attempt.status === "running" && ![...this.comparisonClaims.entries()].some(([claim, value]) => claim.startsWith(id + "|") && value === key)) {
            record4.state.comparison.attempts[key] = { status: "failed", error: "Lettura interrotta: esito del ringraziamento incerto. Nessun tentativo automatico ripetuto." };
            changed = true;
          }
        }
        if (changed) await this.ports.write(record4);
      }
      if (!record4.state.done && !this.running.has(id)) {
        this.completePending(record4.state, "Ricerca interrotta dal riavvio del servizio. Avvia una nuova ricerca.");
        await this.ports.write(record4);
      }
      return structuredClone(record4.state);
    });
  }
  replaceArticle(id, offerId, offers) {
    return this.serialized(async () => {
      const record4 = await this.ports.read(id);
      if (!record4 || this.now() - record4.createdAt >= this.ports.sessionLifetimeMs) throw new Error("Ricerca non pi\xF9 disponibile.");
      const site = record4.state.sites.find((item2) => item2.offers.some((offer) => offer.id === offerId));
      const original = site?.offers.find((offer) => offer.id === offerId);
      if (!site || !original) throw new Error("Articolo non pi\xF9 disponibile nella ricerca.");
      if (offers.some((offer) => offer.siteId !== site.siteId || offer.articleUrl !== original.articleUrl)) throw new Error("Versioni di un altro articolo.");
      const first = site.offers.findIndex((offer) => offer.articleUrl === original.articleUrl);
      const others = site.offers.filter((offer) => offer.articleUrl !== original.articleUrl);
      others.splice(first, 0, ...offers);
      site.offers = mergeReference(record4.state, site.siteId, others);
      if (site.status === "complete" || site.status === "empty") {
        site.status = others.length ? "complete" : "empty";
        delete site.message;
        if (!offers.length) site.message = "Articolo riletto: nessuna versione compatibile con la ricerca e Terabytez.";
        else if (others.some((offer) => offer.identityUncertain)) site.message = "Metadati incompleti: alcune offerte sono provvisorie.";
      }
      await this.ports.write(record4);
      return structuredClone(record4.state);
    });
  }
  claimComparisonUnlock(id, offerId) {
    return this.serialized(async () => {
      const record4 = await this.ports.read(id);
      if (!record4 || this.now() - record4.createdAt >= this.ports.sessionLifetimeMs) return null;
      const comparison = record4.state.comparison, offer = record4.state.sites.flatMap((site) => site.offers).find((offer2) => offer2.id === offerId);
      if (!comparison || !offer || !canAutoUnlock(record4.state, offer) || Object.values(comparison.attempts).some((attempt) => attempt.status === "running")) return null;
      const key = unlockKey(offer), claim = id + "|" + offerId;
      comparison.attempts[key] = { status: "running" };
      this.comparisonClaims.set(claim, key);
      try {
        await this.ports.write(record4);
      } catch (error) {
        this.comparisonClaims.delete(claim);
        throw error;
      }
      return structuredClone(offer);
    });
  }
  finishComparisonUnlock(id, offerId, error) {
    return this.serialized(async () => {
      const claim = id + "|" + offerId, key = this.comparisonClaims.get(claim);
      if (!key) return;
      try {
        const record4 = await this.ports.read(id);
        if (!record4?.state.comparison) return;
        record4.state.comparison.attempts[key] = error ? { status: "failed", error } : { status: "done" };
        await this.ports.write(record4);
      } finally {
        this.comparisonClaims.delete(claim);
      }
    });
  }
  stopComparison(id) {
    return this.serialized(async () => {
      const record4 = await this.ports.read(id);
      if (!record4?.state.comparison) return;
      record4.state.comparison.stopped = true;
      await this.ports.write(record4);
    });
  }
  async cancel(id) {
    const execution = this.running.get(id);
    if (execution) {
      execution.cancelled = true;
      execution.controllers.forEach((controller) => controller.abort());
    }
    await this.stopComparison(id);
    await this.finishPending(id, "Ricerca annullata.");
    return this.get(id);
  }
  completePending(state2, message) {
    state2.sites = state2.sites.map((site) => activeStatuses.has(site.status) ? { ...site, status: "error", offers: mergeReference(state2, site.siteId, []), message } : site);
    state2.done = true;
  }
  finishPending(id, message) {
    return this.serialized(async () => {
      const record4 = await this.ports.read(id);
      if (record4) {
        this.completePending(record4.state, message);
        await this.ports.write(record4);
      }
    });
  }
  updateSite(id, siteId, execution, update) {
    return this.serialized(async () => {
      if (execution.cancelled || this.running.get(id) !== execution) return;
      const record4 = await this.ports.read(id);
      if (!record4 || record4.state.done) return;
      if (update.status === "analyzing" && !record4.state.sites.some((site) => site.siteId === siteId && (site.status === "searching" || site.status === "analyzing"))) return;
      record4.state.sites = record4.state.sites.map((site) => site.siteId === siteId ? { ...site, ...update, ...update.offers ? { offers: mergeReference(record4.state, siteId, update.offers) } : {}, siteId, siteName: site.siteName } : site);
      record4.state.done = record4.state.sites.every((site) => !activeStatuses.has(site.status));
      await this.ports.write(record4);
    });
  }
  async execute(id, query2, execution) {
    let cursor = 0;
    const worker = async () => {
      while (!execution.cancelled) {
        const site = this.ports.sites[cursor++];
        if (!site) return;
        await this.updateSite(id, site.siteId, execution, { status: "searching" });
        if (execution.cancelled) return;
        const controller = new AbortController();
        execution.controllers.add(controller);
        let timer;
        try {
          const result2 = await Promise.race([
            this.ports.runSite(site.siteId, query2, controller.signal, () => {
              void this.updateSite(id, site.siteId, execution, { status: "analyzing" }).catch(() => void 0);
            }),
            new Promise((_, reject) => {
              timer = setTimeout(() => {
                reject(new Error("Tempo massimo di ricerca superato."));
                controller.abort();
              }, this.ports.siteTimeoutMs);
              controller.signal.addEventListener("abort", () => reject(new Error("Ricerca annullata.")), { once: true });
            })
          ]);
          await this.updateSite(id, site.siteId, execution, result2);
        } catch (error) {
          await this.updateSite(id, site.siteId, execution, { status: "error", offers: [], message: errorMessage(error) });
        } finally {
          if (timer) clearTimeout(timer);
          execution.controllers.delete(controller);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(this.ports.sites.length, Math.max(1, this.ports.parallelSites)) }, worker));
  }
};
var keyPrefix = "jspider.globalSearch.";
var sessions;
function browserSessions() {
  sessions ??= new SearchSessions({
    sites: siteDefinitions,
    parallelSites: config_default.parallelSites,
    siteTimeoutMs: config_default.siteTimeoutMs,
    sessionLifetimeMs: config_default.sessionLifetimeMs,
    read: async (id) => (await chrome.storage.session.get(`${keyPrefix}${id}`))[`${keyPrefix}${id}`],
    write: async (record4) => {
      await chrome.storage.session.set({ [`${keyPrefix}${record4.state.id}`]: record4 });
    },
    runSite: browserSearchSite
  });
  return sessions;
}
async function startGlobalSearch(query2, reference) {
  validateGlobalQuery(query2);
  await recoverOwnedSearchTabs();
  const stored = await chrome.storage.session.get(null);
  const expired = Object.entries(stored).filter(([key, value]) => {
    const record4 = value;
    return key.startsWith(keyPrefix) && record4 && typeof record4.createdAt === "number" && Date.now() - record4.createdAt >= config_default.sessionLifetimeMs;
  }).map(([key]) => key);
  if (expired.length) await chrome.storage.session.remove(expired);
  return browserSessions().start(query2, reference);
}
async function getGlobalSearch(id) {
  await recoverOwnedSearchTabs();
  return browserSessions().get(id);
}
function replaceSearchArticle(id, offerId, offers) {
  return browserSessions().replaceArticle(id, offerId, offers);
}
function cancelGlobalSearch(id) {
  return browserSessions().cancel(id);
}
var claimComparisonUnlock = (id, offerId) => browserSessions().claimComparisonUnlock(id, offerId);
var finishComparisonUnlock = (id, offerId, error) => browserSessions().finishComparisonUnlock(id, offerId, error);
var stopComparison = (id) => browserSessions().stopComparison(id);

// src/search/article-unlock.ts
init_registry2();
init_offers();
init_identity();
var pending = /* @__PURE__ */ new Map();
async function unlockSearchArticle(id, offerId, options) {
  const state2 = await getGlobalSearch(id);
  if (!state2) throw new Error("Ricerca non pi\xF9 disponibile: ripeti la ricerca.");
  const offer = state2.sites.flatMap((site) => site.offers).find((item2) => item2.id === offerId);
  if (options?.exact && offer && !exactArticleIdentity(state2.query, offer.snapshot, offer.variant)) throw new Error("Identit\xE0 non certa: ringraziamento automatico escluso.");
  if (!offer?.canThank || !offer.variant.locked) throw new Error("Articolo da ringraziare non disponibile nella ricerca.");
  const key = JSON.stringify([id, offer.siteId, offer.articleUrl]);
  const existing = pending.get(key);
  if (existing) return existing;
  const operation = (async () => {
    const result2 = await withSiteTab(offer.siteId, async (tabId) => {
      const response = await chrome.tabs.sendMessage(tabId, {
        target: "content",
        action: "search.article",
        siteId: offer.siteId,
        url: offer.articleUrl,
        ...options?.exact ? { requireExactIdentity: true } : {},
        thank: true,
        variantKeys: [offer.sourceKey],
        expectedQuery: state2.query,
        ...offer.metadataLocked ? { expandContainer: true } : {}
      });
      if (!response?.ok || !response.data) throw new Error(response?.error?.message || "Ringraziamento non riuscito.");
      return response.data;
    }, { waitForCompletion: true });
    if (result2.thanks.failed.length) throw new Error(result2.thanks.failed.map((item2) => item2.error).join(" "));
    const fresh = result2.context;
    const adapter = siteModules.find((site) => site.definition.siteId === offer.siteId)?.article;
    if (!adapter || fresh.siteId !== offer.siteId || adapter.normalizeUrl(fresh.sourceUrl) !== adapter.normalizeUrl(offer.articleUrl)) {
      throw new Error("L\u2019articolo restituito non corrisponde a quello richiesto.");
    }
    const keys = result2.thanks.replacements?.[offer.sourceKey] ?? [offer.sourceKey];
    const unlocked = fresh.variants.filter((variant) => keys.includes(variant.key));
    if (!unlocked.length || unlocked.some((variant) => variant.locked)) throw new Error("Il sito non ha ancora sbloccato la versione. Riprova.");
    if (!unlocked.some((variant) => matchesGlobalIdentity(state2.query, fresh, variant).matches)) {
      throw new Error("Identit\xE0 dell\u2019articolo cambiata: ripeti la ricerca.");
    }
    return replaceSearchArticle(id, offerId, offersFromSnapshot(state2.query, fresh, offer.articleUrl));
  })();
  pending.set(key, operation);
  try {
    return await operation;
  } finally {
    if (pending.get(key) === operation) pending.delete(key);
  }
}

// src/search/comparison/reference.ts
init_registry2();
init_offers();
function createComparisonReference(query2, snapshot, keys) {
  const site = siteModules.find((site2) => site2.definition.siteId === snapshot?.siteId);
  if (!site?.article || !site.article.matches(snapshot.sourceUrl) || !Array.isArray(snapshot.variants) || !keys.length) throw new Error("Seleziona le versioni della scheda da confrontare.");
  const url = site.article.normalizeUrl(snapshot.sourceUrl);
  const reference = offersFromSnapshot(query2, { ...snapshot, variants: snapshot.variants.filter((variant) => keys.includes(variant.key)) }, url, "", true);
  if (reference.length !== new Set(keys).size) throw new Error("Il titolo o le versioni selezionate non corrispondono alla scheda. Rileggi la pagina.");
  if (reference.some((ref) => ref.metadataLocked || !ref.variant.technical.resolution || !videoBitrate(ref.variant.technical))) throw new Error("Carica prima le versioni e i MediaInfo della scheda, poi seleziona quelle da confrontare.");
  return structuredClone(reference);
}

// src/search/comparison/background.ts
async function handleComparison(message, sender) {
  const page = new URL(sender.url ?? "https://invalid.invalid");
  const own = new URL(chrome.runtime.getURL("sidebar.html"));
  if (page.origin !== own.origin || page.host !== own.host || page.protocol !== own.protocol || !["/sidebar.html", "/search.html"].includes(page.pathname)) throw new Error("Il confronto si avvia solo da JSpider.");
  if (message.action === "comparison.open") {
    if (page.pathname !== "/sidebar.html") throw new Error("Avvia il confronto dalla sidebar.");
    const query2 = validateGlobalQuery(message.query), keys = Array.isArray(message.keys) ? message.keys.filter((key) => typeof key === "string") : [];
    const seasonExclusions = readSeasonExclusions(message.seasonExclusions);
    const reference = createComparisonReference(query2, message.snapshot, keys);
    const source = reference[0].snapshot;
    const anchored = { ...query2, year: query2.year || source.year, ...!query2.imdbId && source.imdbId ? { imdbId: source.imdbId } : {} };
    const state2 = await startGlobalSearch(anchored, reference);
    const params = new URLSearchParams({ comparison: state2.id });
    if (seasonExclusions.length) params.set("seasonExclusions", JSON.stringify(seasonExclusions));
    try {
      await chrome.tabs.create({ url: chrome.runtime.getURL("search.html?" + params) });
    } catch (error) {
      await stopComparison(state2.id);
      throw error;
    }
    return { id: state2.id };
  }
  const id = String(message.id ?? "");
  if (message.action === "comparison.stop") {
    await stopComparison(id);
    return getGlobalSearch(id);
  }
  if (message.action !== "comparison.unlock") throw new Error("Azione confronto non valida.");
  const offerId = String(message.offerId ?? ""), claimed = await claimComparisonUnlock(id, offerId);
  if (!claimed) return getGlobalSearch(id);
  try {
    await unlockSearchArticle(id, offerId, { exact: true });
    await finishComparisonUnlock(id, offerId);
  } catch (error) {
    await finishComparisonUnlock(id, offerId, error instanceof Error ? error.message : String(error));
  }
  return getGlobalSearch(id);
}

// src/search/selection.ts
init_archive_links();
function isOfferSelectable(offer) {
  return offer.host !== "absent" && !offer.metadataLocked;
}

// src/search/collection.ts
init_identity();
init_archive_links();
function offerKey(siteId, articleUrl, key) {
  return [siteId, articleUrl, key].map(encodeURIComponent).join("|");
}
function collectionSnapshot(selection) {
  return {
    siteId: "global-search",
    siteName: "Ricerca globale",
    sourceUrl: selection.offers[0]?.articleUrl ?? "",
    title: selection.query.title,
    year: selection.query.year,
    mediaKind: selection.query.mediaKind,
    imdbId: selection.query.imdbId ?? "",
    supportsThanks: true,
    thanksMode: "selection",
    thanksHint: "Conferma le versioni: vengono ringraziati soltanto gli articoli selezionati. Sono ammessi solo link Terabytez.",
    variants: selection.offers.map((offer) => ({
      ...offer.variant,
      key: offer.id,
      articleUrl: offer.articleUrl,
      links: selectArchiveLinks(offer.variant.links, ["terabytez.org"]),
      ...offer.host === "absent" ? { linkError: offer.variant.linkError || "Terabytez non disponibile: deseleziona questa versione e scegli un\u2019alternativa." } : {}
    }))
  };
}
function uniqueArchiveOffers(offers) {
  const seen = /* @__PURE__ */ new Set();
  const urls2 = /* @__PURE__ */ new Set();
  return offers.filter((offer) => {
    const links = selectArchiveLinks(offer.variant.links, ["terabytez.org"]).sort();
    if (!links.length) return true;
    const signature = JSON.stringify(links);
    if (seen.has(signature)) return false;
    if (links.some((link) => urls2.has(link))) throw new Error("Le versioni selezionate condividono parte dei link: scegli una sola sorgente.");
    seen.add(signature);
    links.forEach((link) => urls2.add(link));
    return true;
  });
}
function collectionSources(selection, variants) {
  return variants.map((variant) => {
    const offer = selection.offers.find((offer2) => offer2.id === variant.key);
    if (!offer) throw new Error("Provenienza della versione non disponibile: ripeti la ricerca.");
    return { key: variant.key, siteId: offer.siteId, articleUrl: offer.articleUrl, sourceVariantKey: offer.sourceKey };
  });
}
function invalidateOffers(selection, invalid, message) {
  const ids = new Set(invalid.map((offer) => offer.id));
  return { ...selection, offers: selection.offers.map((offer) => ids.has(offer.id) ? {
    ...offer,
    host: "absent",
    variant: { ...offer.variant, links: [], linksLoaded: false, locked: true, collectors: [], linkError: message }
  } : offer) };
}
function mergeArticleResult(selection, oldOffers, result2) {
  const replacements = {};
  const updated = [];
  const failed = result2.thanks.failed.map((item2) => ({
    key: oldOffers.find((offer) => offer.sourceKey === item2.key)?.id ?? item2.key,
    error: item2.error
  }));
  for (const old of oldOffers) {
    const keys = result2.thanks.replacements?.[old.sourceKey] ?? [old.sourceKey];
    const fresh = result2.context.variants.filter((variant) => keys.includes(variant.key));
    if (!fresh.length) {
      failed.push({ key: old.id, error: "Versione non pi\xF9 disponibile: ripeti la ricerca." });
      updated.push(invalidateOffers({ ...selection, offers: [old] }, [old], "Versione non pi\xF9 disponibile: ripeti la ricerca.").offers[0]);
      continue;
    }
    if (fresh.some((variant) => !matchesGlobalIdentity(selection.query, result2.context, variant).matches)) {
      failed.push({ key: old.id, error: "Identit\xE0 dell\u2019articolo cambiata: ripeti la ricerca." });
      updated.push(invalidateOffers({ ...selection, offers: [old] }, [old], "Identit\xE0 dell\u2019articolo cambiata: ripeti la ricerca.").offers[0]);
      continue;
    }
    const next = fresh.map((variant) => ({
      ...old,
      id: offerKey(old.siteId, old.articleUrl, variant.key),
      sourceKey: variant.key,
      snapshot: { title: result2.context.title, year: result2.context.year, mediaKind: result2.context.mediaKind, imdbId: result2.context.imdbId },
      variant,
      host: selectArchiveLinks(variant.links, ["terabytez.org"]).length ? "available" : variant.locked || variant.collectors?.length ? "locked" : "absent"
    }));
    if (next.every((offer) => offer.host === "absent")) failed.push({ key: old.id, error: "Terabytez non disponibile nella versione sbloccata." });
    replacements[old.id] = next.map((offer) => offer.id);
    updated.push(...next);
  }
  const oldIds = new Set(oldOffers.map((offer) => offer.id));
  return {
    selection: { ...selection, offers: [...selection.offers.filter((offer) => !oldIds.has(offer.id)), ...updated] },
    replacements,
    failed
  };
}

// src/search/collection-background.ts
var prefix = "jspider.collection.";
var pending2 = /* @__PURE__ */ new Map();
async function save(selection) {
  await chrome.storage.session.set({ [prefix + selection.id]: selection });
}
async function getCollection(id) {
  const stored = (await chrome.storage.session.get(prefix + id))[prefix + id];
  if (!stored || stored.id !== id || !Array.isArray(stored.offers)) throw new Error("Raccolta non pi\xF9 disponibile: ripeti la ricerca globale.");
  return stored;
}
function collectionFollowSelections(collection, variants, resolvedPaths) {
  return variants.map((variant) => {
    const offer = collection.offers.find((candidate2) => candidate2.id === variant.key);
    if (!offer) throw new Error("Provenienza della versione non disponibile: ripeti la ricerca.");
    const resolution = variant.technical.resolution;
    if (resolution !== 1080 && resolution !== 2160) throw new Error("Qualit\xE0 Follow non valida.");
    const articleUrl = offer.articleUrl;
    const resolvedPath = resolvedPaths.get(variant.key);
    if (!resolvedPath && offer.host !== "available") {
      throw new Error("Percorso di consegna Follow non risolto: sblocca il contenitore selezionato.");
    }
    return {
      key: variant.key,
      siteId: offer.siteId,
      articleUrl,
      sourceVariantKey: offer.sourceKey,
      quality: `${resolution}p`,
      deliveryPath: resolvedPath ?? {
        type: "direct",
        entryUrl: articleUrl,
        lastUnlockedUrl: articleUrl
      }
    };
  });
}
async function importSearchSelection(id, ids) {
  const state2 = await getGlobalSearch(id);
  if (!state2) throw new Error("Ricerca non pi\xF9 disponibile.");
  const uniqueIds = [...new Set(ids)];
  const all = state2.sites.flatMap((site) => site.offers);
  if (!uniqueIds.length || uniqueIds.some((id2) => !all.some((offer) => offer.id === id2 && isOfferSelectable(offer)))) throw new Error("Seleziona versioni disponibili nella ricerca.");
  const offers = uniqueArchiveOffers(all.filter((offer) => uniqueIds.includes(offer.id)));
  const selection = { id: crypto.randomUUID(), query: state2.query, offers };
  await save(selection);
  await cancelGlobalSearch(id).catch(() => void 0);
  return { url: chrome.runtime.getURL("sidebar.html?collection=" + encodeURIComponent(selection.id)) };
}
async function validateCollectionSubmission(id, variants, hosts) {
  const collection = await getCollection(id);
  if (!Array.isArray(variants) || !variants.length || !Array.isArray(hosts) || hosts.length !== 1 || hosts[0] !== "terabytez.org") throw new Error("La ricerca globale ammette solo versioni con link Terabytez.");
  const selected = variants;
  const sources = collectionSources(collection, selected);
  if (selected.some((variant) => collection.offers.find((offer) => offer.id === variant.key)?.host === "absent")) throw new Error("Una versione non \xE8 pi\xF9 disponibile: rileggi gli articoli o scegli un\u2019alternativa.");
  if (uniqueArchiveOffers(selected.map((variant) => ({ ...collection.offers.find((offer) => offer.id === variant.key), variant }))).length !== selected.length) throw new Error("Link duplicati tra versioni: scegli una sola sorgente.");
  return sources;
}
async function readArticle(offer, query2, keys) {
  return withSiteTab(offer.siteId, async (tabId) => {
    const response = await chrome.tabs.sendMessage(tabId, {
      target: "content",
      action: "search.article",
      siteId: offer.siteId,
      url: offer.articleUrl,
      ...keys ? { thank: true, variantKeys: keys, expectedQuery: query2 } : {}
    });
    if (!response.ok || !response.data) throw new Error(response.error?.message ?? "Lettura articolo non riuscita.");
    if (keys) return response.data;
    return { context: response.data, thanks: { thanked: [], already: [], failed: [] } };
  }, { waitForCompletion: Boolean(keys) });
}
async function handleCollectionPage(id, action, keys = []) {
  const previous = pending2.get(id) ?? Promise.resolve();
  const operation = previous.catch(() => void 0).then(async () => {
    let selection = await getCollection(id);
    if (action === "snapshot") return collectionSnapshot(selection);
    if (action !== "thank" && action !== "refresh") throw new Error("Azione raccolta non supportata.");
    const selected = action === "refresh" ? selection.offers : selection.offers.filter((offer) => keys.includes(offer.id));
    if (!selected.length) throw new Error("Seleziona le versioni da confermare.");
    const groups = /* @__PURE__ */ new Map();
    selected.forEach((offer) => {
      const key = offer.siteId + ":" + offer.articleUrl;
      groups.set(key, [...groups.get(key) ?? [], offer]);
    });
    const thanks = { thanked: [], already: [], failed: [], replacements: {} };
    for (const group of groups.values()) {
      try {
        const result2 = await readArticle(group[0], selection.query, action === "thank" ? group.map((offer) => offer.sourceKey) : void 0);
        const merged = mergeArticleResult(selection, group, result2);
        selection = merged.selection;
        Object.assign(thanks.replacements, merged.replacements);
        thanks.failed.push(...merged.failed);
        for (const offer of group) {
          if (result2.thanks.thanked.includes(offer.sourceKey)) thanks.thanked.push(offer.id);
          if (result2.thanks.already.includes(offer.sourceKey)) thanks.already.push(offer.id);
        }
      } catch (reason) {
        selection = invalidateOffers(selection, group, reason instanceof Error ? reason.message : "Rilettura articolo non riuscita.");
        thanks.failed.push(...group.map((offer) => ({ key: offer.id, error: reason instanceof Error ? reason.message : "Articolo non disponibile." })));
      }
    }
    await save(selection);
    if (action === "refresh") {
      const context = collectionSnapshot(selection);
      if (thanks.failed.length) context.warnings = thanks.failed.map((item2) => item2.error);
      return context;
    }
    return { context: collectionSnapshot(selection), thanks };
  });
  pending2.set(id, operation);
  try {
    return await operation;
  } finally {
    if (pending2.get(id) === operation) pending2.delete(id);
  }
}

// src/domain/follow-run-log.ts
init_archive_links();

// src/domain/follow-episodes.ts
init_archive_links();

// src/domain/follow-log.config.json
var follow_log_config_default = {
  maxEpisodeRange: 100
};

// src/domain/follow-episodes.ts
function parseEpisodeIdentity(value) {
  const text = value.replace(/[‐‑–—]/g, "-");
  const matches = [...text.matchAll(/S(\d{1,2})[ ._-]*E(\d{1,3})(?!\d)/gi)];
  if (!matches.length) return null;
  const season = Number(matches[0][1]);
  const episodes = /* @__PURE__ */ new Set();
  for (const match of matches) {
    if (Number(match[1]) !== season) return null;
    let previous = Number(match[2]);
    episodes.add(previous);
    let rest = text.slice(match.index + match[0].length);
    while (true) {
      const suffix = /^[ ._+]*(?:E(\d{1,3})|-[ ._]*E?(\d{1,3}))(?=$|[^A-Za-z0-9]|E\d)/i.exec(rest);
      if (!suffix) {
        const extraEpisode = /^[ ._]*(?:[-+&/]\s*E?\d|E\d)/i.test(rest);
        const videoQuality = /^[ ._]*-\s*\d{3,4}[pi](?:[ ._-]|$)/i.test(rest);
        if (extraEpisode && !videoQuality) return null;
        break;
      }
      const next = Number(suffix[1] ?? suffix[2]);
      if (suffix[2] !== void 0) {
        if (next < previous || next - previous + 1 > follow_log_config_default.maxEpisodeRange) return null;
        for (let episode = previous + 1; episode <= next; episode++) episodes.add(episode);
      } else episodes.add(next);
      previous = next;
      rest = rest.slice(suffix[0].length);
    }
  }
  return { season, episodes: [...episodes].sort((a, b) => a - b) };
}
function groupFollowArchives(values, submittedLinks, packageName, season) {
  const groups = /* @__PURE__ */ new Map();
  const unresolvedFiles = [];
  for (const raw of new Set(values)) {
    const url = normalizeArchiveUrl(raw);
    let fileName = null;
    if (url && /\.(?:rar|rev)$/i.test(new URL(url).pathname)) {
      const rawName = new URL(url).pathname.split("/").at(-1);
      try {
        fileName = decodeURIComponent(rawName);
      } catch {
        fileName = rawName;
      }
    }
    const file = {
      url: url ?? raw,
      fileName,
      kind: fileName ? /\.rev$/i.test(fileName) ? "rev" : "rar" : "unknown",
      part: fileName?.match(/\.part[ ._-]*(\d+)\.(?:rar|rev)$/i)?.[1] ? Number(fileName.match(/\.part[ ._-]*(\d+)\.(?:rar|rev)$/i)[1]) : null,
      inCurrentSubmission: submittedLinks.has(url ?? raw)
    };
    if (!url) {
      unresolvedFiles.push({ ...file, reason: "invalid_url" });
      continue;
    }
    const explicitFile = Boolean(fileName && /S\d{1,2}[ ._-]*E\d/i.test(fileName));
    const identity3 = parseEpisodeIdentity(explicitFile ? fileName : packageName);
    if (!identity3) {
      unresolvedFiles.push({ ...file, reason: explicitFile ? "ambiguous_episode" : "missing_episode" });
      continue;
    }
    if (identity3.season !== season) {
      unresolvedFiles.push({ ...file, reason: "season_mismatch" });
      continue;
    }
    const archiveName = fileName ? fileName.replace(/\.(?:rar|rev)$/i, "").replace(/\.part[ ._-]*\d+$/i, "") : packageName;
    const host = new URL(url).hostname;
    const key = JSON.stringify([host, archiveName, identity3.season, identity3.episodes]);
    let group = groups.get(key);
    if (!group) {
      group = {
        archiveName,
        host,
        season: identity3.season,
        episodes: identity3.episodes.map((number) => ({ number, onAirDate: null })),
        identifiedBy: explicitFile ? "filename" : "package_name",
        files: []
      };
      groups.set(key, group);
    }
    group.files.push(file);
  }
  return { groups: [...groups.values()], unresolvedFiles };
}

// src/domain/follow-run-log.ts
function submittedEpisodes(log) {
  const episodes = /* @__PURE__ */ new Map();
  for (const version of log.versions) for (const group of version.groups) {
    if (!group.files.some((file) => file.inCurrentSubmission && file.kind === "rar")) continue;
    for (const item2 of group.episodes) {
      const value = { versionKey: version.key, season: group.season, episode: item2.number };
      episodes.set(JSON.stringify(value), value);
    }
  }
  return [...episodes.values()].sort((a, b) => a.versionKey.localeCompare(b.versionKey) || a.season - b.season || a.episode - b.episode);
}
function createFollowRunLog(follow, input) {
  const selection = input.selection;
  const sent = new Map(input.variants.map((variant) => [variant.key, variant]));
  const selected = new Map((selection?.variants ?? input.variants).map((variant) => [variant.key, variant]));
  for (const variant of input.variants) if (!selected.has(variant.key)) selected.set(variant.key, variant);
  const versions = [];
  let availableLinks = 0, submittedLinks = 0, unresolvedFiles = 0;
  for (const variant of selected.values()) {
    const actual = sent.get(variant.key);
    const submitted = new Set(selectArchiveLinks(actual?.links ?? [], follow.hosts));
    const available = selectArchiveLinks([...variant.links, ...submitted], follow.hosts);
    const grouped = groupFollowArchives(available, submitted, variant.packageName, follow.season);
    availableLinks += available.length;
    submittedLinks += submitted.size;
    unresolvedFiles += grouped.unresolvedFiles.length;
    versions.push({
      key: variant.key,
      packageName: variant.packageName,
      password: variant.password,
      articleUrl: variant.articleUrl ?? null,
      articleId: variant.articleId ?? null,
      season: variant.season ?? follow.season,
      technical: variant.technical ?? null,
      ...grouped
    });
  }
  return {
    schemaVersion: 1,
    sourceSite: { id: selection?.siteId ?? null, name: selection?.siteName ?? null },
    preferences: {
      ...input.workflow,
      autodownload: true,
      protectedExecution: selection?.protectedExecution ?? null,
      recommendationProfile: selection?.recommendationProfile ?? null,
      maxOverallBitrateMbps: selection?.maxOverallBitrateMbps ?? null
    },
    season: { number: follow.season, status: "active", expectedEpisodeCount: null, nextOnAirDate: null, completedAt: null },
    versions,
    counts: {
      availableLinks,
      submittedLinks,
      skippedLinks: availableLinks - submittedLinks,
      submittedEpisodes: new Set(submittedEpisodes({ versions }).map((item2) => item2.season + ":" + item2.episode)).size,
      submittedEpisodeVersions: submittedEpisodes({ versions }).length,
      unresolvedFiles
    },
    progress: { phase: "prepared", status: "pending", workflowId: null, processedAt: null, processedEpisodes: [] }
  };
}
function advanceFollowRunLog(log, event, timestamp2) {
  const payload = event.payload !== null && typeof event.payload === "object" ? event.payload : {};
  const workflowId = (event.phase === "create" || event.phase === "start") && event.kind === "response" && typeof payload.id === "string" ? payload.id : typeof event.metadata?.workflowId === "string" ? event.metadata.workflowId : log.progress.workflowId;
  const accepted = event.phase === "start" && event.kind === "response";
  return {
    ...log,
    progress: {
      phase: event.phase,
      status: event.kind === "request" ? "pending" : event.kind === "response" ? "succeeded" : "failed",
      workflowId,
      processedAt: log.progress.processedAt ?? (accepted ? timestamp2 : null),
      processedEpisodes: log.progress.processedAt ? log.progress.processedEpisodes : accepted ? submittedEpisodes(log) : []
    }
  };
}

// src/domain/workflow-source.ts
function requireArticleSourceUrl(value) {
  try {
    if (typeof value !== "string" || !value.trim()) throw new Error();
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new Error();
    url.hash = "";
    return url.href;
  } catch {
    throw new Error("URL articolo di origine non valido.");
  }
}

// src/domain/taskflow-contract.ts
init_archive_links();
function requireQuickWorkflowPreset(value) {
  if (typeof value !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    throw new Error("Seleziona un preset TaskFlow valido.");
  }
  return value;
}
function normalizeWorkflowName(value) {
  const ascii = value.normalize("NFKD").replace(/[^\x00-\x7F]/g, "");
  return ascii.replace(/\s+/g, "_").replace(/[^A-Za-z0-9_-]/g, "").replace(/[_-]+/g, (separators) => separators.includes("-") ? "-" : "_").replace(/^[_-]+|[_-]+$/g, "");
}
function requireWorkflowName(value) {
  const workflowName = normalizeWorkflowName(value);
  if (!workflowName) throw new Error("Inserisci un nome workflow con lettere o numeri ASCII.");
  return workflowName;
}
function buildSubmissionBatch(variants, hosts, autodownload = true) {
  if (!variants.length) throw new Error("Seleziona almeno una versione.");
  const packages = variants.map((variant) => {
    const name = variant.packageName.trim();
    const links = selectArchiveLinks(variant.links, hosts);
    if (!name) throw new Error(`La versione ${variant.key} non ha un nome pacchetto valido.`);
    if (!links.length) {
      throw new Error(`Nessun link disponibile per ${name} sugli host selezionati.`);
    }
    return { name, links };
  });
  return { autodownload, packages };
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function analyzeSubmissionResults(inputs, rawResults, requireTaskflowId = true) {
  if (!Array.isArray(rawResults) || rawResults.length !== inputs.length) {
    throw new Error("La lunghezza della risposta TaskFlow non corrisponde alla richiesta ordinata.");
  }
  const outcomes = rawResults.map((raw, index) => {
    const input = inputs[index];
    if (!input || !isRecord(raw)) {
      throw new Error(`Risultato TaskFlow non valido in posizione ${index + 1}.`);
    }
    const actualName = typeof raw.name === "string" ? raw.name : null;
    if (typeof raw.error === "string" && raw.error.trim()) {
      return { index, inputName: input.name, actualName, error: raw.error };
    }
    const taskflowIdValid = raw.taskflow_id === null || typeof raw.taskflow_id === "string" && Boolean(raw.taskflow_id);
    if (typeof raw.jd_id !== "string" || !raw.jd_id || !taskflowIdValid || requireTaskflowId && raw.taskflow_id === null) {
      return {
        index,
        inputName: input.name,
        actualName,
        error: "TaskFlow non ha restituito un ID pacchetto persistito."
      };
    }
    return {
      index,
      inputName: input.name,
      actualName,
      ...typeof raw.taskflow_id === "string" && raw.taskflow_id ? { taskflowId: raw.taskflow_id } : {}
    };
  });
  const taskflowIds = [...new Set(outcomes.flatMap((outcome) => outcome.taskflowId ?? []))];
  const failures = outcomes.filter((outcome) => outcome.error !== void 0);
  return { outcomes, taskflowIds, failures };
}
function composeQuickWorkflowPayload(input) {
  const workflowName = requireWorkflowName(input.workflowName);
  const preset = requireQuickWorkflowPreset(input.preset);
  const packages = [...new Set(input.packageIds)];
  if (!packages.length || packages.some((id) => typeof id !== "string" || !id || id.trim() !== id || /[\u0000-\u001f\u007f]/.test(id))) {
    throw new Error("Gli ID pacchetto TaskFlow devono essere stringhe opache non vuote e senza caratteri di controllo.");
  }
  if (typeof input.cleanupOnSuccess !== "boolean") {
    throw new Error("Il valore Cleanup deve essere booleano.");
  }
  const tmdb = input.metadata.mode === "validated" ? (() => {
    if (!Number.isSafeInteger(input.metadata.id) || input.metadata.id <= 0) {
      throw new Error("Il candidato TMDB validato non \xE8 valido.");
    }
    return { tmdb_id: input.metadata.id };
  })() : (() => {
    const title = input.metadata.title.trim();
    if (!title || !/^\d{4}$/.test(input.metadata.year)) {
      throw new Error("Il fallback TMDB richiede titolo e anno valido.");
    }
    return { title, year: Number(input.metadata.year) };
  })();
  return {
    workflow_name: workflowName,
    packages,
    preset,
    media_kind: input.metadata.mediaKind,
    cleanup_on_success: input.cleanupOnSuccess,
    tmdb,
    ...input.password ? { unrar: { password: input.password } } : {}
  };
}

// src/domain/submission-retry.ts
var SubmissionRetryTracker = class {
  sent = false;
  count = 0;
  rejected = false;
  observe(event) {
    if (event.phase !== "submission") return;
    if (event.kind === "request") {
      this.sent = true;
      const packages = event.payload?.packages;
      this.count = Array.isArray(packages) ? packages.length : 0;
    }
    if (event.kind === "response") {
      const items = event.payload;
      this.rejected = Array.isArray(items) && this.count > 0 && items.length === this.count && items.every((item2) => item2 && typeof item2 === "object" && typeof item2.error === "string" && item2.error.trim() && (item2.jd_id === null || item2.jd_id === void 0 || item2.jd_id === "") && (item2.taskflow_id === null || item2.taskflow_id === void 0 || item2.taskflow_id === ""));
    }
  }
  error(reason) {
    return Object.assign(reason instanceof Error ? reason : new Error(String(reason)), {
      quickWorkflowPhase: "submission",
      retrySubmission: !this.sent || this.rejected
    });
  }
};

// src/domain/taskflow-pipeline.ts
var SubmissionBatchError = class extends Error {
  analysis;
  constructor(analysis) {
    super("TaskFlow ha rifiutato una o pi\xF9 versioni; il workflow non \xE8 stato creato.");
    this.name = "SubmissionBatchError";
    this.analysis = analysis;
  }
};
async function emitLog(listener, event) {
  try {
    await listener?.(event);
  } catch {
  }
}
function errorPayload(reason) {
  if (!(reason instanceof Error)) return { name: "Error", message: String(reason) };
  const payload = { name: reason.name, message: reason.message };
  const record4 = reason;
  for (const key of ["status", "code", "analysis", "details", "response"]) {
    if (record4[key] !== void 0) payload[key] = record4[key];
  }
  return payload;
}
async function submitPackageBatch(input, autodownload) {
  try {
    if (!input.integrationId.trim()) throw new Error("Seleziona un\u2019integrazione JDownloader TaskFlow.");
    const request2 = buildSubmissionBatch(input.variants, input.hosts, autodownload);
    await emitLog(input.onLogEvent, { phase: "submission", kind: "request", payload: request2 });
    const rawResults = await input.api.submitPackages(input.integrationId, request2);
    await emitLog(input.onLogEvent, { phase: "submission", kind: "response", payload: rawResults });
    const submission = analyzeSubmissionResults(request2.packages, rawResults, autodownload);
    if (submission.failures.length) throw new SubmissionBatchError(submission);
    return submission;
  } catch (reason) {
    await emitLog(input.onLogEvent, {
      phase: "submission",
      kind: "error",
      payload: errorPayload(reason)
    });
    throw reason;
  }
}
function loadTaskFlowPackages(input) {
  return submitPackageBatch(input, true);
}
async function runQuickWorkflow(input) {
  const retry = new SubmissionRetryTracker();
  let submission;
  try {
    submission = await submitPackageBatch({ ...input, onLogEvent: async (event) => {
      retry.observe(event);
      await input.onLogEvent?.(event);
    } }, input.autodownload);
  } catch (reason) {
    throw retry.error(reason);
  }
  if (!input.autodownload) {
    return {
      submission,
      submissionOnly: true,
      createdWorkflow: null,
      startedWorkflow: null,
      startError: null
    };
  }
  let createdWorkflow;
  try {
    if (!input.workflow) throw new Error("Configura Quick Workflow quando Autodownload \xE8 attivo.");
    const payload = composeQuickWorkflowPayload({
      ...input.workflow,
      packageIds: submission.taskflowIds
    });
    await emitLog(input.onLogEvent, { phase: "create", kind: "request", payload });
    createdWorkflow = await input.api.createWorkflow(payload);
    await emitLog(input.onLogEvent, { phase: "create", kind: "response", payload: createdWorkflow });
    if (!createdWorkflow.id) throw Object.assign(
      new Error("TaskFlow ha creato un workflow senza ID valido."),
      { response: createdWorkflow }
    );
  } catch (reason) {
    await emitLog(input.onLogEvent, { phase: "create", kind: "error", payload: errorPayload(reason) });
    throw reason;
  }
  try {
    await input.beforeStart?.({ workflowId: createdWorkflow.id, submission });
    await emitLog(input.onLogEvent, {
      phase: "start",
      kind: "request",
      payload: null,
      metadata: { workflowId: createdWorkflow.id }
    });
    const startedWorkflow = await input.api.startWorkflow(createdWorkflow.id);
    await emitLog(input.onLogEvent, { phase: "start", kind: "response", payload: startedWorkflow });
    return { submission, submissionOnly: false, createdWorkflow, startedWorkflow, startError: null };
  } catch (reason) {
    const startError = reason instanceof Error ? reason : new Error("Impossibile avviare il workflow.");
    await emitLog(input.onLogEvent, { phase: "start", kind: "error", payload: errorPayload(startError) });
    return { submission, submissionOnly: false, createdWorkflow, startedWorkflow: null, startError };
  }
}

// src/domain/media-id.config.json
var media_id_config_default = {
  protocols: [
    "https:",
    "http:"
  ],
  imdbHosts: [
    "www.imdb.com",
    "imdb.com",
    "m.imdb.com"
  ],
  tmdbHosts: [
    "www.themoviedb.org",
    "themoviedb.org"
  ]
};

// src/domain/media-id.ts
function tmdbIdentifier(id, kind) {
  const number = Number(id);
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(number)) throw new Error("ID TMDB non valido.");
  if (kind !== "movie" && kind !== "tv") throw new Error("Per un numero TMDB seleziona Film o Serie TV, oppure incolla il link completo.");
  return { source: "tmdb", id: number, mediaKind: kind };
}
function parseMediaIdentifier(value, kind) {
  const text = value.trim();
  if (/^tt\d{5,12}$/i.test(text)) return { source: "imdb", id: text.toLowerCase() };
  if (/^\d+$/.test(text)) return tmdbIdentifier(text, kind);
  try {
    const url = new URL(text);
    if (!media_id_config_default.protocols.includes(url.protocol) || url.username || url.password || url.port) throw new Error();
    if (media_id_config_default.imdbHosts.includes(url.hostname)) {
      const match = url.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?title\/(tt\d{5,12})(?:\/|$)/i);
      if (match) return { source: "imdb", id: match[1].toLowerCase() };
    }
    if (media_id_config_default.tmdbHosts.includes(url.hostname)) {
      const match = url.pathname.match(/^\/(movie|tv)\/([1-9]\d*)(?:[-/]|$)/i);
      if (match) return tmdbIdentifier(match[2], match[1].toLowerCase());
    }
  } catch {
  }
  throw new Error("Inserisci un ID IMDb (tt\u2026), un numero TMDB o un link completo al film o alla serie.");
}

// src/domain/tmdb.ts
function isRecord2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function candidate(value, mediaKind, imdbUrl = "") {
  if (!isRecord2(value) || !Number.isSafeInteger(value.id) || Number(value.id) <= 0) return null;
  const title = String(value.title ?? value.name ?? "");
  const date = String(value.release_date ?? value.first_air_date ?? "");
  const posterPath = typeof value.poster_path === "string" && /^\/[A-Za-z0-9._-]+$/.test(value.poster_path) ? value.poster_path : "";
  const voteAverage = typeof value.vote_average === "number" && Number.isFinite(value.vote_average) && value.vote_average >= 0 && value.vote_average <= 10 ? value.vote_average : null;
  const voteCount = Number.isSafeInteger(value.vote_count) && Number(value.vote_count) >= 0 ? Number(value.vote_count) : 0;
  return {
    id: Number(value.id),
    mediaKind,
    title,
    year: date.slice(0, 4),
    overview: String(value.overview ?? ""),
    poster: posterPath ? `https://image.tmdb.org/t/p/w185${posterPath}` : "",
    voteAverage,
    voteCount,
    url: `https://www.themoviedb.org/${mediaKind}/${String(value.id)}`,
    imdbUrl,
    ...Array.isArray(value.genre_ids) ? {
      genreIds: [...new Set(value.genre_ids.filter((id) => typeof id === "number" && Number.isSafeInteger(id) && id > 0))]
    } : {}
  };
}
function imdbSearchUrl(item2, fallbackYear) {
  const url = new URL("https://www.imdb.com/find/");
  url.searchParams.set("q", [item2.title, item2.year || fallbackYear].filter(Boolean).join(" "));
  url.searchParams.set("s", "tt");
  return url.toString();
}
function arrayField(value, key) {
  return isRecord2(value) && Array.isArray(value[key]) ? value[key] : [];
}
async function fillMissingEnglishOverviews(candidates2, request2) {
  return Promise.all(candidates2.map(async (item2) => {
    if (item2.overview.trim()) return item2;
    try {
      const details = await request2(`/${item2.mediaKind}/${item2.id}`, { language: "en-US" });
      const overview = isRecord2(details) && typeof details.overview === "string" ? details.overview.trim() : "";
      return overview ? { ...item2, overview } : item2;
    } catch {
      return item2;
    }
  }));
}
async function resolveMediaIdentifier(value, kind, request2) {
  const identifier = parseMediaIdentifier(value, kind);
  let candidates2;
  if (identifier.source === "imdb") {
    const found = await request2("/find/" + identifier.id, { external_source: "imdb_id", language: "it-IT" });
    candidates2 = ["movie", "tv"].flatMap((mediaKind) => arrayField(found, mediaKind + "_results").map((item2) => candidate(item2, mediaKind, "https://www.imdb.com/title/" + identifier.id + "/")).filter((item2) => item2 !== null));
  } else {
    const details = await request2("/" + identifier.mediaKind + "/" + identifier.id, { language: "it-IT", append_to_response: "external_ids" });
    if (!isRecord2(details) || details.id !== identifier.id) throw new Error("Dettagli TMDB non validi per l\u2019ID richiesto.");
    const external = isRecord2(details.external_ids) ? details.external_ids : {};
    const imdbId = typeof details.imdb_id === "string" ? details.imdb_id : external.imdb_id;
    const imdbUrl = typeof imdbId === "string" && /^tt\d{5,12}$/.test(imdbId) ? "https://www.imdb.com/title/" + imdbId + "/" : "";
    const genres = Array.isArray(details.genres) ? details.genres : [];
    const normalized3 = candidate({ ...details, genre_ids: genres.flatMap((genre) => isRecord2(genre) ? [genre.id] : []) }, identifier.mediaKind, imdbUrl);
    candidates2 = normalized3 ? [{ ...normalized3, imdbUrl: imdbUrl || imdbSearchUrl(normalized3, "") }] : [];
  }
  if (!candidates2.length || !candidates2[0].title.trim()) throw new Error("Nessun film o serie trovato per questo ID.");
  if (candidates2.length !== 1) throw new Error("ID con pi\xF9 corrispondenze: verifica l\u2019identificativo.");
  return { method: identifier.source, candidates: await fillMissingEnglishOverviews(candidates2, request2) };
}
async function searchTmdb(input, request2) {
  if (input.identifier !== void 0 && typeof input.identifier !== "string") throw new Error("Identificativo non valido.");
  if (input.identifier?.trim()) return resolveMediaIdentifier(input.identifier, input.mediaKind, request2);
  const title = input.title.trim();
  const year = input.year.trim();
  if (!title || title.length > 200) throw new Error("Inserisci un titolo di massimo 200 caratteri.");
  if (year && !/^\d{4}$/.test(year)) throw new Error("Inserisci un anno di quattro cifre oppure lascialo vuoto.");
  if (input.mode === "auto" && /^tt\d+$/.test(input.imdbId)) {
    const found2 = await request2(`/find/${input.imdbId}`, {
      external_source: "imdb_id",
      language: "it-IT"
    });
    const key = input.mediaKind === "movie" ? "movie_results" : "tv_results";
    const candidates3 = arrayField(found2, key).map((item2) => candidate(
      item2,
      input.mediaKind,
      `https://www.imdb.com/title/${input.imdbId}/`
    )).filter((item2) => item2 !== null);
    if (candidates3.length === 1) {
      return { method: "imdb", candidates: await fillMissingEnglishOverviews(candidates3, request2) };
    }
  }
  const params = {
    query: title,
    language: "it-IT",
    page: 1,
    include_adult: false
  };
  if (year) params[input.mediaKind === "tv" ? "first_air_date_year" : "year"] = year;
  let found = await request2(`/search/${input.mediaKind}`, params);
  if (input.mediaKind === "tv" && year && arrayField(found, "results").length === 0) {
    const relaxedParams = { ...params };
    delete relaxedParams.first_air_date_year;
    found = await request2("/search/tv", relaxedParams);
  }
  const candidates2 = arrayField(found, "results").map((item2) => candidate(item2, input.mediaKind)).filter((item2) => item2 !== null).slice(0, 10).map((item2) => ({ ...item2, imdbUrl: imdbSearchUrl(item2, year) }));
  return { method: "title", candidates: await fillMissingEnglishOverviews(candidates2, request2) };
}

// src/domain/taskflow-url.ts
function normalizeTaskFlowBaseUrl(value) {
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const secureTransport = url.protocol === "https:" || url.protocol === "http:" && loopback;
  const bareOrigin = !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;
  if (!secureTransport || !bareOrigin) {
    throw new Error("L\u2019URL TaskFlow deve essere un\u2019origine HTTPS oppure HTTP su loopback, senza credenziali, percorsi, query o frammenti.");
  }
  return url.origin;
}

// src/domain/tcs-follow-url.ts
function normalizeTcsFollowBaseUrl(value) {
  const origin = value.trim();
  try {
    if (/^https?:\/\/[^/\\@?#\s]+\/?$/i.test(origin) && !new URL(origin).hostname.includes("*")) {
      return normalizeTaskFlowBaseUrl(origin);
    }
  } catch {
  }
  throw new Error("L\u2019URL TCS Follow deve essere un\u2019origine HTTPS oppure HTTP su loopback, senza credenziali, percorso, query o frammento.");
}
function tcsFollowOriginPattern(baseUrl) {
  const { protocol, hostname } = new URL(normalizeTcsFollowBaseUrl(baseUrl));
  return `${protocol}//${hostname}/*`;
}

// src/background/config-file.ts
function result(request2) {
  return new Promise((resolve, reject) => {
    request2.onsuccess = () => resolve(request2.result);
    request2.onerror = () => reject(request2.error ?? new Error("Archivio file non disponibile."));
  });
}
var ConfigFileRepository = class {
  open() {
    return new Promise((resolve, reject) => {
      const request2 = indexedDB.open("jspider-config-file", 1);
      request2.onupgradeneeded = () => request2.result.createObjectStore("handles");
      request2.onsuccess = () => resolve(request2.result);
      request2.onerror = () => reject(request2.error ?? new Error("Archivio file non disponibile."));
    });
  }
  async load() {
    if (typeof indexedDB === "undefined") return null;
    const db = await this.open();
    try {
      return await result(db.transaction("handles").objectStore("handles").get("config")) ?? null;
    } finally {
      db.close();
    }
  }
  async save(handle2) {
    const db = await this.open();
    try {
      const transaction = db.transaction("handles", "readwrite");
      const done = new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onabort = transaction.onerror = () => reject(transaction.error ?? new Error("Collegamento file non salvato."));
      });
      await result(transaction.objectStore("handles").put(handle2, "config"));
      await done;
    } finally {
      db.close();
    }
  }
};
function parseLocalConfig(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("config.local.json non \xE8 un JSON valido. Correggi il file prima di continuare.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("config.local.json deve contenere un oggetto JSON.");
  }
  return value;
}

// src/background/settings.ts
var STORAGE_KEY = "jspider.settings";
var DEFAULT_BASE_URL = "https://taskflow.redprimrose.mov";
var LOCAL_CONFIG_FILE = "config.local.json";
var SETTINGS_KEYS = [
  "tcsFollowBaseUrl",
  "tcsFollowToken",
  "tcsFollowCollaborator",
  "protectedExecution",
  "taskflowBaseUrl",
  "taskflowToken",
  "tmdbCredential",
  "omdbApiKey",
  "mdblistApiKey",
  "amuleBaseUrl",
  "amulePassword",
  "prowlarrBaseUrl",
  "prowlarrApiKey"
];
function isRecord3(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function selectSettings(value) {
  if (!isRecord3(value)) return {};
  return Object.fromEntries(SETTINGS_KEYS.filter((key) => Object.prototype.hasOwnProperty.call(value, key)).map((key) => [key, value[key]]));
}
async function loadLocalConfig() {
  const handle2 = await new ConfigFileRepository().load();
  if (handle2) {
    try {
      return parseLocalConfig(await (await handle2.getFile()).text());
    } catch (reason) {
      if (reason instanceof DOMException) {
        throw new Error("File config non accessibile. Riautorizza config.local.json nelle impostazioni.");
      }
      throw reason;
    }
  }
  const response = await fetch(chrome.runtime.getURL(LOCAL_CONFIG_FILE), { cache: "no-store" });
  if (response.status === 404) return {};
  if (!response.ok) throw new Error(`Lettura config.local.json: HTTP ${response.status}.`);
  return parseLocalConfig(await response.text());
}
function normalizeStoredBaseUrl(value) {
  if (typeof value !== "string" || !value.trim()) return DEFAULT_BASE_URL;
  try {
    return normalizeTaskFlowBaseUrl(value.trim());
  } catch {
    return DEFAULT_BASE_URL;
  }
}
function normalizeStored(value) {
  const raw = isRecord3(value) ? value : {};
  let tcsFollowBaseUrl = "";
  if (typeof raw.tcsFollowBaseUrl === "string" && raw.tcsFollowBaseUrl.trim()) {
    try {
      tcsFollowBaseUrl = normalizeTcsFollowBaseUrl(raw.tcsFollowBaseUrl);
    } catch {
    }
  }
  const collaborator = typeof raw.tcsFollowCollaborator === "string" ? raw.tcsFollowCollaborator.trim() : "";
  return {
    tcsFollowBaseUrl,
    tcsFollowToken: tcsFollowBaseUrl && typeof raw.tcsFollowToken === "string" ? raw.tcsFollowToken.trim() : "",
    tcsFollowCollaborator: collaborator.length <= 256 ? collaborator : "",
    protectedExecution: typeof raw.protectedExecution === "boolean" ? raw.protectedExecution : true,
    taskflowBaseUrl: normalizeStoredBaseUrl(raw.taskflowBaseUrl),
    taskflowToken: typeof raw.taskflowToken === "string" ? raw.taskflowToken : "",
    tmdbCredential: typeof raw.tmdbCredential === "string" ? raw.tmdbCredential : "",
    omdbApiKey: typeof raw.omdbApiKey === "string" ? raw.omdbApiKey : "",
    mdblistApiKey: typeof raw.mdblistApiKey === "string" ? raw.mdblistApiKey : "",
    amuleBaseUrl: typeof raw.amuleBaseUrl === "string" ? raw.amuleBaseUrl : "",
    amulePassword: typeof raw.amulePassword === "string" ? raw.amulePassword : "",
    prowlarrBaseUrl: typeof raw.prowlarrBaseUrl === "string" ? raw.prowlarrBaseUrl : "",
    prowlarrApiKey: typeof raw.prowlarrApiKey === "string" ? raw.prowlarrApiKey : ""
  };
}
async function loadSettings() {
  const local = await loadLocalConfig();
  const settings = normalizeStored(selectSettings(local));
  await chrome.storage.local.set({ [STORAGE_KEY]: { ...local, ...settings, tcsFollowToken: "" } });
  return settings;
}
async function loadEmbySettings() {
  const local = await loadLocalConfig();
  return {
    baseUrl: typeof local.embyBaseUrl === "string" ? local.embyBaseUrl.trim().replace(/\/$/, "") : "",
    token: typeof local.embyToken === "string" ? local.embyToken.trim() : ""
  };
}
async function settingsSummary() {
  const local = await loadLocalConfig();
  const settings = normalizeStored(local);
  const emby = {
    baseUrl: typeof local.embyBaseUrl === "string" ? local.embyBaseUrl.trim().replace(/\/$/, "") : "",
    token: typeof local.embyToken === "string" ? local.embyToken.trim() : ""
  };
  await chrome.storage.local.set({ [STORAGE_KEY]: { ...local, ...settings, tcsFollowToken: "" } });
  return {
    tcsFollowBaseUrl: settings.tcsFollowBaseUrl,
    tcsFollowConfigured: Boolean(settings.tcsFollowBaseUrl && settings.tcsFollowToken),
    tcsFollowCollaborator: settings.tcsFollowCollaborator,
    protectedExecution: settings.protectedExecution,
    configFileLinked: Boolean(await new ConfigFileRepository().load()),
    taskflowBaseUrl: settings.taskflowBaseUrl,
    taskflowToken: settings.taskflowToken,
    tmdbCredential: settings.tmdbCredential,
    omdbApiKey: settings.omdbApiKey,
    mdblistApiKey: settings.mdblistApiKey,
    amuleBaseUrl: settings.amuleBaseUrl,
    amulePassword: settings.amulePassword,
    prowlarrBaseUrl: settings.prowlarrBaseUrl,
    prowlarrApiKey: settings.prowlarrApiKey,
    embyBaseUrl: emby.baseUrl,
    embyToken: emby.token,
    logDirectoryConfig: typeof local._logDirectory === "string" ? local._logDirectory.trim() : "",
    taskflowConfigured: Boolean(settings.taskflowToken),
    tmdbConfigured: Boolean(settings.tmdbCredential),
    omdbConfigured: Boolean(settings.omdbApiKey),
    mdblistConfigured: Boolean(settings.mdblistApiKey),
    embyConfigured: Boolean(emby.baseUrl && emby.token)
  };
}
async function saveSettingsFile(patch) {
  const handle2 = await new ConfigFileRepository().load();
  if (!handle2) throw new Error("Collega config.local.json nelle impostazioni prima di salvare. Nessun valore \xE8 stato modificato.");
  const local = parseLocalConfig(await (await handle2.getFile()).text());
  const current = normalizeStored(local);
  const base = typeof patch.tcsFollowBaseUrl === "string" ? patch.tcsFollowBaseUrl.trim() : current.tcsFollowBaseUrl;
  const tcsFollowBaseUrl = base ? normalizeTcsFollowBaseUrl(base) : "";
  const tcsFollowCollaborator = typeof patch.tcsFollowCollaborator === "string" ? patch.tcsFollowCollaborator.trim() : current.tcsFollowCollaborator;
  if (tcsFollowCollaborator.length > 256) throw new Error("Il collaboratore TCS Follow supera i 256 caratteri.");
  const token = typeof patch.tcsFollowToken === "string" ? patch.tcsFollowToken.trim() : tcsFollowBaseUrl === current.tcsFollowBaseUrl ? current.tcsFollowToken : "";
  const next = {
    tcsFollowBaseUrl,
    tcsFollowCollaborator,
    tcsFollowToken: tcsFollowBaseUrl ? token : "",
    protectedExecution: typeof patch.protectedExecution === "boolean" ? patch.protectedExecution : current.protectedExecution,
    taskflowBaseUrl: typeof patch.taskflowBaseUrl === "string" && patch.taskflowBaseUrl.trim() ? normalizeTaskFlowBaseUrl(patch.taskflowBaseUrl.trim()) : current.taskflowBaseUrl,
    taskflowToken: typeof patch.taskflowToken === "string" ? patch.taskflowToken.trim() : current.taskflowToken,
    tmdbCredential: typeof patch.tmdbCredential === "string" ? patch.tmdbCredential.trim() : current.tmdbCredential,
    omdbApiKey: typeof patch.omdbApiKey === "string" ? patch.omdbApiKey.trim() : current.omdbApiKey,
    mdblistApiKey: typeof patch.mdblistApiKey === "string" ? patch.mdblistApiKey.trim() : current.mdblistApiKey,
    amuleBaseUrl: typeof patch.amuleBaseUrl === "string" ? patch.amuleBaseUrl.trim() : current.amuleBaseUrl,
    amulePassword: typeof patch.amulePassword === "string" ? patch.amulePassword : current.amulePassword,
    prowlarrBaseUrl: typeof patch.prowlarrBaseUrl === "string" ? patch.prowlarrBaseUrl.trim() : current.prowlarrBaseUrl,
    prowlarrApiKey: typeof patch.prowlarrApiKey === "string" ? patch.prowlarrApiKey.trim() : current.prowlarrApiKey
  };
  const document2 = { ...local, ...next };
  for (const key of ["embyBaseUrl", "embyToken", "_logDirectory"]) {
    if (typeof patch[key] === "string") document2[key] = patch[key].trim();
  }
  try {
    const writable = await handle2.createWritable();
    await writable.write(`${JSON.stringify(document2, null, 2)}
`);
    await writable.close();
  } catch {
    throw new Error("Salvataggio del file non riuscito. Riautorizza config.local.json; Chromium non \xE8 stato aggiornato.");
  }
  return settingsSummary();
}
async function updateSettings(patch) {
  const save2 = () => saveSettingsFile(patch);
  return typeof navigator !== "undefined" && navigator.locks ? navigator.locks.request("jspider-config-settings", save2) : save2();
}

// src/background/page-bridge.ts
async function forwardPageMessage(ownerTabId, request2, sendMessage) {
  if (!Number.isInteger(ownerTabId)) {
    throw new Error("Impossibile individuare la scheda proprietaria di JSpider.");
  }
  if (!request2 || typeof request2.action !== "string" || !request2.action) {
    throw new Error("Azione pagina non valida.");
  }
  const message = {
    target: "content",
    action: request2.action,
    ...request2.data ?? {}
  };
  const response = await sendMessage(ownerTabId, message);
  if (!response || response.ok !== true) {
    throw new Error(response?.error?.message ?? "La pagina non ha risposto.");
  }
  return response.data;
}

// src/background/sidepanel.ts
init_registry2();
function isSupportedOverlayUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
    return resolveArticleModule(value) !== null;
  } catch {
    return false;
  }
}

// src/background/keeplinks.ts
init_protocol();
var storageKey = "jspider.keeplinksSessions";
function browserKeeplinksPorts() {
  return {
    getTab: (id) => chrome.tabs.get(id),
    createTab: async (url) => {
      const tab = await chrome.tabs.create({ url, active: false });
      if (tab.id === void 0) throw new Error("Scheda Keeplinks non creata.");
      return tab.id;
    },
    removeTab: (id) => chrome.tabs.remove(id),
    send: (id, message) => chrome.tabs.sendMessage(id, message),
    load: async () => (await chrome.storage.session.get(storageKey))[storageKey] ?? {},
    save: (value) => chrome.storage.session.set({ [storageKey]: value }),
    wait: () => new Promise((resolve) => setTimeout(resolve, 200))
  };
}
var KeeplinksSessions = class {
  constructor(ports) {
    this.ports = ports;
  }
  ports;
  pending = Promise.resolve();
  run(ownerId, value, action, code) {
    const work = this.pending.catch(() => void 0).then(() => this.execute(ownerId, value, action, code));
    this.pending = work;
    return work;
  }
  async execute(ownerId, value, action, code) {
    const url = normalizeKeeplinksUrl(value);
    if (!Number.isInteger(ownerId) || !url) throw new Error("Richiesta Keeplinks non valida.");
    const sessions2 = await this.ports.load();
    const key = String(ownerId) + ":" + url;
    let session = sessions2[key];
    const close = async () => {
      if (session) {
        const tab = await this.ports.getTab(session.tabId).catch(() => null);
        if (tab?.url && normalizeKeeplinksUrl(tab.url) === session.url) {
          await this.ports.removeTab(session.tabId).catch(() => void 0);
        }
        delete sessions2[key];
        await this.ports.save(sessions2);
      }
    };
    if (action === "cancel") {
      await close();
      return null;
    }
    const owner = await this.ports.getTab(ownerId);
    if (!owner.url || !isSupportedOverlayUrl(owner.url)) throw new Error("Apri JSpider su un articolo supportato.");
    if (session && (session.ownerUrl !== owner.url || normalizeKeeplinksUrl((await this.ports.getTab(session.tabId).catch(() => null))?.url) !== url)) {
      await close();
      session = void 0;
    }
    if (!session) {
      if (action !== "prepare") throw new Error("Sessione Keeplinks scaduta: premi Sblocca per ricominciare.");
      session = { tabId: await this.ports.createTab(url), ownerUrl: owner.url, url };
      sessions2[key] = session;
      await this.ports.save(sessions2);
      let available = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        if (await this.ports.send(session.tabId, { target: "keeplinks", action: "ping" }).then((result2) => Boolean(result2?.ok)).catch(() => false)) {
          available = true;
          break;
        }
        await this.ports.wait();
      }
      if (!available) {
        await close();
        throw new Error("Keeplinks non risponde: controlla eventuali verifiche nella scheda di appoggio.");
      }
    }
    const response = await this.ports.send(session.tabId, { target: "keeplinks", action, code });
    if (!response?.ok || !response.data) throw new Error(response?.error?.message ?? "Sblocco Keeplinks non riuscito.");
    if (response.data.state === "ready") {
      const ready = { ...response.data, entryUrl: url, lastUnlockedUrl: url };
      await close();
      return ready;
    }
    return response.data;
  }
};

// src/background/filecrypt.ts
init_config3();
init_protocol2();
var storageKey2 = "jspider.filecryptSessions";
function browserFilecryptPorts() {
  return {
    getTab: async (id) => {
      const tab = await chrome.tabs.get(id);
      return { url: tab.pendingUrl || tab.url, active: tab.active };
    },
    createTab: async (url, openerTabId) => {
      const tab = await chrome.tabs.create({ url, active: true, openerTabId });
      if (tab.id === void 0) throw new Error("Scheda Filecrypt non creata.");
      return tab.id;
    },
    removeTab: (id) => chrome.tabs.remove(id),
    focusTab: async (id) => {
      await chrome.tabs.update(id, { active: true });
    },
    send: (id, message) => chrome.tabs.sendMessage(id, message),
    load: async () => (await chrome.storage.session.get(storageKey2))[storageKey2] ?? {},
    save: (sessions2) => chrome.storage.session.set({ [storageKey2]: sessions2 }),
    now: Date.now
  };
}
var FilecryptSessions = class {
  constructor(ports) {
    this.ports = ports;
  }
  ports;
  pending = Promise.resolve();
  run(ownerId, value, action) {
    const work = this.pending.catch(() => void 0).then(() => this.execute(ownerId, value, action));
    this.pending = work;
    return work;
  }
  async execute(ownerId, value, action) {
    const url = normalizeFilecryptUrl(value);
    if (!Number.isInteger(ownerId) || !url) throw new Error("Richiesta Filecrypt non valida.");
    const sessions2 = await this.ports.load();
    const key = ownerId + ":" + url;
    let session = sessions2[key];
    const close = async () => {
      if (!session) return;
      const tab2 = await this.ports.getTab(session.tabId).catch(() => null);
      if (tab2 && sameFilecryptContainer(tab2.url, session.url)) {
        await this.ports.removeTab(session.tabId).catch(() => void 0);
      }
      delete sessions2[key];
      await this.ports.save(sessions2);
    };
    if (action === "cancel") {
      await close();
      return null;
    }
    const owner = await this.ports.getTab(ownerId);
    if (!owner.url || !isSupportedOverlayUrl(owner.url)) throw new Error("Apri JSpider su un articolo supportato.");
    if (session && session.ownerUrl !== owner.url) {
      await close();
      session = void 0;
    }
    if (!session) {
      if (action !== "prepare") throw new Error("Sessione Filecrypt terminata: premi Sblocca per ricominciare.");
      session = { tabId: await this.ports.createTab(url, ownerId), ownerUrl: owner.url, url, createdAt: this.ports.now() };
      sessions2[key] = session;
      await this.ports.save(sessions2);
    }
    const tab = await this.ports.getTab(session.tabId).catch(() => null);
    if (!tab || !sameFilecryptContainer(tab.url, url)) {
      await close();
      throw new Error("La scheda Filecrypt \xE8 stata chiusa o ha cambiato pagina.");
    }
    if (this.ports.now() - session.createdAt > config_default3.sessionTimeoutMs) {
      await close();
      throw new Error("Verifica Filecrypt scaduta: premi Sblocca per ricominciare.");
    }
    if (action === "focus" || action === "prepare") {
      await this.ports.focusTab(session.tabId);
      return { state: "waiting", message: "Completa la verifica nella scheda Filecrypt. I link verranno recuperati automaticamente." };
    }
    const response = await this.ports.send(session.tabId, { target: "filecrypt", action: "read" }).catch(() => null);
    if (!response) {
      session.unavailableSince ??= this.ports.now();
      await this.ports.save(sessions2);
      if (this.ports.now() - session.unavailableSince > config_default3.readyTimeoutMs) {
        throw new Error("Filecrypt non risponde. Ricarica JSpider e riprova lo sblocco.");
      }
      return { state: "waiting", message: "Attendo il caricamento della verifica Filecrypt\u2026" };
    }
    if (session.unavailableSince !== void 0) {
      delete session.unavailableSince;
      await this.ports.save(sessions2);
    }
    if (!response.ok || !response.data) throw new Error(response.error?.message ?? "Lettura Filecrypt non riuscita.");
    if (response.data.state === "ready") {
      const ready = { ...response.data, entryUrl: url, lastUnlockedUrl: tab.url ?? url };
      await close();
      if (tab.active) await this.ports.focusTab(ownerId).catch(() => void 0);
      return ready;
    }
    return response.data;
  }
};

// src/background/taskflow-client.ts
var TaskFlowHttpError = class extends Error {
  status;
  code;
  response;
  constructor(status, code, message, response = null) {
    super(message);
    this.name = "TaskFlowHttpError";
    this.status = status;
    this.code = code;
    this.response = response;
  }
};
var TaskFlowNetworkError = class extends Error {
  code = "network_error";
  constructor() {
    super("Connessione a TaskFlow non riuscita.");
    this.name = "TaskFlowNetworkError";
  }
};
function isRecord4(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function taskFlowWorkflowStarted(workflow) {
  const startedAt = workflow.started_at ?? workflow.startedAt;
  if (typeof startedAt === "string" && Number.isFinite(Date.parse(startedAt))) return true;
  const status = workflow.status;
  if (status === "created" || status === "draft") return false;
  if (typeof status === "string" && [
    "waiting_packages",
    "queued",
    "waiting",
    "running",
    "paused",
    "succeeded",
    "completed",
    "failed",
    "cancelled",
    "canceled",
    "purged"
  ].includes(status)) return true;
  throw new Error("Stato workflow TaskFlow sconosciuto.");
}
var TaskFlowClient = class {
  baseUrl;
  #token;
  #fetcher;
  constructor(baseUrl, token, fetcher = (request2) => fetch(request2)) {
    this.baseUrl = normalizeTaskFlowBaseUrl(baseUrl);
    this.#token = token.trim();
    if (!this.#token) throw new Error("Configura il token amministrativo TaskFlow.");
    this.#fetcher = fetcher;
  }
  async #request(path, init = {}) {
    const request2 = new Request(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        accept: "application/json",
        authorization: `Bearer ${this.#token}`,
        ...init.body ? { "content-type": "application/json" } : {},
        ...init.headers
      }
    });
    let response;
    try {
      response = await this.#fetcher(request2);
    } catch {
      throw new TaskFlowNetworkError();
    }
    let body = null;
    try {
      body = response.status === 204 ? null : await response.json();
    } catch {
      throw new TaskFlowHttpError(response.status, "client.invalid_json", "TaskFlow ha restituito JSON non valido.");
    }
    if (!response.ok) {
      const error = isRecord4(body) && isRecord4(body.error) ? body.error : {};
      throw new TaskFlowHttpError(
        response.status,
        typeof error.code === "string" ? error.code : "api.request_failed",
        typeof error.message === "string" ? error.message : `TaskFlow ha risposto HTTP ${response.status}.`,
        body
      );
    }
    return body;
  }
  async discoverJDownloaderIntegration() {
    const raw = await this.#request("/api/v1/integrations");
    if (!Array.isArray(raw)) throw new Error("Elenco integrazioni TaskFlow non valido.");
    const match = raw.find((item2) => isRecord4(item2) && item2.type === "jdownloader" && item2.enabled !== false && typeof item2.id === "string" && item2.id.length > 0);
    if (!isRecord4(match) || typeof match.id !== "string") {
      throw new Error("Nessuna integrazione JDownloader abilitata in TaskFlow.");
    }
    return match.id;
  }
  getPresets() {
    return this.#request("/api/v1/workflow-presets");
  }
  submitPackages(integrationId, request2) {
    return this.#request(`/api/v1/integrations/${encodeURIComponent(integrationId)}/submission`, {
      method: "POST",
      body: JSON.stringify(request2)
    });
  }
  async createWorkflow(payload) {
    const raw = await this.#request("/api/v1/workflows", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (!isRecord4(raw) || typeof raw.id !== "string" || !raw.id) {
      throw Object.assign(new Error("Risposta Create di TaskFlow non valida."), { response: raw });
    }
    return raw;
  }
  async startWorkflow(workflowId) {
    const raw = await this.#request(`/api/v1/workflows/${encodeURIComponent(workflowId)}/start`, {
      method: "POST"
    });
    if (!isRecord4(raw) || typeof raw.id !== "string" || !raw.id) {
      throw Object.assign(new Error("Risposta Start di TaskFlow non valida."), { response: raw });
    }
    return raw;
  }
  async getWorkflow(workflowId) {
    const raw = await this.#request(`/api/v1/workflows/${encodeURIComponent(workflowId)}`);
    if (!isRecord4(raw) || typeof raw.id !== "string" || raw.id !== workflowId) {
      throw Object.assign(new Error("Risposta workflow TaskFlow non valida."), { response: raw });
    }
    return raw;
  }
};

// src/background/tcs-follow-client.ts
init_catalog2();
var BYTE_LIMIT = 256 * 1024;
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var DELIVERY_TYPES = ["direct", "keeplinks", "filecrypt"];
var TcsFollowError = class extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
  code;
  status;
};
function isRecord5(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
async function boundedBody(response) {
  if (Number(response.headers.get("content-length")) > BYTE_LIMIT) {
    throw new TcsFollowError("response_too_large", response.status);
  }
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let bytes2 = 0;
  let text = "";
  try {
    for (; ; ) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      bytes2 += value.byteLength;
      if (bytes2 > BYTE_LIMIT) throw new TcsFollowError("response_too_large", response.status);
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}
function classify(status, body) {
  switch (status) {
    case 400:
      return "invalid_request";
    case 401:
    case 403:
      return "unauthorized";
    case 409:
      return "registration_conflict";
    case 413:
      return "payload_too_large";
    case 429:
      return "rate_limited";
    case 503:
      return isRecord5(body) && body.error === "follow_api_not_configured" ? "follow_api_not_configured" : "unavailable";
    default:
      return status >= 500 ? "unavailable" : "unexpected_status";
  }
}
var TcsFollowClient = class {
  #baseUrl;
  #token;
  #fetch;
  constructor(baseUrl, token, fetcher = (request2) => fetch(request2)) {
    this.#baseUrl = normalizeTcsFollowBaseUrl(baseUrl);
    this.#token = token.trim();
    if (!this.#token) throw new TcsFollowError("missing_token");
    this.#fetch = fetcher;
  }
  async capabilities() {
    const { body } = await this.#request("/capabilities");
    if (!isRecord5(body) || !Array.isArray(body.sites)) throw new TcsFollowError("invalid_response");
    const sites = [];
    for (const entry of body.sites) {
      if (!isRecord5(entry) || typeof entry.siteId !== "string" || !Array.isArray(entry.deliveryTypes)) {
        throw new TcsFollowError("invalid_response");
      }
      if (!siteDefinitions.some((site) => site.siteId === entry.siteId)) continue;
      const deliveryTypes = DELIVERY_TYPES.filter((type) => entry.deliveryTypes.includes(type));
      sites.push({ siteId: entry.siteId, deliveryTypes });
    }
    return { sites };
  }
  async supports(siteId, type) {
    const { sites } = await this.capabilities();
    return sites.some((site) => site.siteId === siteId && site.deliveryTypes.includes(type));
  }
  async register(request2, registrationId) {
    if (!UUID.test(registrationId) || request2.registrationId !== registrationId) {
      throw new TcsFollowError("invalid_request");
    }
    let payload;
    try {
      payload = JSON.stringify(request2);
    } catch {
      throw new TcsFollowError("invalid_request");
    }
    if (new TextEncoder().encode(payload).byteLength > BYTE_LIMIT) throw new TcsFollowError("payload_too_large");
    const { status, body } = await this.#request("/follows", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": registrationId },
      body: payload
    });
    if (!isRecord5(body) || body.rootWorkflowId !== request2.workflowId || body.created !== (status === 201) || typeof body.followEnabled !== "boolean" || status === 201 && body.followEnabled !== true) {
      throw new TcsFollowError("invalid_response", status);
    }
    return { rootWorkflowId: request2.workflowId, created: status === 201, followEnabled: body.followEnabled };
  }
  async #request(path, init = {}) {
    let granted;
    try {
      granted = await chrome.permissions.contains({ origins: [tcsFollowOriginPattern(this.#baseUrl)] });
    } catch {
      throw new TcsFollowError("permission_denied");
    }
    if (!granted) throw new TcsFollowError("permission_denied");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1e4);
    try {
      const headers = new Headers(init.headers);
      headers.set("Authorization", "Bearer " + this.#token);
      headers.set("Accept", "application/json");
      const response = await this.#fetch(new Request(this.#baseUrl + "/follow-api/v1" + path, {
        ...init,
        headers,
        signal: controller.signal,
        credentials: "omit",
        redirect: "error",
        cache: "no-store"
      }));
      const text = await boundedBody(response);
      let body;
      try {
        body = JSON.parse(text);
      } catch {
      }
      const { status } = response;
      if (status !== 200 && !(init.method === "POST" && status === 201)) {
        throw new TcsFollowError(classify(status, body), status);
      }
      return { status, body };
    } catch (reason) {
      if (controller.signal.aborted) throw new TcsFollowError("timeout");
      if (reason instanceof TcsFollowError) throw reason;
      throw new TcsFollowError("network_error");
    } finally {
      clearTimeout(timeout);
      controller.abort();
    }
  }
};

// src/domain/tcs-follow-sources.ts
function normalizeFollowSourceUrl(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 8192) {
    throw new Error("URL provenienza Follow non valido.");
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("URL provenienza Follow non valido.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("URL provenienza Follow non valido.");
  }
  url.hash = "";
  return url.toString();
}

// src/domain/tcs-follow-registration.ts
var UUID2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var HASH = /^[0-9a-f]{64}$/;
var OUTBOX_STATES = [
  "awaiting_start",
  "start_uncertain",
  "start_failed",
  "pending",
  "registered",
  "conflict",
  "manual_action_required"
];
function isRecord6(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isIsoTimestamp(value) {
  return typeof value === "string" && value.length <= 64 && Number.isFinite(Date.parse(value));
}
function opaqueId(value) {
  return typeof value === "string" && value.trim() === value && value.length > 0 && value.length <= 512 && !/[\u0000-\u001f\u007f]/.test(value);
}
function validatePath(value, articleUrl) {
  if (!isRecord6(value) || Object.keys(value).sort().join(",") !== "entryUrl,lastUnlockedUrl,type" || !["direct", "keeplinks", "filecrypt"].includes(String(value.type))) return false;
  let entryUrl;
  let landingUrl;
  try {
    entryUrl = normalizeFollowSourceUrl(value.entryUrl);
    landingUrl = normalizeFollowSourceUrl(value.lastUnlockedUrl);
  } catch {
    return false;
  }
  return value.type === "direct" ? entryUrl === articleUrl && landingUrl === articleUrl : landingUrl !== articleUrl;
}
function validateSources(value) {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((source) => {
    if (!isRecord6(source) || Object.keys(source).sort().join(",") !== "articleUrl,siteId,sourceId,versions" || typeof source.sourceId !== "string" || !HASH.test(source.sourceId) || !opaqueId(source.siteId) || !Array.isArray(source.versions) || source.versions.length === 0) return false;
    let articleUrl;
    try {
      articleUrl = normalizeFollowSourceUrl(source.articleUrl);
    } catch {
      return false;
    }
    return source.versions.every((version) => isRecord6(version) && Object.keys(version).sort().join(",") === "deliveryPaths,sourceVariantKey" && opaqueId(version.sourceVariantKey) && Array.isArray(version.deliveryPaths) && version.deliveryPaths.length === 1 && validatePath(version.deliveryPaths[0], articleUrl));
  });
}
function validateSelection(value) {
  return isRecord6(value) && Object.keys(value).sort().join(",") === "hosts,versions" && Array.isArray(value.hosts) && value.hosts.length > 0 && value.hosts.every((host) => opaqueId(host)) && Array.isArray(value.versions) && value.versions.length > 0 && value.versions.every((version) => {
    if (!isRecord6(version)) return false;
    const allowed = /* @__PURE__ */ new Set(["key", "sourceId", "sourceVariantKey", "quality", "packageName", "technical"]);
    if (Object.keys(version).some((key) => !allowed.has(key)) || !opaqueId(version.key) || typeof version.sourceId !== "string" || !HASH.test(version.sourceId) || !opaqueId(version.sourceVariantKey) || !["1080p", "2160p"].includes(String(version.quality)) || !opaqueId(version.packageName)) return false;
    if (version.technical === void 0) return true;
    if (!isRecord6(version.technical)) return false;
    const technical = version.technical;
    const technicalKeys = /* @__PURE__ */ new Set(["resolution", "codec", "sourceFamily", "hdr"]);
    return Object.keys(technical).every((key) => technicalKeys.has(key)) && (technical.resolution === void 0 || technical.resolution === null || Number.isFinite(technical.resolution)) && ["codec", "sourceFamily", "hdr"].every((key) => technical[key] === void 0 || technical[key] === null || typeof technical[key] === "string");
  });
}
function validateShow(value) {
  if (!isRecord6(value)) return false;
  const allowed = /* @__PURE__ */ new Set(["tmdbId", "traktId", "title", "season"]);
  return Object.keys(value).every((key) => allowed.has(key)) && Number.isInteger(value.tmdbId) && Number(value.tmdbId) > 0 && (value.traktId === void 0 || Number.isInteger(value.traktId) && Number(value.traktId) > 0) && opaqueId(value.title) && Number.isInteger(value.season) && Number(value.season) > 0;
}
function validateService(value) {
  return isRecord6(value) && Object.keys(value).every((key) => key === "collaborator") && (value.collaborator === void 0 || typeof value.collaborator === "string" && value.collaborator.trim() === value.collaborator && value.collaborator.length <= 256);
}
function validateSubmittedLinks(value) {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((link) => {
    if (typeof link !== "string") return false;
    try {
      const url = new URL(link);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  });
}
function validateStartAttempt(value) {
  if (value === null) return true;
  return isRecord6(value) && Object.keys(value).sort().join(",") === "requestedAt,status" && value.status === "requested" && isIsoTimestamp(value.requestedAt);
}
function validateAttempt(value) {
  if (!isRecord6(value)) return false;
  const allowed = /* @__PURE__ */ new Set(["timestamp", "outcome", "httpStatus", "errorCode"]);
  if (Object.keys(value).some((key) => !allowed.has(key))) return false;
  return isIsoTimestamp(value.timestamp) && opaqueId(value.outcome) && (value.httpStatus === void 0 || Number.isInteger(value.httpStatus) && Number(value.httpStatus) >= 100 && Number(value.httpStatus) <= 599) && (value.errorCode === void 0 || opaqueId(value.errorCode));
}
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (isRecord6(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}
function validateRequest(value, registrationId, pairedLogFileName, draft) {
  if (!isRecord6(value)) return false;
  const allowed = /* @__PURE__ */ new Set([
    "schemaVersion",
    "registrationId",
    "pairedLogFileName",
    "show",
    "tcs",
    "sources",
    "selection",
    "workflowId",
    "rarLinks",
    "startedAt"
  ]);
  return Object.keys(value).every((key) => allowed.has(key)) && value.schemaVersion === 2 && value.registrationId === registrationId && value.pairedLogFileName === pairedLogFileName && value.workflowId === draft.workflowId && validateShow(value.show) && validateService(value.tcs) && validateSources(value.sources) && validateSelection(value.selection) && validateSubmittedLinks(value.rarLinks) && isIsoTimestamp(value.startedAt) && canonicalJson(value.show) === canonicalJson(draft.show) && canonicalJson(value.tcs) === canonicalJson(draft.tcs) && canonicalJson(value.sources) === canonicalJson(draft.sources) && canonicalJson(value.selection) === canonicalJson(draft.selection) && canonicalJson(value.rarLinks) === canonicalJson(draft.submittedLinks);
}
function validateDraft(value) {
  if (!isRecord6(value)) return false;
  const allowed = /* @__PURE__ */ new Set(["workflowId", "sources", "selection", "submittedLinks", "startAttempt", "show", "tcs"]);
  return Object.keys(value).every((key) => allowed.has(key)) && opaqueId(value.workflowId) && validateSources(value.sources) && validateSelection(value.selection) && validateSubmittedLinks(value.submittedLinks) && validateStartAttempt(value.startAttempt) && validateShow(value.show) && validateService(value.tcs);
}
function createTcsFollowOutboxFilename(pairedLogFileName) {
  if (typeof pairedLogFileName !== "string" || pairedLogFileName.length > 255 || pairedLogFileName.includes("/") || pairedLogFileName.includes("\\") || !pairedLogFileName.endsWith(".json") || pairedLogFileName.endsWith(".tcs.json") || pairedLogFileName === ".json" || pairedLogFileName === "..json") {
    throw new Error("Il nome del log associato non \xE8 valido.");
  }
  return `${pairedLogFileName.slice(0, -5)}.tcs.json`;
}
function parseTcsFollowOutbox(value) {
  const allowed = /* @__PURE__ */ new Set([
    "schemaVersion",
    "kind",
    "registrationId",
    "pairedLogFileName",
    "state",
    "draft",
    "attempts",
    "request"
  ]);
  if (!isRecord6(value) || Object.keys(value).some((key) => !allowed.has(key)) || value.schemaVersion !== 1 || value.kind !== "tcs-follow-registration" || typeof value.registrationId !== "string" || !UUID2.test(value.registrationId) || typeof value.pairedLogFileName !== "string") {
    throw new Error("Outbox TCS non valida.");
  }
  createTcsFollowOutboxFilename(value.pairedLogFileName);
  if (!OUTBOX_STATES.includes(value.state)) {
    throw new Error("Stato outbox TCS non valido.");
  }
  if (!validateDraft(value.draft)) throw new Error("Draft outbox TCS non valido.");
  if (!Array.isArray(value.attempts) || !value.attempts.every(validateAttempt)) {
    throw new Error("Tentativo outbox TCS non valido.");
  }
  const state2 = value.state;
  const draft = value.draft;
  const beforeRegistration = ["awaiting_start", "start_uncertain", "start_failed"].includes(state2);
  if (beforeRegistration && value.request !== null) {
    throw new Error("Richiesta outbox TCS incoerente con lo stato.");
  }
  if (!beforeRegistration && !validateRequest(
    value.request,
    value.registrationId,
    value.pairedLogFileName,
    draft
  )) {
    throw new Error("Richiesta outbox TCS non valida o incoerente con il draft.");
  }
  if (state2 !== "awaiting_start" && draft.startAttempt === null) {
    throw new Error("Stato outbox TCS incoerente con il tentativo Start.");
  }
  return value;
}
function createTcsFollowOutbox(input) {
  const document2 = {
    schemaVersion: 1,
    kind: "tcs-follow-registration",
    registrationId: input.registrationId,
    pairedLogFileName: input.pairedLogFileName,
    state: "awaiting_start",
    draft: { ...input.draft, startAttempt: null },
    attempts: [],
    request: null
  };
  return parseTcsFollowOutbox(document2);
}
function markTcsFollowStartRequested(document2, requestedAt) {
  return parseTcsFollowOutbox({
    ...document2,
    draft: { ...document2.draft, startAttempt: { status: "requested", requestedAt } }
  });
}
function markTcsFollowRegistrationPending(document2, startedAt) {
  const withAttempt = document2.draft.startAttempt === null ? markTcsFollowStartRequested(document2, startedAt) : document2;
  const request2 = {
    schemaVersion: 2,
    registrationId: withAttempt.registrationId,
    pairedLogFileName: withAttempt.pairedLogFileName,
    show: withAttempt.draft.show,
    tcs: withAttempt.draft.tcs,
    sources: withAttempt.draft.sources,
    selection: withAttempt.draft.selection,
    workflowId: withAttempt.draft.workflowId,
    rarLinks: withAttempt.draft.submittedLinks,
    startedAt
  };
  return parseTcsFollowOutbox({ ...withAttempt, state: "pending", request: request2 });
}

// src/domain/follow-season.ts
init_archive_links();
var HOST_TOKENS = {
  "filestore.me": "filestore",
  "terabytez.org": "terabytez"
};
var TOKEN_HOSTS = Object.fromEntries(
  Object.entries(HOST_TOKENS).map(([host, token]) => [token, host])
);
function normalizeFollowHosts(hosts) {
  return ARCHIVE_HOSTS.filter((host) => hosts.includes(host));
}
function pad(value, length = 2) {
  return String(value).padStart(length, "0");
}
function timestamp(startedAt) {
  const date = new Date(startedAt);
  if (Number.isNaN(date.getTime())) throw new Error("Data log Segui non valida.");
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-") + "_" + [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds()), pad(date.getMilliseconds(), 3)].join("-");
}
function safeFilenamePart(value, fallback) {
  return value.trim().replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_").replace(/\s+/g, "_").replace(/_+/g, "_").replace(/^[_.]+|[_.]+$/g, "").slice(0, 100) || fallback;
}
function requireKey(key) {
  const hosts = normalizeFollowHosts(key.hosts);
  if (key.mediaKind !== "tv" || !Number.isSafeInteger(key.tmdbId) || key.tmdbId <= 0 || !Number.isSafeInteger(key.season) || key.season < 0 || !hosts.length) {
    throw new Error("Identit\xE0 Segui stagione non valida.");
  }
  return { ...key, hosts };
}
function createFollowLogFilename(context, startedAt) {
  const key = requireKey(context);
  const hosts = key.hosts.map((host) => HOST_TOKENS[host]).join("+");
  const title = safeFilenamePart(context.title, "Serie");
  const season = `S${pad(key.season)}`;
  return `${timestamp(startedAt)}_follow_tmdb-tv-${key.tmdbId}_host-${hosts}_${title}_${season}.json`;
}
function parseFollowLogFilename(filename) {
  const match = /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}_follow_tmdb-tv-(\d+)_host-([a-z]+(?:\+[a-z]+)*)_.+_S(\d+)\.json$/i.exec(filename);
  if (!match) return null;
  const hosts = match[2].toLowerCase().split("+").map((token) => TOKEN_HOSTS[token]);
  if (hosts.some((host) => host === void 0)) return null;
  try {
    return requireKey({
      mediaKind: "tv",
      tmdbId: Number(match[1]),
      season: Number(match[3]),
      hosts
    });
  } catch {
    return null;
  }
}
function sameFollowChain(left, right) {
  return left.mediaKind === right.mediaKind && left.tmdbId === right.tmdbId && left.season === right.season && normalizeFollowHosts(left.hosts).join("|") === normalizeFollowHosts(right.hosts).join("|");
}
function isRecord7(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function requireLogEntries(document2) {
  if (!isRecord7(document2) || typeof document2.runId !== "string" || typeof document2.workflowName !== "string" || typeof document2.fileName !== "string" || typeof document2.startedAt !== "string" || typeof document2.updatedAt !== "string" || !Array.isArray(document2.entries) || document2.entries.some((entry) => !isRecord7(entry) || typeof entry.phase !== "string" || typeof entry.kind !== "string")) {
    throw new Error("Log Segui non valido.");
  }
  return document2.entries;
}
function hasSuccessfulFollowStart(document2) {
  return requireLogEntries(document2).some((entry) => entry.phase === "start" && entry.kind === "response");
}
function readProcessedFollowLinks(documents) {
  const processed = /* @__PURE__ */ new Set();
  for (const document2 of documents) {
    const entries2 = requireLogEntries(document2);
    const started = hasSuccessfulFollowStart(document2);
    if (!started) continue;
    const submission = entries2.find((entry) => entry.phase === "submission" && entry.kind === "request");
    if (!submission || !isRecord7(submission.payload) || !Array.isArray(submission.payload.packages)) {
      throw new Error("Submission mancante nel log Segui riuscito.");
    }
    for (const item2 of submission.payload.packages) {
      if (!isRecord7(item2) || !Array.isArray(item2.links)) {
        throw new Error("Submission non valida nel log Segui riuscito.");
      }
      for (const rawLink of item2.links) {
        const link = normalizeArchiveUrl(rawLink);
        if (!link) throw new Error("Link archivio non valido nel log Segui riuscito.");
        processed.add(link);
      }
    }
  }
  return processed;
}
function prepareFollowVariants(variants, hosts, processedLinks) {
  const currentLinks = new Set(variants.flatMap((variant) => selectArchiveLinks(variant.links, hosts)));
  const processedCount = [...currentLinks].filter((link) => processedLinks.has(link)).length;
  const emitted = /* @__PURE__ */ new Set();
  const prepared = variants.flatMap((variant) => {
    const links = selectArchiveLinks(variant.links, hosts).filter((link) => {
      if (processedLinks.has(link) || emitted.has(link)) return false;
      emitted.add(link);
      return true;
    });
    return links.length ? [{ ...variant, links }] : [];
  });
  const newLinks = new Set(prepared.flatMap((variant) => variant.links));
  return {
    variants: prepared,
    currentCount: currentLinks.size,
    processedCount,
    newCount: newLinks.size
  };
}

// src/background/log-directory.ts
var DATABASE_NAME = "jspider-local-files";
var DATABASE_VERSION = 1;
var STORE_NAME = "handles";
var DIRECTORY_KEY = "quick-workflow-log-directory";
async function readDirectoryPermission(handle2) {
  try {
    return await handle2.queryPermission({ mode: "readwrite" });
  } catch {
    return "unknown";
  }
}
function request(operation) {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result);
    operation.onerror = () => reject(operation.error ?? new Error("IndexedDB non disponibile."));
  });
}
function waitForTransaction(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    const failed = () => reject(transaction.error ?? new Error("Salvataggio IndexedDB non riuscito."));
    transaction.onerror = failed;
    transaction.onabort = failed;
  });
}
var LogDirectoryRepository = class {
  constructor(suppliedFactory) {
    this.suppliedFactory = suppliedFactory;
  }
  suppliedFactory;
  open() {
    return new Promise((resolve, reject) => {
      const operation = (this.suppliedFactory ?? indexedDB).open(DATABASE_NAME, DATABASE_VERSION);
      operation.onupgradeneeded = () => {
        if (!operation.result.objectStoreNames.contains(STORE_NAME)) {
          operation.result.createObjectStore(STORE_NAME);
        }
      };
      operation.onsuccess = () => resolve(operation.result);
      operation.onerror = () => reject(operation.error ?? new Error("IndexedDB non disponibile."));
    });
  }
  async load() {
    const database = await this.open();
    try {
      const value = await request(database.transaction(STORE_NAME).objectStore(STORE_NAME).get(DIRECTORY_KEY));
      return value && typeof value === "object" && "getFileHandle" in value ? value : null;
    } finally {
      database.close();
    }
  }
  async save(handle2) {
    const database = await this.open();
    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const committed = waitForTransaction(transaction);
      await request(transaction.objectStore(STORE_NAME).put(handle2, DIRECTORY_KEY));
      await committed;
    } finally {
      database.close();
    }
  }
  async status() {
    const handle2 = await this.load();
    if (!handle2) return { configured: false, name: null, permission: "missing" };
    return {
      configured: true,
      name: handle2.name,
      permission: await readDirectoryPermission(handle2)
    };
  }
};
function pad2(value, length = 2) {
  return String(value).padStart(length, "0");
}
function createWorkflowLogFilename(workflowName, startedAt) {
  const safeName = workflowName.trim().replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_").replace(/\s+/g, "_").replace(/_+/g, "_").replace(/^[_.]+|[_.]+$/g, "").slice(0, 100) || "Quick_Workflow";
  const date = new Date(startedAt);
  const timestamp2 = [
    date.getFullYear(),
    pad2(date.getMonth() + 1),
    pad2(date.getDate())
  ].join("-") + "_" + [
    pad2(date.getHours()),
    pad2(date.getMinutes()),
    pad2(date.getSeconds()),
    pad2(date.getMilliseconds(), 3)
  ].join("-");
  return `${timestamp2}_${safeName}.json`;
}
var QuickWorkflowFileWriter = class {
  constructor(repository) {
    this.repository = repository;
  }
  repository;
  async write(document2) {
    const directory = await this.repository.load();
    if (!directory) return false;
    const permission = await readDirectoryPermission(directory);
    if (permission !== "granted" && permission !== "unknown") {
      return false;
    }
    const file = await directory.getFileHandle(document2.fileName, { create: true });
    const writable = await file.createWritable();
    await writable.write(`${JSON.stringify(document2, null, 2)}
`);
    await writable.close();
    return true;
  }
};
var FollowLogHistoryReader = class {
  constructor(repository) {
    this.repository = repository;
  }
  repository;
  async read(key) {
    const sourceUrl2 = requireArticleSourceUrl(key.sourceUrl);
    const directory = await this.repository.load();
    if (!directory) throw new Error("Configura la cartella log per usare Segui stagione.");
    const permission = await readDirectoryPermission(directory);
    if (permission !== "granted" && permission !== "unknown") {
      throw new Error("Permesso alla cartella log non disponibile.");
    }
    if (typeof directory.entries !== "function") {
      throw new Error("Il browser non consente di leggere la cartella log configurata.");
    }
    const indexed = [];
    for await (const [name, handle2] of directory.entries()) {
      if (handle2.kind !== "file") continue;
      const parsed = parseFollowLogFilename(name);
      if (parsed && parsed.mediaKind === key.mediaKind && parsed.tmdbId === key.tmdbId && parsed.season === key.season) {
        indexed.push({ name, key: parsed });
      }
    }
    indexed.sort((left, right) => left.name.localeCompare(right.name));
    const cache = /* @__PURE__ */ new Map();
    const read = async (name, required) => {
      if (cache.has(name)) return cache.get(name);
      try {
        const handle2 = await directory.getFileHandle(name);
        const file = await handle2.getFile();
        const document2 = JSON.parse(await file.text());
        if (document2 === null || typeof document2 !== "object" || Array.isArray(document2) || document2.fileName !== name) {
          throw new Error("filename mismatch");
        }
        cache.set(name, document2);
        return document2;
      } catch {
        if (required) throw new Error(`Log Segui illeggibile: ${name}`);
        return null;
      }
    };
    let historicalHosts = null;
    const documents = [];
    for (const candidate2 of indexed) {
      const sameHosts = sameFollowChain(candidate2.key, key);
      const document2 = await read(candidate2.name, sameHosts);
      if (!document2) continue;
      let started;
      try {
        started = hasSuccessfulFollowStart(document2);
      } catch {
        if (sameHosts) throw new Error(`Log Segui illeggibile: ${candidate2.name}`);
        continue;
      }
      let articleUrl;
      try {
        articleUrl = requireArticleSourceUrl(document2.sourceUrl);
      } catch {
        if (started || sameHosts) {
          throw new Error(`Link articolo mancante o non valido nel log Segui: ${candidate2.name}`);
        }
        continue;
      }
      if (started && articleUrl !== sourceUrl2) {
        throw new Error(`Segui stagione appartiene a un altro articolo. Apri l\u2019articolo originale: ${articleUrl}`);
      }
      if (started && historicalHosts === null) historicalHosts = candidate2.key.hosts;
      if (sameHosts && articleUrl === sourceUrl2) documents.push(document2);
    }
    return { documents, matchedFiles: documents.length, historicalHosts };
  }
};

// src/background/tcs-follow-outbox.ts
function safeOutboxFileName(value) {
  if (!value.endsWith(".tcs.json") || value.includes("/") || value.includes("\\") || value.length > 259) {
    throw new Error("Nome outbox TCS non valido.");
  }
  return value;
}
async function requirePairedLog(directory, document2) {
  let value;
  try {
    const handle2 = await directory.getFileHandle(document2.pairedLogFileName);
    value = JSON.parse(await (await handle2.getFile()).text());
  } catch {
    throw new Error("Log associato TCS Follow mancante o illeggibile.");
  }
  if (value === null || typeof value !== "object" || Array.isArray(value) || value.fileName !== document2.pairedLogFileName || value.runId !== document2.registrationId) {
    throw new Error("Il registrationId del log associato non coincide con l\u2019outbox TCS.");
  }
}
function journalFileName(fileName) {
  return `.${safeOutboxFileName(fileName)}.journal.tmp`;
}
function finalNameFromJournal(fileName) {
  if (!fileName.startsWith(".") || !fileName.endsWith(".tcs.json.journal.tmp")) return null;
  return safeOutboxFileName(fileName.slice(1, -".journal.tmp".length));
}
async function readCandidate(directory, fileName) {
  try {
    const handle2 = await directory.getFileHandle(fileName);
    const text = await (await handle2.getFile()).text();
    return { kind: "valid", document: parseTcsFollowOutbox(JSON.parse(text)) };
  } catch (reason) {
    if (reason instanceof DOMException && reason.name === "NotFoundError") return { kind: "missing" };
    return { kind: "invalid" };
  }
}
async function recoverableDocument(directory, fileName, optional = false) {
  const safeName = safeOutboxFileName(fileName);
  const journal = await readCandidate(directory, journalFileName(safeName));
  if (journal.kind === "valid") {
    if (createTcsFollowOutboxFilename(journal.document.pairedLogFileName) !== safeName) {
      throw new Error(`Outbox TCS illeggibile: ${safeName}`);
    }
    return journal.document;
  }
  const final = await readCandidate(directory, safeName);
  if (final.kind === "valid") return final.document;
  if (optional && journal.kind === "missing" && final.kind === "missing") return null;
  throw new Error(`Outbox TCS illeggibile: ${safeName}`);
}
var TcsFollowOutboxStore = class {
  constructor(repository) {
    this.repository = repository;
  }
  repository;
  async directory() {
    const directory = await this.repository.load();
    if (!directory) throw new Error("Configura la cartella log per usare TCS Follow.");
    const permission = await readDirectoryPermission(directory);
    if (permission !== "granted" && permission !== "unknown") {
      throw new Error("Permesso alla cartella log richiesto per TCS Follow.");
    }
    return directory;
  }
  async atomicWrite(directory, fileName, document2) {
    const safeName = safeOutboxFileName(fileName);
    const temporaryName = journalFileName(safeName);
    const serialized = `${JSON.stringify(parseTcsFollowOutbox(document2), null, 2)}
`;
    const temporary = await directory.getFileHandle(temporaryName, { create: true });
    const temporaryWriter = await temporary.createWritable();
    await temporaryWriter.write(serialized);
    await temporaryWriter.close();
    const committedText = await (await temporary.getFile()).text();
    const destination = await directory.getFileHandle(safeName, { create: true });
    const destinationWriter = await destination.createWritable();
    await destinationWriter.write(committedText);
    await destinationWriter.close();
    try {
      await directory.removeEntry?.(temporaryName);
    } catch {
    }
  }
  async write(document2) {
    const valid = parseTcsFollowOutbox(document2);
    const fileName = createTcsFollowOutboxFilename(valid.pairedLogFileName);
    const directory = await this.directory();
    await requirePairedLog(directory, valid);
    const existing = await recoverableDocument(directory, fileName, true);
    if (existing) {
      if (JSON.stringify(existing) === JSON.stringify(valid)) return;
      throw new Error("Outbox TCS gi\xE0 esistente.");
    }
    await this.atomicWrite(directory, fileName, valid);
  }
  async update(fileName, change) {
    const safeName = safeOutboxFileName(fileName);
    const directory = await this.directory();
    const current = await recoverableDocument(directory, safeName);
    if (!current) throw new Error(`Outbox TCS illeggibile: ${safeName}`);
    const updated = parseTcsFollowOutbox(await change(current));
    if (updated.registrationId !== current.registrationId || updated.pairedLogFileName !== current.pairedLogFileName) {
      throw new Error("Identit\xE0 outbox TCS non modificabile.");
    }
    await requirePairedLog(directory, updated);
    await this.atomicWrite(directory, safeName, updated);
    return updated;
  }
  async read(fileName) {
    const directory = await this.directory();
    return recoverableDocument(directory, safeOutboxFileName(fileName), true);
  }
  async listPending() {
    const directory = await this.directory();
    const pending4 = [];
    const fileNames = /* @__PURE__ */ new Set();
    for await (const [name, handle2] of directory.entries()) {
      if (handle2.kind !== "file") continue;
      if (name.endsWith(".tcs.json")) fileNames.add(safeOutboxFileName(name));
      else {
        const recoveredName = finalNameFromJournal(name);
        if (recoveredName) fileNames.add(recoveredName);
      }
    }
    for (const name of [...fileNames].sort()) {
      const document2 = await recoverableDocument(directory, name);
      if (!document2) throw new Error(`Outbox TCS illeggibile: ${name}`);
      if (document2.state !== "registered") pending4.push({ fileName: name, document: document2 });
    }
    return pending4;
  }
};

// src/background/tcs-follow-orchestrator.ts
var START_RECOVERY_STATES = /* @__PURE__ */ new Set([
  "awaiting_start",
  "start_failed",
  "start_uncertain"
]);
var MANUAL_TCS_CODES = /* @__PURE__ */ new Set([
  "invalid_request",
  "unauthorized",
  "payload_too_large",
  "follow_api_not_configured",
  "permission_denied",
  "missing_token",
  "invalid_response",
  "response_too_large",
  "unexpected_status"
]);
function transition(document2, state2, attempt) {
  return parseTcsFollowOutbox({
    ...document2,
    state: state2,
    attempts: attempt ? [...document2.attempts, attempt] : document2.attempts
  });
}
function workflowStartedAt(workflow, fallback) {
  const value = workflow.started_at ?? workflow.startedAt;
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : fallback;
}
var TcsFollowOrchestrator = class {
  constructor(store, taskflow, tcs, now = () => (/* @__PURE__ */ new Date()).toISOString()) {
    this.store = store;
    this.taskflow = taskflow;
    this.tcs = tcs;
    this.now = now;
  }
  store;
  taskflow;
  tcs;
  now;
  operations = /* @__PURE__ */ new Map();
  locked(fileName, operation) {
    const previous = this.operations.get(fileName) ?? Promise.resolve();
    const result2 = previous.then(operation, operation);
    const settled = result2.then(() => void 0, () => void 0);
    this.operations.set(fileName, settled);
    void settled.finally(() => {
      if (this.operations.get(fileName) === settled) this.operations.delete(fileName);
    });
    return result2;
  }
  pending() {
    return this.store.listPending();
  }
  async prepareForStart(document2) {
    const fileName = createTcsFollowOutboxFilename(document2.pairedLogFileName);
    return this.locked(fileName, async () => {
      await this.store.write(document2);
      const updated = await this.store.update(fileName, (current) => markTcsFollowStartRequested(current, this.now()));
      return { fileName, document: updated };
    });
  }
  async retryPreparation(document2) {
    const fileName = createTcsFollowOutboxFilename(document2.pairedLogFileName);
    return this.locked(fileName, async () => {
      const workflow = await this.taskflow.getWorkflow(document2.draft.workflowId);
      let current = await this.store.read(fileName);
      if (current) {
        if (current.registrationId !== document2.registrationId || current.draft.workflowId !== document2.draft.workflowId) {
          throw new Error("Checkpoint e outbox TCS Follow non coerenti.");
        }
      } else {
        await this.store.write(document2);
        current = await this.store.update(fileName, (value) => markTcsFollowStartRequested(value, this.now()));
      }
      if (current.state === "registered" || current.state === "conflict") return current;
      if (["pending", "manual_action_required"].includes(current.state)) {
        if (!taskFlowWorkflowStarted(workflow)) {
          throw new Error("Workflow TaskFlow non avviato ma outbox gi\xE0 pronta per TCS.");
        }
        return this.registerRequestUnlocked(fileName, current);
      }
      if (!START_RECOVERY_STATES.has(current.state)) {
        throw new Error(`Lo stato ${current.state} non consente il recupero preparazione.`);
      }
      if (taskFlowWorkflowStarted(workflow)) {
        return this.registerStartedUnlocked(fileName, workflowStartedAt(workflow, this.now()));
      }
      await this.store.update(fileName, (value) => markTcsFollowStartRequested(value, this.now()));
      let started;
      try {
        started = await this.taskflow.startWorkflow(current.draft.workflowId);
      } catch (reason) {
        return this.recordStartFailureUnlocked(fileName, reason);
      }
      if (!taskFlowWorkflowStarted(started)) {
        return this.recordStartFailureUnlocked(fileName, new Error("Risposta Start non conclusiva."));
      }
      return this.registerStartedUnlocked(fileName, workflowStartedAt(started, this.now()));
    });
  }
  async document(fileName) {
    const match = (await this.store.listPending()).find((entry) => entry.fileName === fileName);
    if (!match) throw new Error(`Outbox TCS non trovata: ${fileName}`);
    return match.document;
  }
  async recordStartFailureUnlocked(fileName, reason) {
    const certainHttpFailure = reason instanceof TaskFlowHttpError && reason.status >= 400;
    return this.store.update(fileName, (current) => transition(
      current,
      certainHttpFailure ? "start_failed" : "start_uncertain"
    ));
  }
  recordStartFailure(fileName, reason) {
    return this.locked(fileName, () => this.recordStartFailureUnlocked(fileName, reason));
  }
  async registerRequestUnlocked(fileName, document2) {
    if (!document2.request) throw new Error("Richiesta TCS Follow mancante.");
    try {
      await this.tcs.register(document2.request, document2.registrationId);
      return this.store.update(fileName, (current) => transition(current, "registered", {
        timestamp: this.now(),
        outcome: "registered"
      }));
    } catch (reason) {
      const failure = reason instanceof TcsFollowError ? reason : new TcsFollowError("network_error");
      const state2 = failure.code === "registration_conflict" ? "conflict" : MANUAL_TCS_CODES.has(failure.code) ? "manual_action_required" : "pending";
      return this.store.update(fileName, (current) => transition(current, state2, {
        timestamp: this.now(),
        outcome: "registration_failed",
        ...failure.status === void 0 ? {} : { httpStatus: failure.status },
        errorCode: failure.code
      }));
    }
  }
  async registerStartedUnlocked(fileName, startedAt) {
    const pending4 = await this.store.update(fileName, (current) => {
      if (!START_RECOVERY_STATES.has(current.state)) {
        throw new Error(`Lo stato ${current.state} non consente la conferma Start.`);
      }
      return markTcsFollowRegistrationPending(current, startedAt);
    });
    return this.registerRequestUnlocked(fileName, pending4);
  }
  registerStarted(fileName, startedAt = this.now()) {
    return this.locked(fileName, () => this.registerStartedUnlocked(fileName, startedAt));
  }
  retryStart(fileName) {
    return this.locked(fileName, async () => {
      const current = await this.document(fileName);
      if (!START_RECOVERY_STATES.has(current.state)) {
        throw new Error(`Lo stato ${current.state} non consente Riprova Start.`);
      }
      const workflow = await this.taskflow.getWorkflow(current.draft.workflowId);
      if (taskFlowWorkflowStarted(workflow)) {
        return this.registerStartedUnlocked(fileName, workflowStartedAt(workflow, this.now()));
      }
      await this.store.update(fileName, (document2) => markTcsFollowStartRequested(document2, this.now()));
      let started;
      try {
        started = await this.taskflow.startWorkflow(current.draft.workflowId);
      } catch (reason) {
        return this.recordStartFailureUnlocked(fileName, reason);
      }
      if (!taskFlowWorkflowStarted(started)) {
        return this.recordStartFailureUnlocked(fileName, new Error("Risposta Start non conclusiva."));
      }
      return this.registerStartedUnlocked(fileName, workflowStartedAt(started, this.now()));
    });
  }
  retryRegistration(fileName) {
    return this.locked(fileName, async () => {
      const current = await this.document(fileName);
      if (!["pending", "manual_action_required"].includes(current.state)) {
        throw new Error(`Lo stato ${current.state} non consente il retry TCS.`);
      }
      const pending4 = current.state === "pending" ? current : await this.store.update(fileName, (document2) => transition(document2, "pending"));
      return this.registerRequestUnlocked(fileName, pending4);
    });
  }
};

// src/background/remote-follow-checkpoint.ts
var STORAGE_KEY2 = "jspider.remoteFollowCheckpoints.v1";
var UUID3 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isRecord8(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function container(value) {
  if (!isRecord8(value) || Object.keys(value).sort().join(",") !== "entries,schemaVersion" || value.schemaVersion !== 1 || !isRecord8(value.entries)) {
    throw new Error("Checkpoint TCS Follow non validi.");
  }
  return value;
}
function parseRemoteFollowCheckpoint(value) {
  if (!isRecord8(value) || Object.keys(value).sort().join(",") !== "draft,kind,pairedLogFileName,registrationId,schemaVersion,workflowId" || value.schemaVersion !== 1 || value.kind !== "remote-follow-preparation" || typeof value.registrationId !== "string" || !UUID3.test(value.registrationId) || typeof value.workflowId !== "string" || !isRecord8(value.draft)) {
    throw new Error("Checkpoint TCS Follow non valido.");
  }
  const document2 = createTcsFollowOutbox({
    registrationId: value.registrationId,
    pairedLogFileName: value.pairedLogFileName,
    draft: {
      workflowId: value.workflowId,
      sources: value.draft.sources,
      selection: value.draft.selection,
      submittedLinks: value.draft.submittedLinks,
      show: value.draft.show,
      tcs: value.draft.tcs
    }
  });
  if (Object.keys(value.draft).sort().join(",") !== "selection,show,sources,submittedLinks,tcs") {
    throw new Error("Draft checkpoint TCS Follow non valido.");
  }
  return {
    schemaVersion: 1,
    kind: "remote-follow-preparation",
    registrationId: document2.registrationId,
    pairedLogFileName: document2.pairedLogFileName,
    workflowId: document2.draft.workflowId,
    draft: {
      sources: document2.draft.sources,
      selection: document2.draft.selection,
      submittedLinks: document2.draft.submittedLinks,
      show: document2.draft.show,
      tcs: document2.draft.tcs
    }
  };
}
function createRemoteFollowCheckpoint(document2) {
  return parseRemoteFollowCheckpoint({
    schemaVersion: 1,
    kind: "remote-follow-preparation",
    registrationId: document2.registrationId,
    pairedLogFileName: document2.pairedLogFileName,
    workflowId: document2.draft.workflowId,
    draft: {
      sources: document2.draft.sources,
      selection: document2.draft.selection,
      submittedLinks: document2.draft.submittedLinks,
      show: document2.draft.show,
      tcs: document2.draft.tcs
    }
  });
}
function checkpointOutbox(checkpoint) {
  const valid = parseRemoteFollowCheckpoint(checkpoint);
  return createTcsFollowOutbox({
    registrationId: valid.registrationId,
    pairedLogFileName: valid.pairedLogFileName,
    draft: { workflowId: valid.workflowId, ...valid.draft }
  });
}
function pending3(checkpoint) {
  return {
    kind: "checkpoint",
    checkpointId: checkpoint.registrationId,
    registrationId: checkpoint.registrationId,
    fileName: createTcsFollowOutboxFilename(checkpoint.pairedLogFileName),
    workflowId: checkpoint.workflowId,
    state: "preparation_pending",
    chain: {
      tmdbId: checkpoint.draft.show.tmdbId,
      season: checkpoint.draft.show.season,
      hosts: [...checkpoint.draft.selection.hosts],
      qualities: checkpoint.draft.selection.versions.map((version) => version.quality),
      sourceVersions: checkpoint.draft.selection.versions.map((version) => ({
        sourceId: version.sourceId,
        sourceVariantKey: version.sourceVariantKey
      }))
    }
  };
}
var invalidPending = (index) => ({
  kind: "checkpoint",
  checkpointId: `invalid-${index}`,
  registrationId: null,
  fileName: null,
  workflowId: null,
  state: "manual_action_required",
  chain: null
});
var RemoteFollowCheckpointStore = class {
  constructor(storage) {
    this.storage = storage;
  }
  storage;
  async load() {
    const stored = (await this.storage.get(STORAGE_KEY2))[STORAGE_KEY2];
    if (stored === void 0) return { schemaVersion: 1, entries: {} };
    return container(stored);
  }
  async save(value) {
    const checkpoint = parseRemoteFollowCheckpoint(value);
    const current = await this.load();
    const existing = current.entries[checkpoint.registrationId];
    if (existing !== void 0 && JSON.stringify(parseRemoteFollowCheckpoint(existing)) !== JSON.stringify(checkpoint)) {
      throw new Error("Checkpoint TCS Follow gi\xE0 esistente.");
    }
    await this.storage.set({ [STORAGE_KEY2]: {
      schemaVersion: 1,
      entries: { ...current.entries, [checkpoint.registrationId]: checkpoint }
    } });
  }
  async read(registrationId, fileName) {
    if (!UUID3.test(registrationId)) throw new Error("RegistrationId checkpoint TCS Follow non valido.");
    const checkpoint = parseRemoteFollowCheckpoint((await this.load()).entries[registrationId]);
    if (createTcsFollowOutboxFilename(checkpoint.pairedLogFileName) !== fileName) {
      throw new Error("File checkpoint TCS Follow non coerente.");
    }
    return checkpoint;
  }
  async remove(registrationId) {
    if (!UUID3.test(registrationId)) throw new Error("RegistrationId checkpoint TCS Follow non valido.");
    const current = await this.load();
    const entries2 = { ...current.entries };
    delete entries2[registrationId];
    await this.storage.set({ [STORAGE_KEY2]: { schemaVersion: 1, entries: entries2 } });
  }
  async listPending() {
    let current;
    try {
      current = await this.load();
    } catch {
      return [invalidPending(1)];
    }
    const result2 = [];
    let invalid = 0;
    for (const [key, value] of Object.entries(current.entries).sort(([left], [right]) => left.localeCompare(right))) {
      try {
        const checkpoint = parseRemoteFollowCheckpoint(value);
        if (checkpoint.registrationId !== key) throw new Error("Identit\xE0 checkpoint incoerente.");
        result2.push(pending3(checkpoint));
      } catch {
        result2.push(invalidPending(++invalid));
      }
    }
    return result2;
  }
};

// src/background/tmdb-client.ts
var TmdbClient = class {
  #credential;
  #fetcher;
  constructor(credential, fetcher = (request2) => fetch(request2)) {
    this.#credential = credential.trim();
    if (!this.#credential) throw new Error("Configura il token o la API key TMDB.");
    this.#fetcher = fetcher;
  }
  async request(path, params) {
    if (!/^\/[a-z0-9/_-]+$/i.test(path)) throw new Error("Percorso TMDB non valido.");
    const url = new URL(`https://api.themoviedb.org/3${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== void 0 && value !== null) url.searchParams.set(key, String(value));
    }
    const v3Key = /^[a-f0-9]{32}$/i.test(this.#credential);
    if (v3Key) url.searchParams.set("api_key", this.#credential);
    const request2 = new Request(url, {
      headers: {
        accept: "application/json",
        ...!v3Key ? { authorization: `Bearer ${this.#credential}` } : {}
      }
    });
    let response;
    try {
      response = await this.#fetcher(request2);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Connessione a TMDB non riuscita.";
      throw new Error(message.split(this.#credential).join("[redacted]"));
    }
    let body;
    try {
      body = await response.json();
    } catch {
      throw new Error("TMDB ha restituito JSON non valido.");
    }
    if (!response.ok) {
      const message = body !== null && typeof body === "object" && !Array.isArray(body) && typeof body.status_message === "string" ? String(body.status_message) : `TMDB ha risposto HTTP ${response.status}.`;
      throw new Error(message.split(this.#credential).join("[redacted]"));
    }
    return body;
  }
};

// src/background/tmdb-genres.ts
var TmdbGenreCatalog = class {
  catalogs = /* @__PURE__ */ new Map();
  load(kind, request2) {
    const cached = this.catalogs.get(kind);
    if (cached) return cached;
    const pending4 = Promise.resolve().then(() => request2("/genre/" + kind + "/list", { language: "it-IT" })).then((raw) => {
      const genres = raw !== null && typeof raw === "object" ? raw.genres : null;
      if (!Array.isArray(genres)) throw new Error("Catalogo generi TMDB non valido.");
      const names = /* @__PURE__ */ new Map();
      for (const value of genres) {
        if (value === null || typeof value !== "object") continue;
        const { id, name } = value;
        if (typeof id === "number" && Number.isSafeInteger(id) && id > 0 && typeof name === "string" && name.trim()) {
          names.set(id, name.trim());
        }
      }
      return names;
    }).catch(() => {
      this.catalogs.delete(kind);
      return /* @__PURE__ */ new Map();
    });
    this.catalogs.set(kind, pending4);
    return pending4;
  }
};
function withTmdbGenres(result2, catalog) {
  return {
    ...result2,
    candidates: result2.candidates.map((candidate2) => ({
      ...candidate2,
      genres: [...new Set((candidate2.genreIds ?? []).flatMap((id) => catalog.get(id) ?? []))]
    }))
  };
}

// src/domain/emby.ts
function fileStem(path) {
  const value = path.trim();
  let source = value;
  if (/^https?:\/\//i.test(value)) {
    try {
      source = decodeURIComponent(new URL(value).pathname);
    } catch {
      source = value.split("#", 1)[0] ?? value;
    }
  }
  const file = source.split(/[\\/]/).filter(Boolean).at(-1) ?? "";
  return file.replace(/\.[^.\\/]+$/, "");
}
function normalizedTitle(value) {
  return value.normalize("NFKD").replace(new RegExp("\\p{Diacritic}", "gu"), "").toLocaleLowerCase("it").replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim().replace(/\s+/g, " ");
}
function filenames(items) {
  const names = /* @__PURE__ */ new Set();
  for (const item2 of items) {
    const physicalPaths = [
      item2.path,
      ...item2.mediaSources.map((source) => source.path)
    ];
    const paths = physicalPaths.some((path) => path.trim()) ? physicalPaths : [item2.fileName ?? ""];
    for (const path of paths) {
      const name = fileStem(path);
      if (name) names.add(name);
    }
  }
  return [...names];
}
function selectDefaultEmbySeason(seasons) {
  const normal = seasons.filter((season) => season.number > 0);
  const candidates2 = normal.length ? normal : seasons;
  return candidates2.reduce((latest, season) => latest === null || season.number > latest.number ? season : latest, null);
}
function episodeOneFilenames(items) {
  return filenames(items.filter((item2) => item2.indexNumber === 1));
}
function matchingEmbyItems(items, input) {
  if (input.mode === "tmdb") return [...items];
  const expectedTitle = normalizedTitle(input.title);
  return items.filter((item2) => normalizedTitle(item2.name) === expectedTitle && (input.year === void 0 || item2.productionYear === input.year));
}
function resolveEmbyPresence(items, input) {
  const exact = matchingEmbyItems(items, input);
  if (exact.length === 0) return { state: "absent", files: [] };
  return {
    state: input.mode === "tmdb" || exact.length === 1 ? "present" : "ambiguous",
    files: filenames(exact)
  };
}

// src/background/emby-client.ts
function isRecord9(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function normalizeBaseUrl(value) {
  const url = new URL(value.trim());
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error("URL Emby non valido.");
  return url.toString().replace(/\/$/, "");
}
function item(value) {
  if (!isRecord9(value)) return null;
  const providerIds = isRecord9(value.ProviderIds) ? Object.fromEntries(Object.entries(value.ProviderIds).filter((entry) => typeof entry[1] === "string")) : {};
  const mediaSources = Array.isArray(value.MediaSources) ? value.MediaSources.flatMap((source) => isRecord9(source) && typeof source.Path === "string" ? [{ path: source.Path }] : []) : [];
  return {
    id: typeof value.Id === "string" ? value.Id : "",
    name: typeof value.Name === "string" ? value.Name : "",
    type: typeof value.Type === "string" ? value.Type : "",
    indexNumber: typeof value.IndexNumber === "number" ? value.IndexNumber : null,
    productionYear: typeof value.ProductionYear === "number" ? value.ProductionYear : null,
    path: typeof value.Path === "string" ? value.Path : "",
    ...typeof value.FileName === "string" ? { fileName: value.FileName } : {},
    providerIds,
    mediaSources
  };
}
function endpoint(baseUrl) {
  return new URL(`${baseUrl}${/\/emby$/i.test(new URL(baseUrl).pathname) ? "" : "/emby"}/Items`);
}
function tvEndpoint(baseUrl, seriesId, resource) {
  const root = `${baseUrl}${/\/emby$/i.test(new URL(baseUrl).pathname) ? "" : "/emby"}`;
  return new URL(`${root}/Shows/${encodeURIComponent(seriesId)}/${resource}`);
}
function resolutionInput(input) {
  return input.mode === "tmdb" ? { mode: "tmdb" } : { mode: "title", title: input.title, ...input.year === void 0 ? {} : { year: input.year } };
}
var EmbyClient = class {
  constructor(baseUrl, token, fetcher = (request2) => fetch(request2), timeoutMs = 1e4) {
    this.token = token;
    this.fetcher = fetcher;
    this.timeoutMs = timeoutMs;
    this.baseUrl = normalizeBaseUrl(baseUrl);
    if (!token.trim()) throw new Error("Token Emby non configurato.");
  }
  token;
  fetcher;
  timeoutMs;
  baseUrl;
  async getItems(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    let response;
    try {
      response = await this.fetcher(new Request(url, {
        method: "GET",
        headers: { "X-Emby-Token": this.token },
        signal: controller.signal
      }));
    } catch (reason) {
      if (controller.signal.aborted || reason instanceof DOMException && reason.name === "AbortError") {
        throw new Error("Emby non raggiungibile entro il tempo previsto.");
      }
      throw new Error("Server Emby non raggiungibile.");
    } finally {
      clearTimeout(timeout);
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error("Token Emby non valido o non autorizzato.");
    }
    if (!response.ok) throw new Error(`Controllo Emby non riuscito (HTTP ${response.status}).`);
    let value;
    try {
      value = await response.json();
    } catch {
      throw new Error("Risposta Emby non valida.");
    }
    if (!isRecord9(value) || !Array.isArray(value.Items) || typeof value.TotalRecordCount !== "number") {
      throw new Error("Risposta Emby non valida.");
    }
    const items = value.Items.map(item).filter((entry) => entry !== null);
    if (items.length !== value.Items.length) throw new Error("Risposta Emby non valida.");
    return items;
  }
  async lookup(input) {
    const url = endpoint(this.baseUrl);
    url.searchParams.set("Recursive", "true");
    url.searchParams.set("IncludeItemTypes", input.mediaKind === "movie" ? "Movie" : "Series");
    url.searchParams.set("Fields", "ProviderIds,Path");
    if (input.mode === "tmdb") {
      url.searchParams.set("AnyProviderIdEquals", `tmdb.${input.tmdbId}`);
    } else {
      url.searchParams.set("SearchTerm", input.title);
      if (input.year !== void 0) url.searchParams.set("Years", String(input.year));
    }
    const items = await this.getItems(url);
    const matchInput = resolutionInput(input);
    const result2 = resolveEmbyPresence(items, matchInput);
    if (input.mediaKind !== "tv" || result2.state !== "present") return result2;
    const matchingSeries = matchingEmbyItems(items, matchInput);
    if (matchingSeries.length > 1) return { ...result2, state: "ambiguous" };
    const series = matchingSeries[0];
    if (!series?.id) throw new Error("Risposta Emby non valida.");
    const seasonItems = await this.getItems(tvEndpoint(this.baseUrl, series.id, "Seasons"));
    const seasons = seasonItems.map((season) => season.id && typeof season.indexNumber === "number" ? { id: season.id, number: season.indexNumber, name: season.name } : null);
    if (seasons.some((season) => season === null)) throw new Error("Risposta Emby non valida.");
    const sortedSeasons = seasons.sort((left, right) => left.number - right.number);
    const selected = selectDefaultEmbySeason(sortedSeasons);
    const selectedFiles = selected ? (await this.lookupSeasonEpisodeOne(series.id, selected.id)).files : [];
    return {
      state: "present",
      files: selectedFiles,
      series: {
        seriesId: series.id,
        seasons: sortedSeasons,
        selectedSeasonId: selected?.id ?? null
      }
    };
  }
  async lookupSeasonEpisodeOne(seriesId, seasonId) {
    if (!seriesId.trim() || !seasonId.trim()) throw new Error("Identificatore Emby non valido.");
    const url = tvEndpoint(this.baseUrl, seriesId, "Episodes");
    url.searchParams.set("SeasonId", seasonId);
    url.searchParams.set("Fields", "Path,FileName,MediaSources");
    const episodes = await this.getItems(url);
    if (episodes.some((episode) => !episode.id || episode.type !== "Episode" || typeof episode.indexNumber !== "number")) {
      throw new Error("Risposta Emby non valida.");
    }
    const files = episodeOneFilenames(episodes);
    if (episodes.some((episode) => episode.indexNumber === 1) && files.length === 0) {
      throw new Error("Risposta Emby non valida.");
    }
    return { seasonId, files };
  }
};

// src/domain/media-ratings.ts
var sourceOrder = [
  "imdb",
  "tomatoes",
  "popcorn",
  "metacritic",
  "metacriticuser",
  "letterboxd",
  "trakt",
  "rogerebert",
  "myanimelist",
  "justwatch"
];
var labels = {
  imdb: "IMDb",
  tomatoes: "Rotten Tomatoes critica",
  popcorn: "Rotten Tomatoes pubblico",
  metacritic: "Metacritic",
  metacriticuser: "Metacritic utenti",
  letterboxd: "Letterboxd",
  trakt: "Trakt",
  rogerebert: "Roger Ebert",
  myanimelist: "MyAnimeList",
  justwatch: "JustWatch"
};
function record(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function relativePath(value, prefix2) {
  if (typeof value !== "string" || !prefix2.test(value) || value.includes("..") || value.includes("\\")) return null;
  return value;
}
function finiteValue(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
function textValue(value) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}
function ratingValue(source, value) {
  if (source === "tomatoes" || source === "popcorn" || source === "trakt") return `${textValue(value)}%`;
  if (source === "rogerebert") return `${textValue(value)}/4`;
  return textValue(value);
}
function searchQuery(input) {
  return [input.title.trim(), input.year.trim()].filter(Boolean).join(" ");
}
function queryUrl(origin, pathname, key, value) {
  const url = new URL(pathname, origin);
  url.searchParams.set(key, value);
  return url.toString();
}
function providerSearchUrl(source, input) {
  const query2 = searchQuery(input);
  if (source === "imdb") return queryUrl("https://www.imdb.com", "/find/", "q", query2) + "&s=tt";
  if (source === "tomatoes" || source === "popcorn") {
    return queryUrl("https://www.rottentomatoes.com", "/search", "search", query2);
  }
  if (source === "metacritic" || source === "metacriticuser") {
    return `https://www.metacritic.com/search/${encodeURIComponent(query2)}/`;
  }
  if (source === "letterboxd") return `https://letterboxd.com/search/${encodeURIComponent(query2)}/`;
  if (source === "trakt") {
    return `https://trakt.tv/search/tmdb/${input.tmdbId}?id_type=${input.mediaKind === "movie" ? "movie" : "show"}`;
  }
  if (source === "rogerebert") return queryUrl("https://www.rogerebert.com", "/search", "query", query2);
  if (source === "myanimelist") {
    const url = new URL("/anime.php", "https://myanimelist.net");
    url.searchParams.set("q", query2);
    url.searchParams.set("cat", "anime");
    return url.toString();
  }
  return queryUrl("https://www.justwatch.com", "/it/cerca", "q", query2);
}
function sourceUrl(source, item2, ratings, ids, mediaKind) {
  const imdb = typeof ids.imdb === "string" && /^tt\d+$/.test(ids.imdb) ? ids.imdb : "";
  if (source === "imdb") return imdb ? `https://www.imdb.com/title/${imdb}/` : null;
  if (source === "trakt") {
    return Number.isSafeInteger(ids.trakt) && Number(ids.trakt) > 0 ? `https://trakt.tv/${mediaKind === "movie" ? "movies" : "shows"}/${String(ids.trakt)}` : null;
  }
  if (source === "myanimelist") {
    return Number.isSafeInteger(ids.mal) && Number(ids.mal) > 0 ? `https://myanimelist.net/anime/${String(ids.mal)}` : null;
  }
  if (source === "tomatoes" || source === "popcorn") {
    const path = relativePath(item2.url, /^\/(?:m|tv)\/[A-Za-z0-9._~/-]+$/);
    return path ? `https://www.rottentomatoes.com${path}` : null;
  }
  if (source === "letterboxd") {
    const path = relativePath(item2.url, /^\/film\/[A-Za-z0-9._~/-]+$/);
    return path ? `https://letterboxd.com${path}` : null;
  }
  if (source === "metacritic" || source === "metacriticuser") {
    const ownPath = relativePath(item2.url, /^\/[A-Za-z0-9._~-]+$/);
    const critic = ratings.find((rating) => rating.source === "metacritic");
    const criticPath = relativePath(critic?.url, /^\/[A-Za-z0-9._~-]+$/);
    const path = ownPath ?? criticPath;
    return path ? `https://www.metacritic.com/${mediaKind === "movie" ? "movie" : "tv"}${path}/` : null;
  }
  if (source === "rogerebert") {
    const slug = typeof item2.url === "string" && /^[A-Za-z0-9._~-]+$/.test(item2.url) ? item2.url : "";
    return slug ? `https://www.rogerebert.com/reviews/${slug}` : null;
  }
  return null;
}
function normalizeMdbListMedia(value, input) {
  const body = record(value) ?? {};
  const ids = record(body.ids) ?? {};
  const rawRatings = Array.isArray(body.ratings) ? body.ratings.map(record).filter((item2) => item2 !== null) : [];
  const ratings = [];
  for (const source of sourceOrder) {
    const item2 = rawRatings.find((candidate2) => candidate2.source === source) ?? {};
    const valueNumber = finiteValue(item2.value);
    const url = sourceUrl(source, item2, rawRatings, ids, input.mediaKind) ?? providerSearchUrl(source, input);
    const votes = Number.isSafeInteger(item2.votes) && Number(item2.votes) >= 0 ? Number(item2.votes) : null;
    ratings.push({
      source,
      label: labels[source],
      value: valueNumber === null ? null : ratingValue(source, valueNumber),
      votes,
      url
    });
  }
  const imdb = typeof ids.imdb === "string" && /^tt\d+$/.test(ids.imdb) ? ids.imdb : "";
  const awardsText = typeof body.awards === "string" ? body.awards.trim() : "";
  const awards = awardsText && awardsText !== "N/A" && imdb ? { text: awardsText, url: `https://www.imdb.com/title/${imdb}/awards/` } : null;
  return { ratings, awards, imdbId: imdb || null };
}

// src/background/mdblist-client.ts
var MdbListClient = class {
  #apiKey;
  #fetcher;
  constructor(apiKey, fetcher = (request2) => fetch(request2)) {
    this.#apiKey = apiKey.trim();
    if (!this.#apiKey) throw new Error("Configura la API key MDBList.");
    this.#fetcher = fetcher;
  }
  async lookup(input) {
    if (!Number.isSafeInteger(input.tmdbId) || input.tmdbId <= 0) throw new Error("ID TMDB MDBList non valido.");
    const type = input.mediaKind === "movie" ? "movie" : "show";
    const url = new URL(`https://api.mdblist.com/tmdb/${type}/${input.tmdbId}/`);
    url.searchParams.set("apikey", this.#apiKey);
    let response;
    try {
      response = await this.#fetcher(new Request(url, { headers: { accept: "application/json" } }));
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Connessione a MDBList non riuscita.";
      throw new Error(message.split(this.#apiKey).join("[redacted]"));
    }
    let body;
    try {
      body = await response.json();
    } catch {
      throw new Error("MDBList ha restituito JSON non valido.");
    }
    if (!response.ok) {
      const data = body !== null && typeof body === "object" && !Array.isArray(body) ? body : {};
      const message = typeof data.error === "string" ? data.error : `MDBList ha risposto HTTP ${response.status}.`;
      throw new Error(message.split(this.#apiKey).join("[redacted]"));
    }
    return normalizeMdbListMedia(body, input);
  }
};

// src/background/justwatch-client.ts
var query = `query GetRating($country: Country!, $language: Language!, $query: String!) {
  popularTitles(country: $country, filter: {searchQuery: $query}, first: 10) {
    edges {
      node {
        id
        objectType
        content(country: $country, language: $language) {
          title
          originalReleaseYear
          fullPath
          externalIds { imdbId }
          scoring { jwRating }
        }
      }
    }
  }
}`;
function record2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function normalize2(value) {
  return typeof value === "string" ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() : "";
}
function safeUrl(path, mediaKind) {
  if (typeof path !== "string" || !path.startsWith("/it/")) return null;
  const prefix2 = mediaKind === "movie" ? "/it/film/" : "/it/serie-tv/";
  try {
    const url = new URL(path, "https://www.justwatch.com");
    return url.origin === "https://www.justwatch.com" && url.pathname.startsWith(prefix2) && !url.username && !url.password && !url.search && !url.hash ? url.toString() : null;
  } catch {
    return null;
  }
}
function candidates(value) {
  const body = record2(value);
  const data = record2(body?.data);
  const popular = record2(data?.popularTitles);
  const edges = Array.isArray(popular?.edges) ? popular.edges : [];
  return edges.flatMap((edge) => {
    const node = record2(record2(edge)?.node);
    const content = record2(node?.content);
    const externalIds = record2(content?.externalIds);
    const scoring = record2(content?.scoring);
    if (!node || !content || typeof node.objectType !== "string" || typeof content.title !== "string" || !Number.isInteger(content.originalReleaseYear)) return [];
    const rawRating = scoring?.jwRating;
    return [{
      objectType: node.objectType,
      title: content.title,
      year: Number(content.originalReleaseYear),
      fullPath: content.fullPath,
      imdbId: typeof externalIds?.imdbId === "string" ? externalIds.imdbId : "",
      rating: typeof rawRating === "number" && Number.isFinite(rawRating) && rawRating >= 0 && rawRating <= 1 ? rawRating : null
    }];
  });
}
var JustWatchClient = class {
  #fetcher;
  constructor(fetcher = (request2) => fetch(request2)) {
    this.#fetcher = fetcher;
  }
  async lookup(input) {
    const title = input.title.trim();
    if (!title || !/^\d{4}$/.test(input.year)) return null;
    const request2 = new Request("https://apis.justwatch.com/graphql", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        query,
        variables: { country: "IT", language: "it", query: title }
      })
    });
    const response = await this.#fetcher(request2);
    let body;
    try {
      body = await response.json();
    } catch {
      throw new Error("JustWatch ha restituito JSON non valido.");
    }
    if (!response.ok) throw new Error(`JustWatch ha risposto HTTP ${response.status}.`);
    const expectedType = input.mediaKind === "movie" ? "MOVIE" : "SHOW";
    const typed = candidates(body).filter((candidate2) => candidate2.objectType === expectedType);
    const validImdb = typeof input.imdbId === "string" && /^tt\d+$/.test(input.imdbId) ? input.imdbId : "";
    const imdbMatches = validImdb ? typed.filter((candidate2) => candidate2.imdbId === validImdb) : [];
    if (imdbMatches.length > 1) return null;
    const titleMatches = typed.filter((candidate2) => normalize2(candidate2.title) === normalize2(title) && candidate2.year === Number(input.year));
    const selected = imdbMatches[0] ?? (titleMatches.length === 1 ? titleMatches[0] : null);
    if (!selected) return null;
    const url = safeUrl(selected.fullPath, input.mediaKind);
    if (!url) return null;
    return {
      source: "justwatch",
      label: "JustWatch",
      value: selected.rating === null ? null : `${Math.round(selected.rating * 100)}%`,
      votes: null,
      url
    };
  }
};

// src/background/omdb-client.ts
function record3(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
}
var OmdbClient = class {
  #apiKey;
  #fetcher;
  constructor(apiKey, fetcher = (request2) => fetch(request2)) {
    this.#apiKey = apiKey.trim();
    if (!this.#apiKey) throw new Error("Configura la API key OMDb.");
    this.#fetcher = fetcher;
  }
  async lookupAwards(imdbId) {
    if (!/^tt\d+$/.test(imdbId)) return null;
    const url = new URL("https://www.omdbapi.com/");
    url.searchParams.set("apikey", this.#apiKey);
    url.searchParams.set("i", imdbId);
    let response;
    try {
      response = await this.#fetcher(new Request(url, { headers: { accept: "application/json" } }));
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Connessione a OMDb non riuscita.";
      throw new Error(message.split(this.#apiKey).join("[redacted]"));
    }
    let body;
    try {
      body = await response.json();
    } catch {
      throw new Error("OMDb ha restituito JSON non valido.");
    }
    const data = record3(body) ?? {};
    if (!response.ok) {
      const message = typeof data.Error === "string" ? data.Error : `OMDb ha risposto HTTP ${response.status}.`;
      throw new Error(message.split(this.#apiKey).join("[redacted]"));
    }
    if (data.Response === "False") return null;
    const text = typeof data.Awards === "string" ? data.Awards.trim() : "";
    return text && text !== "N/A" ? { text, url: `https://www.imdb.com/title/${imdbId}/awards/` } : null;
  }
};

// src/background/quick-workflow-log.ts
var STORAGE_KEY3 = "jspider.quickWorkflowLog";
function serializable(value) {
  const seen = /* @__PURE__ */ new WeakSet();
  const json = JSON.stringify(value, (_key, candidate2) => {
    if (typeof candidate2 === "bigint") return candidate2.toString();
    if (candidate2 !== null && typeof candidate2 === "object") {
      if (seen.has(candidate2)) return "[Circular]";
      seen.add(candidate2);
    }
    return candidate2;
  });
  return json === void 0 ? null : JSON.parse(json);
}
function isDocument(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate2 = value;
  return typeof candidate2.startedAt === "string" && typeof candidate2.updatedAt === "string" && typeof candidate2.runId === "string" && typeof candidate2.workflowName === "string" && typeof candidate2.sourceUrl === "string" && candidate2.sourceUrl.length > 0 && typeof candidate2.fileName === "string" && Array.isArray(candidate2.entries);
}
var QuickWorkflowLogStore = class {
  constructor(storage, now = () => (/* @__PURE__ */ new Date()).toISOString(), createRunId = () => crypto.randomUUID(), history) {
    this.storage = storage;
    this.now = now;
    this.createRunId = createRunId;
    this.history = history;
  }
  storage;
  now;
  createRunId;
  history;
  operations = Promise.resolve();
  historyOperations = Promise.resolve();
  runs = /* @__PURE__ */ new Map();
  latestRunId = null;
  mirror(document2) {
    if (!this.history) return;
    this.historyOperations = this.historyOperations.then(() => this.history.write(document2)).then(() => void 0).catch(() => void 0);
  }
  async flushHistory(maxWaitMs = 500) {
    if (!this.history) return;
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, maxWaitMs);
      void this.historyOperations.finally(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
  serialize(operation) {
    const result2 = this.operations.then(operation, operation);
    this.operations = result2.then(() => void 0, () => void 0);
    return result2;
  }
  async readDirect() {
    const result2 = await this.storage.get(STORAGE_KEY3);
    const document2 = result2[STORAGE_KEY3];
    if (isDocument(document2)) return document2;
    if (document2 !== void 0) await this.storage.remove(STORAGE_KEY3);
    return null;
  }
  start(workflowName, articleUrl, follow, followRun, sources, suppliedRunId) {
    const sourceUrl2 = requireArticleSourceUrl(articleUrl);
    if (follow && requireArticleSourceUrl(follow.sourceUrl) !== sourceUrl2) {
      throw new Error("L\u2019articolo Segui non corrisponde all\u2019articolo Quick Workflow.");
    }
    const runId = suppliedRunId ?? this.createRunId();
    if (!runId || runId.trim() !== runId || /[\u0000-\u001f\u007f]/.test(runId)) {
      throw new Error("Identificatore log Quick Workflow non valido.");
    }
    return this.serialize(async () => {
      const timestamp2 = this.now();
      const document2 = {
        runId,
        workflowName,
        sourceUrl: sourceUrl2,
        ...sources ? { sources: serializable(sources) } : {},
        ...follow ? { follow: serializable({ ...follow, sourceUrl: sourceUrl2 }) } : {},
        fileName: follow ? createFollowLogFilename(follow, timestamp2) : createWorkflowLogFilename(workflowName, timestamp2),
        ...follow && followRun ? { followRun: serializable(followRun) } : {},
        startedAt: timestamp2,
        updatedAt: timestamp2,
        entries: []
      };
      this.runs.set(runId, document2);
      this.latestRunId = runId;
      try {
        await this.storage.set({ [STORAGE_KEY3]: document2 });
      } catch {
      }
      this.mirror(document2);
      return runId;
    });
  }
  async persistHistory(runId) {
    await this.operations;
    const document2 = this.runs.get(runId);
    if (!document2) throw new Error("Log Quick Workflow non trovato.");
    if (!this.history) throw new Error("Configura la cartella log per usare TCS Follow.");
    const persisted = await this.history.write(document2);
    if (persisted !== true) {
      throw new Error("Persistenza del log TCS Follow non riuscita.");
    }
    return document2;
  }
  append(event, runId) {
    return this.serialize(async () => {
      const timestamp2 = this.now();
      const targetRunId = runId ?? this.latestRunId;
      if (!targetRunId) return;
      const current = this.runs.get(targetRunId) ?? (this.latestRunId === targetRunId ? await this.readDirect() : null);
      if (!current || current.runId !== targetRunId) return;
      const entry = {
        timestamp: timestamp2,
        phase: event.phase,
        kind: event.kind,
        payload: serializable(event.payload),
        ...event.metadata ? { metadata: serializable(event.metadata) } : {}
      };
      const document2 = {
        ...current,
        updatedAt: timestamp2,
        entries: [...current.entries, entry],
        ...current.followRun ? { followRun: advanceFollowRunLog(current.followRun, entry, timestamp2) } : {}
      };
      this.runs.set(targetRunId, document2);
      if (this.latestRunId === targetRunId) {
        try {
          await this.storage.set({ [STORAGE_KEY3]: document2 });
        } catch {
        }
      }
      this.mirror(document2);
    });
  }
  async read() {
    await this.operations;
    return this.readDirect();
  }
  clear() {
    return this.serialize(async () => {
      this.latestRunId = null;
      await this.storage.remove(STORAGE_KEY3);
    });
  }
};
async function handleQuickWorkflowLogAction(action, store) {
  if (action === "taskflow.quickWorkflowLog.get") return store.read();
  if (action === "taskflow.quickWorkflowLog.clear") {
    await store.clear();
    return { cleared: true };
  }
  return void 0;
}

// src/background/application.ts
var tmdbGenres = new TmdbGenreCatalog();
var keeplinks;
var filecrypt;
var logDirectory = new LogDirectoryRepository();
var followLogHistory = new FollowLogHistoryReader(logDirectory);
var followOutbox = new TcsFollowOutboxStore(logDirectory);
var followCheckpoint = new RemoteFollowCheckpointStore({
  get: (key) => chrome.storage.local.get(key),
  set: (items) => chrome.storage.local.set(items)
});
var quickWorkflowLog = new QuickWorkflowLogStore({
  get: (key) => chrome.storage.local.get(key),
  set: (items) => chrome.storage.local.set(items),
  remove: (key) => chrome.storage.local.remove(key)
}, void 0, void 0, new QuickWorkflowFileWriter(logDirectory));
function serializeError(reason) {
  const serialized = {
    name: reason instanceof Error ? reason.name : "Error",
    message: reason instanceof Error ? reason.message : "Operazione non riuscita."
  };
  if (reason !== null && typeof reason === "object") {
    const record4 = reason;
    for (const key of ["status", "code", "details", "quickWorkflowPhase", "retrySubmission"]) {
      if (record4[key] !== void 0) serialized[key] = record4[key];
    }
  }
  if (reason instanceof SubmissionBatchError) serialized.analysis = reason.analysis;
  return serialized;
}
function isRecord10(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function requireFollowContext(value) {
  if (!isRecord10(value) || value.mediaKind !== "tv" || !Number.isSafeInteger(value.tmdbId) || Number(value.tmdbId) <= 0 || !Number.isSafeInteger(value.season) || Number(value.season) < 0 || typeof value.title !== "string" || !value.title.trim() || !Array.isArray(value.hosts)) {
    throw new Error("Dati Segui stagione non validi.");
  }
  const rawHosts = value.hosts;
  const hosts = normalizeFollowHosts(rawHosts);
  if (!hosts.length || hosts.length !== rawHosts.length) {
    throw new Error("Host Segui stagione non validi.");
  }
  return {
    mediaKind: "tv",
    tmdbId: Number(value.tmdbId),
    season: Number(value.season),
    hosts,
    title: value.title.trim(),
    sourceUrl: requireArticleSourceUrl(value.sourceUrl)
  };
}
function requireFollowVariants(value, season) {
  if (!Array.isArray(value) || !value.length || value.some((variant) => !isRecord10(variant) || variant.season !== season)) {
    throw new Error("Le versioni Segui devono appartenere a una sola stagione.");
  }
  return value;
}
function requireQuickWorkflowFollow(message) {
  if (message.follow === void 0) return void 0;
  const follow = requireFollowContext(message.follow);
  if (follow.sourceUrl !== requireArticleSourceUrl(message.sourceUrl)) {
    throw new Error("L\u2019articolo Segui non corrisponde all\u2019articolo Quick Workflow.");
  }
  const variants = requireFollowVariants(message.variants, follow.season);
  if (!message.autodownload) {
    throw new Error("Segui stagione richiede Autodownload e l\u2019avvio del workflow.");
  }
  const quickHosts = Array.isArray(message.hosts) ? normalizeFollowHosts(message.hosts) : [];
  if (!Array.isArray(message.hosts) || quickHosts.length !== message.hosts.length || !sameFollowChain(follow, { ...follow, hosts: quickHosts })) {
    throw new Error("Gli host Segui non corrispondono agli host Quick Workflow.");
  }
  const workflow = isRecord10(message.workflow) ? message.workflow : null;
  const metadata = workflow && isRecord10(workflow.metadata) ? workflow.metadata : null;
  if (!metadata || metadata.mode !== "validated" || metadata.mediaKind !== "tv" || metadata.id !== follow.tmdbId || !variants.length) {
    throw new Error("Segui stagione richiede una serie TMDB validata.");
  }
  return follow;
}
function requireRemoteFollow(value, sourceUrl2, variants, hosts) {
  if (value === void 0) return void 0;
  if (!isRecord10(value) || typeof value.registrationId !== "string" || !Array.isArray(variants) || !Array.isArray(hosts)) {
    throw new Error("Dati TCS Follow remoto non validi.");
  }
  const selectedHosts = normalizeFollowHosts(hosts);
  if (!selectedHosts.length || selectedHosts.length !== hosts.length) {
    throw new Error("Host TCS Follow remoto non validi.");
  }
  const submission = buildSubmissionBatch(variants, selectedHosts, true);
  const candidate2 = createTcsFollowOutbox({
    registrationId: value.registrationId,
    pairedLogFileName: "remote-follow.json",
    draft: {
      workflowId: "pending-workflow",
      sources: value.sources,
      selection: value.selection,
      submittedLinks: submission.packages.flatMap((entry) => entry.links),
      show: value.show,
      tcs: {}
    }
  });
  if (candidate2.draft.show.season <= 0) throw new Error("TCS Follow remoto esclude gli speciali.");
  const selectionHosts = normalizeFollowHosts(candidate2.draft.selection.hosts);
  if (selectionHosts.length !== selectedHosts.length || selectionHosts.some((host, index) => host !== selectedHosts[index])) {
    throw new Error("Gli host TCS Follow non corrispondono al Quick Workflow.");
  }
  const packages = new Map(variants.map((variant) => [variant.key, variant.packageName.trim()]));
  if (candidate2.draft.selection.versions.length !== packages.size || candidate2.draft.selection.versions.some((version) => packages.get(version.key) !== version.packageName)) {
    throw new Error("Le versioni TCS Follow non corrispondono al Quick Workflow.");
  }
  const qualities = new Set(candidate2.draft.selection.versions.map((version) => version.quality));
  const sourceVersions = new Set(candidate2.draft.sources.flatMap((source) => source.versions.map((version) => `${source.sourceId}:${version.sourceVariantKey}`)));
  if (qualities.size !== candidate2.draft.selection.versions.length || candidate2.draft.selection.versions.some((version) => !sourceVersions.has(`${version.sourceId}:${version.sourceVariantKey}`)) || variants.some((variant) => variant.season !== candidate2.draft.show.season)) {
    throw new Error("Provenienza o qualit\xE0 TCS Follow non coerente.");
  }
  return {
    registrationId: candidate2.registrationId,
    draft: {
      sources: candidate2.draft.sources,
      selection: candidate2.draft.selection,
      submittedLinks: candidate2.draft.submittedLinks,
      show: candidate2.draft.show
    },
    context: {
      mediaKind: "tv",
      tmdbId: candidate2.draft.show.tmdbId,
      season: candidate2.draft.show.season,
      hosts: selectedHosts,
      title: candidate2.draft.show.title,
      sourceUrl: sourceUrl2
    }
  };
}
async function handle(message, sender) {
  if (message.target !== "background") throw new Error("Destinazione messaggio non valida.");
  if (message.action?.startsWith("comparison.")) return handleComparison(message, sender);
  if (message.action === "search.progress") return receiveSearchProgress(message.requestId, sender.tab?.id);
  if (message.action === "search.start") return startGlobalSearch(message.query);
  if (message.action === "search.get") return getGlobalSearch(String(message.id ?? ""));
  if (message.action === "search.cancel") return cancelGlobalSearch(String(message.id ?? ""));
  if (message.action === "search.unlock") return unlockSearchArticle(String(message.id ?? ""), String(message.offerId ?? ""));
  if (message.action === "search.import") return importSearchSelection(String(message.id ?? ""), Array.isArray(message.offerIds) ? message.offerIds : []);
  if (message.action?.startsWith("filecrypt.")) {
    const action = message.action.slice("filecrypt.".length);
    if (action !== "prepare" && action !== "check" && action !== "focus" && action !== "cancel") {
      throw new Error("Azione Filecrypt non valida.");
    }
    filecrypt ??= new FilecryptSessions(browserFilecryptPorts());
    return filecrypt.run(sender.tab?.id, message.url, action);
  }
  if (message.action?.startsWith("keeplinks.")) {
    const action = message.action.slice("keeplinks.".length);
    if (action !== "prepare" && action !== "refresh" && action !== "submit" && action !== "cancel") {
      throw new Error("Azione Keeplinks non valida.");
    }
    keeplinks ??= new KeeplinksSessions(browserKeeplinksPorts());
    return keeplinks.run(
      sender.tab?.id,
      message.url,
      action,
      typeof message.code === "string" ? message.code : void 0
    );
  }
  if (message.action === "page.forward") {
    const request2 = message.request && typeof message.request === "object" ? message.request : { action: "" };
    const collectionId = request2.data?.collectionId;
    if (typeof collectionId === "string") return handleCollectionPage(collectionId, request2.action, Array.isArray(request2.data?.variantKeys) ? request2.data.variantKeys : []);
    return forwardPageMessage(
      sender.tab?.id,
      request2,
      (tabId, pageMessage) => chrome.tabs.sendMessage(tabId, pageMessage)
    );
  }
  if (message.action === "taskflow.quickWorkflowLog.get" || message.action === "taskflow.quickWorkflowLog.clear") {
    return handleQuickWorkflowLogAction(message.action, quickWorkflowLog);
  }
  if (message.action === "taskflow.logDirectory.status") return logDirectory.status();
  if (message.action === "taskflow.follow.sources") {
    if (typeof message.collectionId !== "string" || !Array.isArray(message.variants) || !isRecord10(message.resolvedPaths)) throw new Error("Provenienza globale Follow non valida.");
    const resolved = /* @__PURE__ */ new Map();
    for (const [key, value] of Object.entries(message.resolvedPaths)) {
      if (isRecord10(value) && ["direct", "keeplinks", "filecrypt"].includes(String(value.type)) && typeof value.entryUrl === "string" && typeof value.lastUnlockedUrl === "string") {
        resolved.set(key, value);
      }
    }
    return collectionFollowSelections(await getCollection(message.collectionId), message.variants, resolved);
  }
  if (message.action === "taskflow.follow.pending") {
    const checkpoints = await followCheckpoint.listPending();
    let outboxes = [];
    try {
      outboxes = await followOutbox.listPending();
    } catch (reason) {
      if (checkpoints.length === 0) throw reason;
    }
    const outboxRegistrations = new Set(outboxes.map((entry) => entry.document.registrationId));
    const unmatchedCheckpoints = checkpoints.filter((entry) => entry.registrationId === null || !outboxRegistrations.has(entry.registrationId));
    return [...outboxes, ...unmatchedCheckpoints];
  }
  if (message.action === "taskflow.follow.retryPreparation") {
    if (typeof message.registrationId !== "string" || typeof message.fileName !== "string") {
      throw new Error("Seleziona un checkpoint TCS Follow valido.");
    }
    const settings2 = await loadSettings();
    const checkpoint = await followCheckpoint.read(message.registrationId, message.fileName);
    const orchestrator = new TcsFollowOrchestrator(
      followOutbox,
      new TaskFlowClient(settings2.taskflowBaseUrl, settings2.taskflowToken),
      new TcsFollowClient(settings2.tcsFollowBaseUrl, settings2.tcsFollowToken)
    );
    const document2 = await orchestrator.retryPreparation(checkpointOutbox(checkpoint));
    await followCheckpoint.remove(checkpoint.registrationId);
    return document2;
  }
  if (message.action === "taskflow.follow.retryStart" || message.action === "taskflow.follow.retryRegistration" || message.action === "taskflow.follow.register") {
    if (typeof message.fileName !== "string" || !message.fileName.endsWith(".tcs.json")) {
      throw new Error("Seleziona un\u2019outbox TCS Follow valida.");
    }
    const settings2 = await loadSettings();
    const orchestrator = new TcsFollowOrchestrator(
      followOutbox,
      new TaskFlowClient(settings2.taskflowBaseUrl, settings2.taskflowToken),
      new TcsFollowClient(settings2.tcsFollowBaseUrl, settings2.tcsFollowToken)
    );
    if (message.action === "taskflow.follow.retryStart") {
      return orchestrator.retryStart(message.fileName);
    }
    if (message.action === "taskflow.follow.retryRegistration") {
      return orchestrator.retryRegistration(message.fileName);
    }
    return orchestrator.registerStarted(
      message.fileName,
      typeof message.startedAt === "string" ? message.startedAt : void 0
    );
  }
  if (message.action === "taskflow.followSeason.prepare") {
    const follow = requireFollowContext(message.follow);
    const variants = requireFollowVariants(message.variants, follow.season);
    const history = await followLogHistory.read(follow);
    const processed = readProcessedFollowLinks(history.documents);
    return {
      ...prepareFollowVariants(variants, follow.hosts, processed),
      matchedFiles: history.matchedFiles,
      historicalHosts: history.historicalHosts
    };
  }
  if (message.action === "settings.get") return settingsSummary();
  if (message.action === "settings.save") {
    return updateSettings(message.settings && typeof message.settings === "object" ? message.settings : {});
  }
  if (message.action === "settings.taskflowToken") {
    const settings2 = await loadSettings();
    if (!settings2.taskflowToken) throw new Error("Token TaskFlow non configurato.");
    return { token: settings2.taskflowToken, baseUrl: settings2.taskflowBaseUrl };
  }
  if (message.action === "emby.check") {
    const emby = await loadEmbySettings();
    if (!emby.baseUrl || !emby.token) throw new Error("Emby non configurato in config.local.json.");
    return new EmbyClient(emby.baseUrl, emby.token).lookup(message.input);
  }
  if (message.action === "emby.season") {
    const seriesId = typeof message.seriesId === "string" ? message.seriesId.trim() : "";
    const seasonId = typeof message.seasonId === "string" ? message.seasonId.trim() : "";
    if (!seriesId || !seasonId) throw new Error("Identificatore Emby non valido.");
    const emby = await loadEmbySettings();
    if (!emby.baseUrl || !emby.token) throw new Error("Emby non configurato in config.local.json.");
    return new EmbyClient(emby.baseUrl, emby.token).lookupSeasonEpisodeOne(seriesId, seasonId);
  }
  if (message.action === "justwatch.lookup") {
    return new JustWatchClient().lookup(message.input);
  }
  if (message.action === "omdb.awards") {
    const settings2 = await loadSettings();
    return new OmdbClient(settings2.omdbApiKey).lookupAwards(typeof message.imdbId === "string" ? message.imdbId : "");
  }
  if (message.action === "taskflow.quickWorkflow") {
    const sourceUrl2 = requireArticleSourceUrl(message.sourceUrl);
    const remoteFollow = requireRemoteFollow(
      message.remoteFollow,
      sourceUrl2,
      message.variants,
      message.hosts
    );
    if (remoteFollow) {
      const workflow = isRecord10(message.workflow) ? message.workflow : null;
      const metadata = workflow && isRecord10(workflow.metadata) ? workflow.metadata : null;
      if (message.autodownload !== true || !metadata || metadata.mode !== "validated" || metadata.mediaKind !== "tv" || metadata.id !== remoteFollow.draft.show.tmdbId) {
        throw new Error("TCS Follow remoto richiede Autodownload e la serie TMDB validata.");
      }
    }
    const follow = remoteFollow?.context ?? requireQuickWorkflowFollow(message);
    let sources;
    if (typeof message.collectionId === "string") {
      if (follow && !remoteFollow) throw new Error("Segui stagione non \xE8 disponibile per raccolte multisorgente.");
      sources = await validateCollectionSubmission(message.collectionId, message.variants, message.hosts);
    }
    let followHistoryError;
    if (follow && !remoteFollow) {
      try {
        await followLogHistory.read(follow);
      } catch (reason) {
        followHistoryError = reason;
      }
    }
    let logRunId = null;
    const workflowName = message.workflow !== null && typeof message.workflow === "object" && typeof message.workflow.workflowName === "string" ? message.workflow.workflowName : "Quick Workflow";
    try {
      const followRun = follow ? createFollowRunLog(follow, {
        variants: message.variants,
        workflow: message.workflow,
        ...isRecord10(message.followSelection) && Array.isArray(message.followSelection.variants) ? { selection: message.followSelection } : {}
      }) : void 0;
      logRunId = await quickWorkflowLog.start(
        workflowName,
        sourceUrl2,
        follow,
        followRun,
        sources,
        remoteFollow?.registrationId
      );
      if (remoteFollow) await quickWorkflowLog.persistHistory(logRunId);
    } catch (reason) {
      if (remoteFollow) throw reason;
    }
    const appendLog = async (event) => {
      if (!logRunId) return;
      try {
        await quickWorkflowLog.append(event, logRunId);
      } catch {
      }
    };
    let pipelineStarted = false;
    try {
      if (followHistoryError) throw followHistoryError;
      if (!Array.isArray(message.variants) || !Array.isArray(message.hosts) || typeof message.autodownload !== "boolean" || message.autodownload && (!message.workflow || typeof message.workflow !== "object")) {
        throw new Error("Dati Quick Workflow non validi.");
      }
      if (message.autodownload) {
        requireQuickWorkflowPreset(
          message.workflow.preset
        );
      }
      const settings2 = await loadSettings();
      const taskflow2 = new TaskFlowClient(settings2.taskflowBaseUrl, settings2.taskflowToken);
      const orchestrator = remoteFollow ? new TcsFollowOrchestrator(
        followOutbox,
        taskflow2,
        new TcsFollowClient(settings2.tcsFollowBaseUrl, settings2.tcsFollowToken)
      ) : null;
      const integrationId = await taskflow2.discoverJDownloaderIntegration();
      pipelineStarted = true;
      let outboxFileName = null;
      let outboxPrepared = false;
      let checkpointMarker = null;
      const result2 = await runQuickWorkflow({
        api: taskflow2,
        integrationId,
        variants: message.variants,
        hosts: message.hosts,
        autodownload: message.autodownload,
        onLogEvent: (event) => appendLog(follow ? { ...event, metadata: {
          ...event.metadata,
          taskflowBaseUrl: settings2.taskflowBaseUrl,
          integrationId
        } } : event),
        ...message.autodownload ? {
          workflow: message.workflow
        } : {},
        ...remoteFollow && orchestrator && logRunId ? {
          beforeStart: async ({ workflowId }) => {
            const log = await quickWorkflowLog.persistHistory(logRunId);
            const document3 = createTcsFollowOutbox({
              registrationId: remoteFollow.registrationId,
              pairedLogFileName: log.fileName,
              draft: {
                workflowId,
                ...remoteFollow.draft,
                tcs: settings2.tcsFollowCollaborator ? { collaborator: settings2.tcsFollowCollaborator } : {}
              }
            });
            outboxFileName = createTcsFollowOutboxFilename(log.fileName);
            const checkpoint = createRemoteFollowCheckpoint(document3);
            await followCheckpoint.save(checkpoint);
            checkpointMarker = {
              state: "preparation_pending",
              registrationId: checkpoint.registrationId,
              fileName: outboxFileName,
              workflowId
            };
            try {
              await orchestrator.prepareForStart(document3);
              outboxPrepared = true;
              try {
                await followCheckpoint.remove(checkpoint.registrationId);
              } catch {
              }
            } catch {
              throw new Error("Preparazione TCS Follow incompleta. Usa Riprova preparazione Follow.");
            }
          }
        } : {}
      });
      if (!remoteFollow || !orchestrator) return result2;
      if (!outboxFileName || !outboxPrepared) {
        return checkpointMarker ? { ...result2, followCheckpoint: checkpointMarker } : result2;
      }
      if (result2.startError) {
        const document3 = await orchestrator.recordStartFailure(outboxFileName, result2.startError);
        try {
          await followCheckpoint.remove(document3.registrationId);
        } catch {
        }
        return { ...result2, followOutbox: { fileName: outboxFileName, document: document3 } };
      }
      await quickWorkflowLog.persistHistory(logRunId);
      const startedAt = typeof result2.startedWorkflow?.started_at === "string" ? result2.startedWorkflow.started_at : (/* @__PURE__ */ new Date()).toISOString();
      const document2 = await orchestrator.registerStarted(outboxFileName, startedAt);
      try {
        await followCheckpoint.remove(document2.registrationId);
      } catch {
      }
      return { ...result2, followOutbox: { fileName: outboxFileName, document: document2 } };
    } catch (reason) {
      if (!pipelineStarted) {
        await appendLog({
          phase: "submission",
          kind: "error",
          payload: serializeError(reason)
        });
      }
      throw !pipelineStarted ? new SubmissionRetryTracker().error(reason) : reason;
    } finally {
      await quickWorkflowLog.flushHistory();
    }
  }
  const settings = await loadSettings();
  if (message.action === "taskflow.follow.capabilities") {
    return new TcsFollowClient(settings.tcsFollowBaseUrl, settings.tcsFollowToken).capabilities();
  }
  if (message.action === "tmdb.search") {
    const client3 = new TmdbClient(settings.tmdbCredential);
    const input = message.input;
    const result2 = await searchTmdb(input, (path, params) => client3.request(path, params));
    const candidates2 = await Promise.all(result2.candidates.map(async (item2) => {
      const genres = await tmdbGenres.load(item2.mediaKind, (path, params) => client3.request(path, params));
      return withTmdbGenres({ method: result2.method, candidates: [item2] }, genres).candidates[0];
    }));
    return { ...result2, candidates: candidates2 };
  }
  if (message.action === "mdblist.lookup") {
    return new MdbListClient(settings.mdblistApiKey).lookup(message.input);
  }
  const taskflow = new TaskFlowClient(settings.taskflowBaseUrl, settings.taskflowToken);
  if (message.action === "taskflow.catalog") {
    return { presets: await taskflow.getPresets() };
  }
  if (message.action === "taskflow.loadPackages") {
    if (typeof message.collectionId === "string") await validateCollectionSubmission(message.collectionId, message.variants, message.hosts);
    if (!Array.isArray(message.variants) || !Array.isArray(message.hosts)) {
      throw new Error("Dati package TaskFlow non validi.");
    }
    const integrationId = await taskflow.discoverJDownloaderIntegration();
    return loadTaskFlowPackages({
      api: taskflow,
      integrationId,
      variants: message.variants,
      hosts: message.hosts
    });
  }
  throw new Error("Azione background non supportata.");
}

// src/workflow-runner/jobs.ts
var JOB_PREFIX = "jspider.workflowJob.";
async function executeJob(id, storage, execute, serializeError2) {
  const key = JOB_PREFIX + id;
  const stored = (await storage.get(key))[key];
  if (!stored || stored.id !== id) throw new Error("Esecuzione JSpider non trovata.");
  if (stored.state !== "pending") return stored;
  const running = { ...stored, state: "running" };
  await storage.set({ [key]: running });
  let completed;
  try {
    const result2 = await execute(stored.request);
    const serializable2 = JSON.parse(JSON.stringify(result2, (_key, value) => value instanceof Error ? serializeError2(value) : value));
    completed = { ...running, request: {}, state: "succeeded", result: serializable2 };
  } catch (reason) {
    completed = { ...running, state: "failed", error: serializeError2(reason) };
  }
  await storage.set({ [key]: completed });
  return completed;
}

// src/workflow-runner/index.ts
var state = document.getElementById("runner-state");
void navigator.locks.request(`jspider-workflow-${location.hash.slice(1)}`, async () => {
  const job = await executeJob(
    location.hash.slice(1),
    chrome.storage.local,
    (request2) => {
      if (request2.action !== "taskflow.quickWorkflow" && request2.action !== "taskflow.loadPackages") {
        throw new Error("Operazione di esecuzione non valida.");
      }
      return handle(request2, {});
    },
    serializeError
  );
  if (job.state === "running") {
    state.textContent = "Questa esecuzione era gi\xE0 iniziata. Non viene reinviata. Verifica package e workflow nella WebUI TaskFlow prima di riprovare.";
    await chrome.storage.local.set({ [JOB_PREFIX + job.id]: {
      ...job,
      state: "failed",
      error: { message: state.textContent }
    } });
  } else if (job.state === "failed") {
    state.textContent = `Errore: ${String(job.error?.message ?? "operazione non riuscita")}. Verifica nella WebUI prima di ripetere l\u2019invio.`;
  } else {
    const result2 = job.result;
    state.textContent = result2.startError ? `Workflow ${result2.createdWorkflow?.id} creato; Start non riuscito: ${result2.startError.message}. Riprova soltanto Start dalla WebUI.` : `Operazione completata${result2.createdWorkflow ? ` \xB7 Workflow ${result2.createdWorkflow.id}` : ""}. Chiusura della scheda\u2026`;
    if (!result2.startError) {
      const tab = await chrome.tabs.getCurrent();
      if (tab?.id !== void 0) await chrome.tabs.remove(tab.id);
    }
  }
}).catch((reason) => {
  state.textContent = reason instanceof Error ? reason.message : "Esecuzione non disponibile.";
});
