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

// src/ui/media-id-field.ts
function candidateImdbId(candidate) {
  try {
    const identifier2 = parseMediaIdentifier(candidate.imdbUrl, candidate.mediaKind);
    return identifier2.source === "imdb" ? identifier2.id : "";
  } catch {
    return "";
  }
}
function createMediaIdField(fields) {
  function sync() {
    const explicit = Boolean(fields.identifier.value.trim());
    fields.form.noValidate = true;
    fields.title.required = !explicit;
    fields.kind.required = !explicit;
  }
  fields.identifier.addEventListener("input", sync);
  sync();
  return {
    sync,
    read(mode, pageImdbId = "") {
      const identifier2 = fields.identifier.value.trim();
      if (identifier2) parseMediaIdentifier(identifier2, fields.kind.value);
      return {
        title: identifier2 ? "" : fields.title.value,
        year: identifier2 ? "" : fields.year.value,
        mediaKind: fields.kind.value,
        imdbId: pageImdbId,
        mode,
        ...identifier2 ? { identifier: identifier2 } : {}
      };
    },
    apply(candidate) {
      fields.title.value = candidate.title;
      fields.year.value = candidate.year;
      fields.kind.value = candidate.mediaKind;
      sync();
    }
  };
}

// src/search/diagnostics.ts
function diagnosticSnapshot(root, url, state2) {
  const copy = root.documentElement.cloneNode(true);
  copy.querySelectorAll('script,input[type="password"]').forEach((node) => node.remove());
  const actualInputs = [...root.querySelectorAll('input:not([type="password"])')];
  const clonedInputs = [...copy.querySelectorAll("input")];
  actualInputs.forEach((input, index) => {
    const clone = clonedInputs[index];
    if (!clone) return;
    clone.setAttribute("value", input.value);
    clone.toggleAttribute("checked", input.checked);
  });
  root.querySelectorAll("select").forEach((select, index) => {
    const clone = copy.querySelectorAll("select")[index];
    if (clone) [...clone.options].forEach((option) => option.toggleAttribute("selected", option.value === select.value));
  });
  return {
    url,
    title: root.title,
    source: "extension-dom",
    html: "<!doctype html>\n" + copy.outerHTML,
    search: state2 ? { id: state2.id, query: state2.query, done: state2.done, sites: state2.sites.map((site) => ({
      siteId: site.siteId,
      siteName: site.siteName,
      status: site.status,
      message: site.message ?? "",
      offers: site.offers.length
    })) } : null
  };
}
function installSearchDiagnostics(getState, api = chrome, root = document) {
  if (!api.runtime.onMessageExternal) return;
  api.runtime.onMessageExternal.addListener((message, sender, reply) => {
    if (message?.action !== "jspider.search.read") return void 0;
    void (async () => {
      const url = new URL(root.location.href);
      if (url.protocol !== "chrome-extension:" || url.hostname !== api.runtime.id || url.pathname !== "/search.html") throw new Error("diagnostic_page_not_allowed");
      if (!sender.id || !/^[a-p]{32}$/.test(sender.id)) throw new Error("bridge_not_authorized");
      const response = await fetch(api.runtime.getURL("config.local.json"), { cache: "no-store" });
      if (!response.ok) throw new Error("bridge_not_authorized");
      const config = await response.json();
      if (config.diagnosticBridgeExtensionId !== sender.id) throw new Error("bridge_not_authorized");
      const tab = await api.tabs.getCurrent();
      if (!tab?.id || tab.id !== message.tabId) return;
      reply({ ok: true, data: diagnosticSnapshot(root, url.href, getState()) });
    })().catch(() => reply({ ok: false, error: { message: "global_search_read_not_authorized_or_available" } }));
    return true;
  });
}

// src/sidebar/technical-summary.ts
function formatMetric(value, divisor, suffix) {
  return value === null ? "\u2014" : `${(value / divisor).toLocaleString("it-IT", { maximumFractionDigits: 2 })} ${suffix}`;
}
function formatBytes(value) {
  if (value === null || !Number.isFinite(value) || value <= 0) return "\u2014";
  const gibibyte = 1024 ** 3;
  const mebibyte = 1024 ** 2;
  const [divisor, unit] = value >= gibibyte ? [gibibyte, "GiB"] : [mebibyte, "MiB"];
  return `${(value / divisor).toLocaleString("it-IT", { maximumFractionDigits: 2 })} ${unit}`;
}
function formatDuration(value) {
  if (value === null || !Number.isFinite(value) || value <= 0) return "\u2014";
  const minutes = Math.floor(value / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours > 0 ? `${hours} h ${remainingMinutes} min` : `${minutes} min`;
}
function formatTechnicalSummary(technical) {
  const metadata = [
    technical.resolution ? `${technical.resolution}p` : "Risoluzione \u2014",
    technical.codec || "Codec \u2014",
    technical.hdr || "",
    `Durata ${formatDuration(technical.duration)}`
  ].filter(Boolean).join(" \xB7 ");
  const fileDetails = [
    `Totale File: ${formatMetric(technical.overallBitrate, 1e6, "Mb/s")}`,
    `File ${formatBytes(technical.totalBytes)}`
  ].filter(Boolean).join(" \xB7 ");
  const videoDetails = [
    `Traccia Video: ${formatMetric(technical.videoBitrate, 1e6, "Mb/s")}`,
    `Traccia video ${formatBytes(technical.videoBytes)}`
  ].filter(Boolean).join(" \xB7 ");
  return `${metadata} \xB7
${fileDetails}
${videoDetails}`;
}
function renderTechnicalSummary(document2, technical) {
  const paragraph = document2.createElement("p");
  paragraph.className = "version-technical muted small";
  const lines = formatTechnicalSummary(technical).split("\n");
  lines.forEach((line, index) => {
    if (index > 0) paragraph.append(document2.createTextNode("\n"));
    const strong = document2.createElement("strong");
    strong.className = "version-technical-line";
    strong.textContent = line;
    paragraph.append(strong);
  });
  return paragraph;
}
function declaredResolution(label) {
  const named = label.match(/\b(2160|1440|1080|720|576|540|480|360)p\b/i)?.[1];
  if (named) return { value: Number(named), text: `${named}p` };
  return /\b4K\b/i.test(label) ? { value: 2160, text: "4K" } : null;
}
function renderResolutionAmbiguity(document2, label, technical) {
  const declared = declaredResolution(label);
  if (!declared || technical.resolution === null || declared.value === technical.resolution) return null;
  const warning = document2.createElement("p");
  warning.className = "version-ambiguity small";
  warning.textContent = `${technical.resolution}p da MediaInfo \xB7 articolo etichettato ${declared.text}.`;
  return warning;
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
function selectArchiveLinks(values, hosts) {
  const selected = new Set(hosts.filter((host) => ARCHIVE_HOSTS.includes(host)));
  return [...new Set(values.map(normalizeArchiveUrl).filter((value) => value !== null))].filter((value) => selected.has(new URL(value).hostname));
}

// src/domain/recommendations.ts
var priority = { untouched: 3, source: 2, encode: 1, unknown: 0 };
function emptyRecommendation() {
  return { keys: [], reasons: {}, notes: [], comparisons: [] };
}
function recommendVersions(variants, profile2 = "4k1080", limitMbps = 0) {
  const result = emptyRecommendation();
  if (profile2 === "manual") return result;
  if (variants.some((variant) => Number.isInteger(variant.season))) {
    const seasons = [...new Set(variants.map((variant) => variant.season ?? null))];
    for (const season2 of seasons) {
      const group = variants.filter((variant) => (variant.season ?? null) === season2).map((variant) => {
        const { season: _season, ...withoutSeason } = variant;
        return withoutSeason;
      });
      const proposal = recommendVersions(group, profile2, limitMbps);
      result.keys.push(...proposal.keys);
      Object.assign(result.reasons, proposal.reasons);
      result.comparisons.push(...proposal.comparisons.map((comparison) => ({ ...comparison, season: season2 })));
      result.notes.push(...proposal.notes.map((note) => `${season2 === null ? "" : `Stagione ${season2} \xB7 `}${note}`));
    }
    return result;
  }
  const unlimited = limitMbps === null || String(limitMbps).trim() === "" || Number(limitMbps) === 0;
  const tier = (variant) => priority[variant.technical.category];
  const videoRate = (variant) => variant.technical.videoBitrate ?? (variant.technical.videoBytes !== null && variant.technical.duration !== null ? variant.technical.videoBytes * 8 / variant.technical.duration : 0);
  const codecFamily = (codec) => {
    if (/^(?:HEVC|H\.?265)$/i.test(codec.trim())) return "hevc";
    if (/^(?:AVC|H\.?264)$/i.test(codec.trim())) return "avc";
    return "other";
  };
  const equivalentVideoRate = (variant) => videoRate(variant) * (codecFamily(variant.technical.codec) === "hevc" ? 2 : 1);
  const totalRate = (variant) => variant.technical.overallBitrate ?? (variant.technical.totalBytes !== null && variant.technical.duration !== null ? variant.technical.totalBytes * 8 / variant.technical.duration : 0);
  const withinLimit = (variant) => unlimited || totalRate(variant) > 0 && totalRate(variant) <= Number(limitMbps) * 1e6;
  const rateText = (rate) => `${(rate / 1e6).toLocaleString("it-IT", { maximumFractionDigits: 2 })} Mb/s`;
  const comparisonText = (variant) => {
    const rate = videoRate(variant);
    const family = codecFamily(variant.technical.codec);
    if (family === "hevc") return `HEVC ${rateText(rate)} \xB7 equiv. AVC ${rateText(equivalentVideoRate(variant))}`;
    if (family === "avc") return `AVC ${rateText(rate)}`;
    return `${variant.technical.codec || "Codec \u2014"} ${rateText(rate)}`;
  };
  const choose = (list, group, resolution, selected) => {
    if (!list.length) {
      if (selected) result.notes.push(`${group}: nessuna versione disponibile.`);
      return;
    }
    const eligible = list.filter(withinLimit);
    for (const variant of list) {
      if (!withinLimit(variant)) {
        result.reasons[variant.key] = totalRate(variant) > 0 ? "Esclusa: bitrate totale oltre il limite." : "Esclusa: bitrate totale non disponibile.";
      }
    }
    if (!eligible.length) {
      result.notes.push(`${group}: nessuna candidata con bitrate totale verificabile entro soglia.`);
      return;
    }
    const highestTier = Math.max(...eligible.map(tier));
    const pool = eligible.filter((variant) => tier(variant) === highestTier);
    const ranked = pool.slice().sort((left, right) => equivalentVideoRate(right) - equivalentVideoRate(left) || (right.technical.bitDepth ?? 0) - (left.technical.bitDepth ?? 0) || videoRate(left) - videoRate(right) || left.key.localeCompare(right.key));
    const best = ranked[0];
    if (!best) return;
    const technical = pool.map((variant) => variant.technical);
    const issues = [];
    if (technical.some((item) => !item.codec || !item.bitDepth || !item.videoBitrate || !item.duration)) {
      issues.push("dati incompleti");
    }
    if (technical.some((item) => item.bitrateEstimated)) issues.push("bitrate stimato");
    if (highestTier === 0) issues.push("sorgente non riconosciuta");
    const differs = (field) => new Set(
      technical.map((item) => item[field] ?? "")
    ).size > 1;
    if (differs("codec") && technical.some((item) => codecFamily(item.codec) === "other")) {
      issues.push("codec non confrontabili");
    }
    if (differs("bitDepth")) issues.push("bit depth diversa");
    if (differs("hdr")) issues.push("HDR/SDR");
    if (differs("sourceFamily") || differs("provider")) issues.push("sorgenti diverse");
    const spread = (field) => {
      const values = technical.map((item) => item[field]).filter((value) => value !== null && value > 0);
      return values.length > 1 && Math.max(...values) / Math.min(...values) > 1.02;
    };
    if (spread("duration")) issues.push("durata diversa");
    if (spread("width") || spread("height") || spread("fps")) issues.push("dimensioni/FPS diversi");
    const uncertain = issues.length > 0;
    const singleText = {
      untouched: "priorit\xE0 REMUX",
      source: "unica versione WEB-DL",
      encode: "unica versione codificata",
      unknown: "unica candidata"
    }[best.technical.category];
    const prefix = selected ? "Proposta" : `Candidata ${group}`;
    const decision = pool.length > 1 ? videoRate(best) > 0 ? comparisonText(best) : "bitrate video non disponibile" : singleText;
    let reason = `${prefix}: ${decision}.`;
    if (uncertain) reason += ` Indicativa: ${issues.join(" \xB7 ")}.`;
    result.reasons[best.key] = reason;
    for (const variant of eligible) {
      if (variant === best) continue;
      result.reasons[variant.key] = tier(variant) < highestTier ? highestTier >= priority.source ? "Alternativa: priorit\xE0 inferiore alla sorgente/REMUX." : "Alternativa: priorit\xE0 inferiore." : videoRate(variant) > 0 ? `Alternativa: ${comparisonText(variant)}.` : "Alternativa: bitrate video non disponibile.";
    }
    result.comparisons.push({ resolution, key: best.key, uncertain, selected, group });
    if (selected) result.keys.push(best.key);
  };
  const profileResolutions = profile2 === "4k1080" ? [2160, 1080] : [1080];
  const resolutions = [.../* @__PURE__ */ new Set([
    ...variants.map((variant) => variant.technical.resolution).filter((value) => value !== null && value > 0),
    ...profileResolutions
  ])].sort((left, right) => right - left);
  for (const resolution of resolutions) {
    const list = variants.filter((variant) => variant.technical.resolution === resolution);
    const group = resolution === 2160 ? "4K" : `${resolution}p`;
    if (profile2 === "1080dual" && resolution === 1080) {
      choose(list.filter((variant) => ["source", "untouched"].includes(variant.technical.category)), "1080 sorgente/untouched", resolution, true);
      choose(list.filter((variant) => variant.technical.category === "encode"), "1080 codifica", resolution, true);
    } else {
      choose(list, group, resolution, profile2 === "4k1080" && [2160, 1080].includes(resolution));
    }
  }
  return result;
}

// src/search/selection.ts
function isOfferSelectable(offer) {
  return offer.host !== "absent" && !offer.metadataLocked;
}
function archiveSignature(offer) {
  const links = selectArchiveLinks(offer.variant.links, ["terabytez.org"]).sort();
  return links.length ? JSON.stringify(links) : null;
}
function rankGlobalOffers(offers, query) {
  const eligible = offers.filter((offer) => isOfferSelectable(offer) && !offer.identityUncertain);
  const bySite = {};
  const years = [...new Set(eligible.map((offer) => offer.snapshot.year).filter(Boolean))].sort();
  const imdbIds = new Set(eligible.map((offer) => offer.snapshot.imdbId).filter(Boolean));
  if (!query.year && !query.imdbId && (years.length > 1 || imdbIds.size > 1)) {
    const empty = () => recommendVersions([], "manual");
    for (const siteId of new Set(offers.map((offer) => offer.siteId))) bySite[siteId] = empty();
    return { global: { ...empty(), notes: ["Sono presenti titoli omonimi" + (years.length > 1 ? " (" + years.join(", ") + ")" : "") + ": indica l\u2019anno o l\u2019ID IMDb per le proposte automatiche."] }, bySite, duplicateOf: {} };
  }
  const variants = (items) => items.map((offer) => ({ ...offer.variant, key: offer.id }));
  for (const siteId of new Set(offers.map((offer) => offer.siteId))) {
    bySite[siteId] = recommendVersions(variants(eligible.filter((offer) => offer.siteId === siteId)), query.profile, query.limitMbps);
  }
  const archives = /* @__PURE__ */ new Map();
  const duplicateOf = {};
  for (const offer of [...eligible].sort((left, right) => left.id.localeCompare(right.id))) {
    const signature = archiveSignature(offer);
    if (signature === null) continue;
    const previous = archives.get(signature);
    if (previous !== void 0) duplicateOf[offer.id] = previous;
    else archives.set(signature, offer.id);
  }
  const unique = eligible.filter((offer) => duplicateOf[offer.id] === void 0);
  return { global: recommendVersions(variants(unique), query.profile, query.limitMbps), bySite, duplicateOf };
}
function reconcileGlobalSelection(previous, offers, ranking) {
  const selectable = new Set(offers.filter(isOfferSelectable).map((offer) => offer.id));
  return {
    selectedIds: [...new Set(previous?.manuallyAdjusted ? previous.selectedIds : ranking.global.keys)].filter((id) => selectable.has(id)),
    manuallyAdjusted: previous?.manuallyAdjusted ?? false
  };
}
function setOfferSelected(previous, offers, id, selected) {
  const available = new Set(offers.filter(isOfferSelectable).map((offer) => offer.id));
  const next = new Set(previous.selectedIds.filter((key) => available.has(key)));
  if (selected && available.has(id)) next.add(id);
  else next.delete(id);
  return { selectedIds: [...next], manuallyAdjusted: true };
}

// src/collectors/filecrypt/config.json
var config_default = {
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

// src/collectors/keeplinks/config.json
var config_default2 = {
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
    if (!config_default2.origins.includes(url.origin) || url.username || url.password || url.port || url.search || url.hash || !new RegExp(config_default2.containerPath, "i").test(url.pathname)) return null;
    return config_default2.origins[0] + url.pathname;
  } catch {
    return null;
  }
}

// src/collectors/filecrypt/protocol.ts
function normalizeFilecryptUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (!config_default.origins.includes(url.origin) || url.username || url.password || url.port || !new RegExp(config_default.containerPath, "i").test(url.pathname)) return null;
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

// src/search/presentation.config.json
var presentation_config_default = {
  views: [
    "site",
    "quality"
  ],
  columns: [
    1,
    2,
    3,
    4
  ],
  defaultView: "site",
  defaultColumns: 1,
  storageKey: "jspider.globalSearch.presentation"
};

// src/search/presentation.ts
function normalizePresentation(value) {
  const stored = value && typeof value === "object" ? value : {};
  return {
    view: presentation_config_default.views.includes(String(stored.view)) ? stored.view : presentation_config_default.defaultView,
    columns: presentation_config_default.columns.includes(Number(stored.columns)) ? Number(stored.columns) : presentation_config_default.defaultColumns
  };
}
function offerTier(offer, ranking) {
  if (ranking.global.keys.includes(offer.id)) return "global";
  return ranking.bySite[offer.siteId]?.keys.includes(offer.id) ? "site" : "alternative";
}
function resultGroups(sites2, ranking, view) {
  if (view === "site") return sites2.map((site) => ({
    id: site.siteId,
    name: site.siteName,
    offers: site.offers,
    status: site.status,
    ...site.message ? { message: site.message } : {},
    ...site.truncated ? { truncated: true } : {}
  }));
  const offers = sites2.flatMap((site) => site.offers);
  const groups = [["global", "Migliori globali"], ["site", "Migliori dei singoli siti"], ["alternative", "Altre versioni"]].map(([id, name]) => ({ id, name, offers: offers.filter((offer) => !offer.metadataLocked && offerTier(offer, ranking) === id) })).filter((group) => group.offers.length > 0);
  const locked = offers.filter((offer) => offer.metadataLocked);
  if (locked.length) groups.push({ id: "locked", name: "Articoli da leggere", offers: locked });
  return groups;
}
function linkDeliveryLabels(variant) {
  const labels2 = /* @__PURE__ */ new Set();
  if (variant.links.some((link) => normalizeArchiveUrl(link))) labels2.add("Link diretti");
  for (const url of [...variant.collectors ?? [], ...variant.unsupportedCollectors ?? []]) {
    const interactive = resolveCollector(url);
    if (interactive) labels2.add(interactive.label);
    else if (normalizeLfiCryptUrl(url)) labels2.add("LFiCrypt");
    else {
      let service = "";
      try {
        const origin = new URL(url).origin;
        service = config_default.origins.includes(origin) ? "Filecrypt" : config_default2.origins.includes(origin) ? "Keeplinks" : "";
      } catch {
      }
      labels2.add(service ? service + " \xB7 formato non supportato" : "Altro contenitore");
    }
  }
  if (!labels2.size) labels2.add(variant.locked || !variant.linksLoaded ? "Tipo link da verificare \xB7 nascosti" : "Link non disponibili");
  return [...labels2];
}

// src/search/results.ts
var labels = {
  queued: "In coda",
  searching: "Ricerca in corso",
  analyzing: "Analisi versioni",
  complete: "Completato",
  empty: "Nessun risultato",
  error: "Ricerca non riuscita",
  "authentication-required": "Accesso richiesto"
};
function badge(document2, text, className = "") {
  const node = document2.createElement("span");
  node.className = "badge " + className;
  node.textContent = text;
  return node;
}
function articleLink(document2, offer) {
  const link = document2.createElement("a");
  try {
    const url = new URL(offer.articleUrl);
    if (!["https:", "http:"].includes(url.protocol)) throw new Error();
    link.href = url.href;
  } catch {
    link.removeAttribute("href");
  }
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = offer.siteName + " \xB7 Apri articolo \u2197";
  link.dataset.focusKey = "source:" + offer.id;
  return link;
}
function renderOffer(document2, offer, input) {
  const tier = offerTier(offer, input.ranking);
  const row = document2.createElement("li");
  row.className = "offer-row" + (tier === "global" ? " recommended-global" : tier === "site" ? " recommended-site" : "") + (offer.metadataLocked ? " metadata-locked" : !isOfferSelectable(offer) ? " unavailable" : "");
  row.dataset.offerId = offer.id;
  const checkbox = document2.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "offer-checkbox";
  checkbox.checked = input.selected.has(offer.id);
  checkbox.disabled = !isOfferSelectable(offer) || input.importing;
  checkbox.id = "offer-" + encodeURIComponent(offer.id);
  checkbox.dataset.focusKey = "check:" + offer.id;
  checkbox.addEventListener("change", () => input.onToggle(offer.id, checkbox.checked));
  const body = document2.createElement("div");
  body.className = "offer-body";
  const name = document2.createElement("label");
  name.className = "offer-name";
  name.htmlFor = checkbox.id;
  name.textContent = offer.variant.packageName || offer.snapshot.title || "Versione senza titolo";
  const meta = document2.createElement("div");
  meta.className = "offer-meta";
  const identity = document2.createElement("span");
  identity.className = "muted";
  identity.textContent = [offer.snapshot.title, offer.snapshot.year, offer.variant.season !== void 0 ? "Stagione " + offer.variant.season : ""].filter(Boolean).join(" \xB7 ");
  meta.append(articleLink(document2, offer), identity);
  const badges = document2.createElement("div");
  badges.className = "badges";
  if (tier === "global") badges.append(badge(document2, "Consigliata globale", "global"));
  if (input.ranking.bySite[offer.siteId]?.keys.includes(offer.id)) badges.append(badge(document2, "Consigliata del sito", "site"));
  for (const label of linkDeliveryLabels(offer.variant)) badges.append(badge(document2, label, "delivery"));
  badges.append(badge(document2, offer.host === "locked" ? "Terabytez da verificare \xB7 provvisoria" : offer.host === "available" ? "Terabytez disponibile" : "Terabytez assente", offer.host === "locked" ? "provisional" : ""));
  if (offer.identityUncertain) badges.append(badge(document2, "Identit\xE0 da verificare", "provisional"));
  if (input.ranking.duplicateOf[offer.id]) badges.append(badge(document2, "Stessi archivi di un\u2019altra fonte"));
  body.append(name, meta, badges);
  if (!offer.metadataLocked) body.append(renderTechnicalSummary(document2, offer.variant.technical));
  const ambiguity = renderResolutionAmbiguity(document2, offer.variant.packageName, offer.variant.technical);
  if (ambiguity && !offer.metadataLocked) body.append(ambiguity);
  const reason = input.ranking.global.reasons[offer.id] || input.ranking.bySite[offer.siteId]?.reasons[offer.id];
  if (!offer.metadataLocked && (reason || offer.host === "locked" || offer.identityUncertain || offer.variant.linkError)) {
    const note = document2.createElement("p");
    note.className = "offer-reason";
    note.textContent = [
      reason,
      offer.identityUncertain ? "Titolo, anno o stagione da verificare." : "",
      offer.host === "locked" ? "Disponibilit\xE0 e versioni effettive da verificare nella raccolta." : "",
      offer.variant.linkError
    ].filter(Boolean).join(" ");
    body.append(note);
  }
  if (offer.metadataLocked) {
    name.removeAttribute("for");
    const note = document2.createElement("p");
    note.className = "offer-reason";
    note.textContent = "Versioni e MediaInfo nascosti dal sito. Ringrazia questo articolo per leggerli e aggiornare le proposte.";
    body.append(note);
  }
  if (offer.canThank && input.onUnlock) {
    const button = document2.createElement("button");
    button.type = "button";
    button.className = "unlock-article";
    button.textContent = input.unlocking === offer.id ? "Ringraziamento e lettura in corso\u2026" : offer.metadataLocked ? "Ringrazia e carica le versioni" : "Ringrazia e rileggi articolo";
    button.title = offer.thanksHint || "Il ringraziamento usa il tuo account sul sito e pu\xF2 consumare crediti. Viene sbloccata solo la versione richiesta; alcuni siti sbloccano l\u2019intero articolo.";
    button.disabled = input.importing || Boolean(input.unlocking);
    button.dataset.focusKey = "unlock:" + offer.id;
    button.addEventListener("click", () => input.onUnlock?.(offer.id));
    body.append(button);
  }
  const unlockError = input.unlockErrors?.[offer.id];
  if (unlockError) {
    const note = document2.createElement("p");
    note.className = "unlock-error";
    note.setAttribute("role", "alert");
    note.textContent = unlockError;
    body.append(note);
  }
  if (!offer.metadataLocked) row.append(checkbox);
  row.append(body);
  return row;
}
function renderSearchResults(document2, target, input) {
  const focus = document2.activeElement instanceof HTMLElement ? document2.activeElement.dataset.focusKey : void 0;
  target.dataset.view = input.presentation.view;
  target.dataset.columns = String(input.presentation.columns);
  const fragment = document2.createDocumentFragment();
  const visible = input.sites.filter((site) => !(site.offers.length === 0 && ["empty", "complete"].includes(site.status) && !site.truncated && !site.message));
  for (const group of resultGroups(visible, input.ranking, input.presentation.view)) {
    const card = document2.createElement("section");
    card.className = input.presentation.view === "site" ? "site-card" : "quality-group";
    card.dataset.group = group.id;
    if (group.status) card.dataset.status = group.status;
    const heading = document2.createElement("div");
    heading.className = "site-header";
    const name = document2.createElement("h3");
    name.textContent = group.name;
    const status2 = document2.createElement("span");
    status2.className = "site-status";
    const count = group.offers.filter((offer) => !offer.metadataLocked).length;
    const waiting = group.offers.length - count;
    status2.textContent = [
      group.status ? labels[group.status] : "",
      count ? count + (count === 1 ? " versione" : " versioni") : "",
      waiting ? waiting + (waiting === 1 ? " articolo da leggere" : " articoli da leggere") : ""
    ].filter(Boolean).join(" \xB7 ");
    heading.append(name, status2);
    card.append(heading);
    if (group.message || group.truncated) {
      const note = document2.createElement("p");
      note.className = "site-message small";
      note.textContent = [group.message, group.truncated ? "Risultati parziali: raggiunto il limite di ricerca." : ""].filter(Boolean).join(" ");
      card.append(note);
    }
    const offers = document2.createElement("ul");
    offers.className = "offer-list";
    for (const offer of group.offers) offers.append(renderOffer(document2, offer, input));
    card.append(offers);
    fragment.append(card);
  }
  if (input.presentation.view === "quality") {
    const emptySites = input.sites.filter((site) => site.status === "empty" || site.status === "complete" && !site.offers.length);
    const otherStatuses = input.sites.filter((site) => !emptySites.includes(site) && (site.status !== "complete" || site.message || site.truncated));
    for (const [id, title2, sites2] of [
      ["status", "Stato delle ricerche", otherStatuses],
      ["empty", "Nessun risultato", emptySites]
    ]) {
      if (!sites2.length) continue;
      const group = document2.createElement("section");
      group.className = "search-status-group";
      group.dataset.group = id;
      const heading = document2.createElement("h3");
      heading.textContent = title2;
      const statuses = document2.createElement("ul");
      statuses.className = "source-statuses";
      statuses.setAttribute("aria-label", title2);
      for (const site of sites2) {
        const node = document2.createElement("li");
        node.dataset.status = site.status;
        node.textContent = site.siteName + " \xB7 " + labels[site.status] + (site.message ? " \xB7 " + site.message : "") + (site.truncated ? " \xB7 Risultati parziali: raggiunto il limite di ricerca." : "");
        statuses.append(node);
      }
      group.append(heading, statuses);
      fragment.append(group);
    }
  }
  target.replaceChildren(fragment);
  if (focus) [...target.querySelectorAll("[data-focus-key]")].find((node) => node.dataset.focusKey === focus)?.focus({ preventScroll: true });
}

// src/search/config.json
var config_default3 = {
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

// src/search/page.ts
async function background(action, data) {
  const response = await chrome.runtime.sendMessage({ target: "background", action, ...data });
  if (!response?.ok || response.data === void 0) throw new Error(response?.error?.message || "Il servizio di ricerca non ha risposto.");
  return response.data;
}
var element = (id) => {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Elemento mancante: ${id}`);
  return result;
};
var form = element("search-form");
var title = element("title");
var year = element("year");
var mediaKind = element("media-kind");
var season = element("season");
var profile = element("profile");
var limit = element("limit");
var identifier = element("media-id");
var mediaId = createMediaIdField({ form, title, year, kind: mediaKind, identifier });
var sourceImdbId = "";
var start = element("start-search");
var cancel = element("cancel-search");
var reset = element("reset-selection");
var importButton = element("import-selected");
var error = element("page-error");
var sites = element("sites");
var status = element("search-status");
var viewControl = element("result-view");
var columnControl = element("result-columns");
var presentation = normalizePresentation(null);
try {
  presentation = normalizePresentation(JSON.parse(localStorage.getItem(presentation_config_default.storageKey) ?? "null"));
} catch {
}
viewControl.value = presentation.view;
columnControl.value = String(presentation.columns);
var provisionalNotice = element("provisional-notice");
var state = null;
var selection = null;
var generation = 0;
var timer;
var starting = false;
var importing = false;
var interrupted = false;
var unlocking = null;
var unlockErrors = {};
var renderedSites = "";
function showError(message) {
  error.textContent = message;
  error.hidden = !message;
}
function queryFromForm() {
  return {
    title: title.value.trim(),
    year: year.value.trim(),
    mediaKind: mediaKind.value === "tv" ? "tv" : "movie",
    profile: profile.value,
    limitMbps: Number(limit.value) || 0,
    ...season.value !== "" ? { season: Number(season.value) } : {},
    ...sourceImdbId ? { imdbId: sourceImdbId } : {}
  };
}
function allOffers() {
  return state?.sites.flatMap((site) => site.offers) ?? [];
}
function render() {
  const offers = allOffers();
  const ranking = state ? rankGlobalOffers(offers, state.query) : null;
  if (ranking) selection = reconcileGlobalSelection(selection, offers, ranking);
  const selected = new Set(selection?.selectedIds ?? []);
  start.disabled = starting || importing || Boolean(unlocking);
  cancel.disabled = !state || state.done || interrupted || importing || Boolean(unlocking);
  reset.disabled = !ranking || !selection?.manuallyAdjusted || importing;
  importButton.disabled = !selected.size || importing || starting || Boolean(unlocking);
  importButton.textContent = importing ? "Importazione in corso\u2026" : "Importa nella raccolta";
  element("selection-count").textContent = `${selected.size} ${selected.size === 1 ? "versione selezionata" : "versioni selezionate"}`;
  element("selection-mode").textContent = selection?.manuallyAdjusted ? "Scelta manuale conservata anche quando arrivano nuovi risultati." : "Le proposte globali vengono aggiornate con i risultati disponibili.";
  provisionalNotice.hidden = !offers.some((offer) => offer.host === "locked" || offer.identityUncertain);
  const notes = element("ranking-notes");
  notes.textContent = offers.length && offers.every((offer) => offer.metadataLocked) ? "Carica le versioni dagli articoli per ottenere le proposte automatiche." : ranking?.global.notes.length ? "Proposte automatiche: " + ranking.global.notes.join(" ") : "";
  notes.hidden = !notes.textContent;
  if (state) {
    const finished = state.sites.filter((site) => !["queued", "searching", "analyzing"].includes(site.status)).length;
    const failures = state.sites.filter((site) => ["error", "authentication-required"].includes(site.status)).length;
    const waiting = offers.filter((offer) => offer.metadataLocked).length;
    const progress = `${finished}/${state.sites.length} siti \xB7 ${offers.length - waiting} versioni${waiting ? ` \xB7 ${waiting} ${waiting === 1 ? "articolo da leggere" : "articoli da leggere"}` : ""}${failures ? ` \xB7 ${failures} siti da verificare` : ""}`;
    status.textContent = `${interrupted ? "Ricerca interrotta" : state.done ? "Ricerca terminata" : "Ricerca in corso"}: ${state.query.title} \xB7 ${progress}`;
    element("results-title").textContent = `Risultati per ${state.query.title}`;
  }
  const visibleSites = state?.sites.filter((site) => !(site.offers.length === 0 && ["empty", "complete"].includes(site.status) && !site.truncated && !site.message)) ?? [];
  element("empty-results").hidden = !state?.done || interrupted || visibleSites.length > 0;
  const signature = JSON.stringify([visibleSites, selection, ranking, presentation, importing, unlocking, unlockErrors]);
  if (signature === renderedSites) return;
  renderedSites = signature;
  if (ranking) renderSearchResults(document, sites, {
    sites: state?.sites ?? [],
    ranking,
    selected,
    presentation,
    importing,
    unlocking,
    unlockErrors,
    onUnlock: unlockArticle,
    onToggle(id, checked) {
      selection = setOfferSelected(selection ?? { selectedIds: [], manuallyAdjusted: false }, allOffers(), id, checked);
      render();
    }
  });
  else sites.replaceChildren();
}
async function unlockArticle(offerId) {
  if (!state || unlocking || importing || starting) return;
  const id = state.id;
  const token = ++generation;
  clearTimeout(timer);
  unlocking = offerId;
  delete unlockErrors[offerId];
  render();
  try {
    const result = await background("search.unlock", { id, offerId });
    if (token !== generation || state?.id !== id) return;
    state = result;
    selection = null;
  } catch (cause) {
    if (token !== generation) return;
    unlockErrors[offerId] = cause instanceof Error ? cause.message : String(cause);
  } finally {
    if (token === generation) {
      unlocking = null;
      render();
      schedulePoll(token);
    }
  }
}
function schedulePoll(token) {
  clearTimeout(timer);
  if (!state || state.done || interrupted || token !== generation) return;
  const id = state.id;
  timer = setTimeout(async () => {
    try {
      const result = await background("search.get", { id });
      if (token !== generation || state?.id !== id) return;
      state = result;
      showError("");
      render();
    } catch (cause) {
      if (token !== generation) return;
      showError(`${cause instanceof Error ? cause.message : String(cause)} Nuovo tentativo automatico in corso.`);
    }
    schedulePoll(token);
  }, config_default3.pollIntervalMs);
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  mediaId.sync();
  const explicit = Boolean(identifier.value.trim());
  if (importing || unlocking || !explicit && (!form.reportValidity() || !title.value.trim())) return;
  const oldId = state && !state.done ? state.id : null;
  const token = ++generation;
  const lookupSignature = JSON.stringify([identifier.value, title.value, year.value, mediaKind.value]);
  clearTimeout(timer);
  state = null;
  selection = null;
  unlockErrors = {};
  interrupted = false;
  starting = true;
  showError("");
  render();
  status.textContent = explicit ? "Risoluzione ID IMDb / TMDB\u2026" : `Avvio ricerca: ${title.value.trim()}\u2026`;
  if (oldId) void background("search.cancel", { id: oldId }).catch(() => void 0);
  try {
    let imdbId = "";
    if (explicit) {
      const input = mediaId.read("title");
      const resolved = await background("tmdb.search", { input });
      if (token !== generation) return;
      if (lookupSignature !== JSON.stringify([identifier.value, title.value, year.value, mediaKind.value])) {
        throw new Error("Dati modificati durante la ricerca dell\u2019ID: avvia di nuovo la ricerca.");
      }
      if (resolved.candidates.length !== 1) throw new Error("L\u2019ID non identifica un solo film o serie.");
      const candidate = resolved.candidates[0];
      sourceImdbId = "";
      mediaId.apply(candidate);
      imdbId = candidateImdbId(candidate);
    }
    if (!form.reportValidity() || !title.value.trim()) {
      starting = false;
      status.textContent = "Verifica i campi della ricerca.";
      render();
      return;
    }
    const query = { ...queryFromForm(), ...imdbId ? { imdbId } : {} };
    status.textContent = `Avvio ricerca: ${query.title}\u2026`;
    const result = await background("search.start", { query });
    if (token !== generation) {
      void background("search.cancel", { id: result.id }).catch(() => void 0);
      return;
    }
    state = result;
    starting = false;
    render();
    schedulePoll(token);
  } catch (cause) {
    if (token !== generation) return;
    starting = false;
    showError(cause instanceof Error ? cause.message : String(cause));
    status.textContent = "Impossibile avviare la ricerca.";
    render();
  }
});
cancel.addEventListener("click", async () => {
  if (!state || unlocking) return;
  const id = state.id;
  const token = ++generation;
  clearTimeout(timer);
  interrupted = true;
  render();
  try {
    const result = await background("search.cancel", { id });
    if (token !== generation) return;
    if (result?.id === id) state = result;
    showError("");
    render();
  } catch (cause) {
    if (token === generation) showError(`Interruzione non confermata: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
});
for (const control of [viewControl, columnControl]) control.addEventListener("change", () => {
  presentation = normalizePresentation({ view: viewControl.value, columns: Number(columnControl.value) });
  try {
    localStorage.setItem(presentation_config_default.storageKey, JSON.stringify(presentation));
  } catch {
  }
  render();
});
reset.addEventListener("click", () => {
  selection = null;
  render();
});
importButton.addEventListener("click", async () => {
  if (!state || !selection?.selectedIds.length || importing || unlocking) return;
  const id = state.id;
  const offerIds = [...selection.selectedIds];
  const token = ++generation;
  clearTimeout(timer);
  importing = true;
  showError("");
  render();
  try {
    const result = await background("search.import", { id, offerIds });
    const destination = new URL(result.url, location.href);
    const allowed = new URL(chrome.runtime.getURL("sidebar.html"));
    if (destination.protocol !== allowed.protocol || destination.host !== allowed.host || destination.pathname !== allowed.pathname || !destination.searchParams.get("collection")) throw new Error("Destinazione della raccolta non valida.");
    location.href = destination.href;
  } catch (cause) {
    showError(cause instanceof Error ? cause.message : String(cause));
    importing = false;
    schedulePoll(token);
    render();
  }
});
var params = new URLSearchParams(location.search);
title.value = params.get("title") ?? "";
year.value = params.get("year") ?? "";
mediaKind.value = params.get("mediaKind") === "tv" ? "tv" : "movie";
var initialSeason = params.get("season");
if (initialSeason !== null && /^\d+$/.test(initialSeason)) season.value = initialSeason;
var initialProfile = params.get("profile");
if (initialProfile && ["4k1080", "1080dual", "manual"].includes(initialProfile)) profile.value = initialProfile;
var initialLimit = Number(params.get("limitMbps"));
if (Number.isFinite(initialLimit) && initialLimit >= 0) limit.value = String(initialLimit);
identifier.value = params.get("identifier") ?? params.get("imdbId") ?? "";
sourceImdbId = /^tt\d{5,12}$/.test(params.get("sourceImdbId") ?? "") ? params.get("sourceImdbId") : "";
var seededImdb = params.has("identifier") ? "" : identifier.value;
for (const field of [title, year, mediaKind]) field.addEventListener("input", () => {
  sourceImdbId = "";
  if (seededImdb && identifier.value === seededImdb) {
    identifier.value = "";
    mediaId.sync();
  }
});
mediaId.sync();
window.addEventListener("pagehide", () => {
  generation++;
  clearTimeout(timer);
});
installSearchDiagnostics(() => state);
render();
if (title.value.trim() || identifier.value.trim()) form.requestSubmit();
