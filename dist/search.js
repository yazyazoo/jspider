// src/domain/season-filter.ts
function seasonOf(value2) {
  const season2 = value2 && typeof value2 === "object" ? value2.season : void 0;
  return typeof season2 === "number" && Number.isInteger(season2) && season2 >= 0 ? season2 : null;
}
function availableSeasons(items) {
  const seasons = [...new Set(items.map(seasonOf))];
  return seasons.some((season2) => season2 !== null) ? seasons.sort((a, b) => a === null ? 1 : b === null ? -1 : a - b) : [];
}
function seasonLabel(season2) {
  return season2 === null ? "Non identificata" : "S" + String(season2).padStart(2, "0");
}
function readSeasonExclusions(value2) {
  if (value2 === void 0) return [];
  if (!Array.isArray(value2) || value2.some((season2) => season2 !== null && (typeof season2 !== "number" || !Number.isSafeInteger(season2) || season2 < 0))) throw new Error("Filtro stagioni non valido.");
  return [...new Set(value2)];
}

// src/domain/video-comparison.ts
function videoBitrate(info) {
  return info.videoBitrate && info.videoBitrate > 0 ? info.videoBitrate : info.videoBytes && info.duration && info.duration > 0 ? info.videoBytes * 8 / info.duration : 0;
}
function totalBitrate(info) {
  return info.overallBitrate && info.overallBitrate > 0 ? info.overallBitrate : info.totalBytes && info.duration && info.duration > 0 ? info.totalBytes * 8 / info.duration : 0;
}
function equivalentVideoBitrate(info) {
  return videoBitrate(info) * (/^(?:HEVC|H\.?265)$/i.test(info.codec.trim()) ? 2 : 1);
}

// src/domain/release-identity.ts
var clean = (value2) => String(value2 ?? "").replace(/[\t \u00a0]+/g, " ").trim();
var normalize = (value2) => clean(value2).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function identityFromLabel(raw, mediaKind2, body = "", imdbId = "") {
  const title2 = clean(raw.split(/\s*[-–—:]?\s*stagion[ei]\b|\s*\((?:19|20)\d{2}|\s+\bS\d{1,2}(?:E\d+)?\b/i)[0]).replace(/\s*[-–—:]\s*$/, "");
  const year2 = raw.match(/\((19\d{2}|20\d{2})\b/)?.[1] ?? "";
  const seasonText = raw.match(/\bstagion[ei]\s+(\d+(?:\s*(?:[-–,/&+]|\be\b)\s*\d+)*)/i)?.[1] ?? raw.match(/\bS(\d{1,2})(?:E\d+)?\b/i)?.[1] ?? "";
  let seasons = seasonText.match(/\d+/g)?.map(Number) ?? [];
  if (seasons.length === 2 && /[-–]/.test(seasonText) && seasons[1] > seasons[0] && seasons[1] - seasons[0] < 100) {
    seasons = Array.from({ length: seasons[1] - seasons[0] + 1 }, (_, n) => seasons[0] + n);
  }
  seasons = [...new Set(seasons)].sort((a, b) => a - b);
  const aliases = [title2];
  const originals = [];
  const intro = body.split(/^\s*(?:General|Generale)\s*$|\[\s*(?:Info sul file|About file)\s*\]/im)[0] ?? "";
  for (const line of intro.split("\n")) {
    const alias = line.match(/^\s*Titolo(?:\s+(?:originale|italiano))?\s*:\s*(.+)$/i)?.[1];
    if (alias) aliases.push(alias);
    const original = line.match(/^\s*Titolo\s+originale\s*:\s*(.+)$/i)?.[1];
    if (original) originals.push(normalize(original));
  }
  const bilingual = title2.split(/\s+[-–—]\s+/).map(clean);
  if (bilingual.length === 2 && bilingual.some((part) => originals.includes(normalize(part)))) aliases.push(...bilingual);
  return { title: title2, year: year2, mediaKind: mediaKind2, seasons, aliases: [...new Set(aliases.map(normalize).filter(Boolean))], imdbId };
}

// src/search/identity.ts
function matchesGlobalIdentity(query, snapshot, variant, body = "") {
  const reject = { matches: false, provisional: false };
  const seasons = variant.season !== void 0 ? [variant.season] : identityFromLabel(variant.packageName, query.mediaKind).seasons;
  const sameImdb = Boolean(query.imdbId && query.imdbId === snapshot.imdbId);
  const yearConflict = Boolean(query.year && snapshot.year && query.year !== snapshot.year);
  const provisionalSeasonYear = query.mediaKind === "tv" && seasons.length > 0;
  if (yearConflict && !sameImdb && !provisionalSeasonYear && !(query.mediaKind === "tv" && query.season !== void 0 && seasons.includes(query.season))) return reject;
  if (snapshot.mediaKind && query.mediaKind !== snapshot.mediaKind) return reject;
  if (query.imdbId && snapshot.imdbId && query.imdbId !== snapshot.imdbId) return reject;
  const candidate = identityFromLabel(snapshot.title, query.mediaKind, body, snapshot.imdbId);
  const reference = identityFromLabel(query.title, query.mediaKind);
  if (![...candidate.aliases, ...snapshot.titleAliases ?? []].some((alias) => reference.aliases.includes(alias)) && !(query.imdbId && query.imdbId === snapshot.imdbId)) return reject;
  if (query.mediaKind === "movie" && seasons.length) return reject;
  if (query.mediaKind === "tv" && query.season !== void 0 && seasons.length && !seasons.includes(query.season)) return reject;
  return { matches: true, provisional: !sameImdb && (yearConflict || !snapshot.year) || !snapshot.mediaKind || query.mediaKind === "tv" && !seasons.length };
}

// src/search/comparison/targets.ts
var unlockKey = (offer) => JSON.stringify([offer.siteId, offer.articleUrl, offer.sourceKey]);
function exactArticleIdentity(query, snapshot, variant) {
  return snapshot.mediaKind === query.mediaKind && matchesGlobalIdentity(query, snapshot, variant).matches && Boolean(query.imdbId && query.imdbId === snapshot.imdbId || query.year && query.year === snapshot.year);
}
function withinReferenceScope(reference, offer) {
  return reference.some((ref) => (ref.variant.season ?? null) === (offer.variant.season ?? null) && ref.variant.technical.resolution === offer.variant.technical.resolution);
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

// src/domain/archive-links.ts
var ARCHIVE_HOSTS = ["filestore.me", "terabytez.org"];
function normalizeArchiveUrl(value2) {
  if (typeof value2 !== "string") return null;
  try {
    const url = new URL(value2);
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
  return [...new Set(values.map(normalizeArchiveUrl).filter((value2) => value2 !== null))].filter((value2) => selected.has(new URL(value2).hostname));
}

// src/domain/recommendations.ts
var empty = () => ({ keys: [], reasons: {}, notes: [], comparisons: [] });
var textRate = (rate3) => (rate3 / 1e6).toLocaleString("it-IT", { maximumFractionDigits: 2 }) + " Mb/s";
function recommendVersions(variants, profile2 = "4k1080", limitMbps = 0) {
  const result = empty();
  if (profile2 === "manual")
    return result;
  if (variants.some((variant) => Number.isInteger(variant.season))) {
    for (const season2 of new Set(variants.map((variant) => variant.season ?? null))) {
      const group = variants.filter((variant) => (variant.season ?? null) === season2).map(({ season: _season, ...variant }) => variant);
      const proposal = recommendVersions(group, profile2, limitMbps);
      result.keys.push(...proposal.keys);
      Object.assign(result.reasons, proposal.reasons);
      result.comparisons.push(...proposal.comparisons.map((item) => ({ ...item, season: season2 })));
      result.notes.push(...proposal.notes.map((note) => (season2 === null ? "" : "Stagione " + season2 + " \xB7 ") + note));
    }
    return result;
  }
  const unlimited = limitMbps === null || String(limitMbps).trim() === "" || Number(limitMbps) === 0;
  const resolutions = [.../* @__PURE__ */ new Set([2160, 1080, ...variants.map((v) => v.technical.resolution).filter((value2) => value2 !== null && value2 > 0)])].sort((a, b) => b - a);
  for (const resolution of resolutions) {
    const group = resolution === 2160 ? "4K" : resolution + "p", selected = [2160, 1080].includes(resolution);
    const list = variants.filter((v) => v.technical.resolution === resolution);
    if (!list.length) {
      if (selected)
        result.notes.push(group + ": nessuna versione disponibile.");
      continue;
    }
    const eligible = list.filter((v) => {
      const total = totalBitrate(v.technical);
      if (!unlimited && (!total || total > Number(limitMbps) * 1e6)) {
        result.reasons[v.key] = total ? "Esclusa: bitrate totale oltre il limite." : "Esclusa: bitrate totale non disponibile.";
        return false;
      }
      if (!videoBitrate(v.technical)) {
        result.reasons[v.key] = "Bitrate video non disponibile: scelta manuale.";
        return false;
      }
      return true;
    }).sort((a, b) => equivalentVideoBitrate(b.technical) - equivalentVideoBitrate(a.technical) || a.key.localeCompare(b.key));
    const best = eligible[0];
    if (!best) {
      result.notes.push(group + ": nessuna candidata confrontabile entro soglia.");
      continue;
    }
    for (const variant of eligible) {
      const actual = videoBitrate(variant.technical), equivalent = equivalentVideoBitrate(variant.technical);
      result.reasons[variant.key] = (variant === best ? selected ? "Proposta: " : "Candidata " + group + ": " : "Alternativa: ") + (variant.technical.codec || "Video") + " " + textRate(actual) + (equivalent !== actual ? " \xB7 equiv. AVC " + textRate(equivalent) : "") + (variant.technical.bitrateEstimated ? " \xB7 bitrate stimato." : ".");
    }
    result.comparisons.push({ resolution, key: best.key, uncertain: best.technical.bitrateEstimated, selected, group });
    if (selected)
      result.keys.push(best.key);
  }
  return result;
}

// src/search/selection.ts
function isOfferSelectable(offer) {
  return offer.host !== "absent" && !offer.metadataLocked;
}
function archiveSignature(offer) {
  if (offer.host !== "available") return null;
  const links = selectArchiveLinks(offer.variant.links, ARCHIVE_HOSTS).sort();
  return links.length ? JSON.stringify(links) : null;
}
function rankGlobalOffers(offers, query) {
  const eligible = offers.filter((offer) => isOfferSelectable(offer) && !offer.identityUncertain);
  const bySite = {};
  const years = [...new Set(eligible.map((offer) => offer.snapshot.year).filter(Boolean))].sort();
  const imdbIds = new Set(eligible.map((offer) => offer.snapshot.imdbId).filter(Boolean));
  if (!query.year && !query.imdbId && (years.length > 1 || imdbIds.size > 1)) {
    const empty2 = () => recommendVersions([], "manual");
    for (const siteId of new Set(offers.map((offer) => offer.siteId))) bySite[siteId] = empty2();
    return { global: { ...empty2(), notes: ["Sono presenti titoli omonimi" + (years.length > 1 ? " (" + years.join(", ") + ")" : "") + ": indica l\u2019anno o l\u2019ID IMDb per le proposte automatiche."] }, bySite, duplicateOf: {} };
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

// src/search/comparison/model.ts
var comparisonSlot = (offer) => JSON.stringify([offer.variant.season ?? null, offer.variant.technical.resolution]);
var known = (offer) => !offer.identityUncertain && !offer.metadataLocked && Boolean(offer.variant.technical.resolution && videoBitrate(offer.variant.technical));
function analyzeComparison(state2) {
  const reference = state2.comparison?.reference ?? [], offers = state2.sites.flatMap((site) => site.offers);
  const result = { marks: {}, improvedIds: [], suggestedIds: [], slots: [], complete: state2.done && state2.sites.every((site) => ["complete", "empty"].includes(site.status) && !site.truncated) };
  const cap = state2.query.limitMbps;
  const withinCap = (offer) => !cap || Boolean(totalBitrate(offer.variant.technical) && totalBitrate(offer.variant.technical) <= cap * 1e6);
  const signatures = new Set(reference.map(archiveSignature).filter(Boolean));
  for (const offer of offers) {
    if (reference.some((ref) => ref.id === offer.id)) {
      result.marks[offer.id] = "Attuale";
      continue;
    }
    if (!withinReferenceScope(reference, offer)) {
      result.marks[offer.id] = "Fuori confronto";
      if (needsComparisonRead(state2, offer)) result.complete = false;
      continue;
    }
    if (!known(offer)) {
      result.marks[offer.id] = "Non confrontabile";
      result.complete = false;
      continue;
    }
    if (cap && !totalBitrate(offer.variant.technical)) {
      result.marks[offer.id] = "Totale non disponibile";
      result.complete = false;
      continue;
    }
    if (!withinCap(offer)) {
      result.marks[offer.id] = "Oltre soglia";
      continue;
    }
    const signature = archiveSignature(offer);
    if (signature && signatures.has(signature)) {
      result.marks[offer.id] = "Stessi archivi";
      continue;
    }
    const current = reference.filter((ref) => comparisonSlot(ref) === comparisonSlot(offer));
    if (!current.every(known)) {
      result.marks[offer.id] = "Non confrontabile";
      result.complete = false;
      continue;
    }
    const score = Math.max(...current.map((ref) => equivalentVideoBitrate(ref.variant.technical)));
    const candidate = equivalentVideoBitrate(offer.variant.technical);
    result.marks[offer.id] = candidate > score ? "Migliore dell\u2019attuale" : candidate === score ? "Equivalente" : "Inferiore";
  }
  for (const key of new Set(reference.map(comparisonSlot))) {
    const current = reference.filter((ref) => comparisonSlot(ref) === key), first = current[0];
    if (!current.every(known)) result.complete = false;
    const best = offers.filter((offer) => comparisonSlot(offer) === key && result.marks[offer.id] === "Migliore dell\u2019attuale" && isOfferSelectable(offer)).sort((a, b) => equivalentVideoBitrate(b.variant.technical) - equivalentVideoBitrate(a.variant.technical) || a.id.localeCompare(b.id))[0] ?? null;
    if (best) {
      result.improvedIds.push(best.id);
      result.suggestedIds.push(best.id);
    } else result.suggestedIds.push(...current.filter(isOfferSelectable).map((ref) => ref.id));
    const season2 = first.variant.season;
    result.slots.push({ label: (season2 !== void 0 ? "S" + String(season2).padStart(2, "0") + " \xB7 " : "") + (first.variant.technical.resolution ? first.variant.technical.resolution + "p" : "Risoluzione non nota"), current, best });
  }
  return result;
}

// src/search/comparison/queue.ts
var ComparisonQueue = class {
  constructor(ports) {
    this.ports = ports;
  }
  ports;
  state = null;
  running = false;
  generation = 0;
  failures = /* @__PURE__ */ new Set();
  stopped = /* @__PURE__ */ new Set();
  update(state2) {
    this.state = state2;
    if (this.running || !state2?.comparison || this.stopped.has(state2.id) || state2.comparison.stopped || Object.values(state2.comparison.attempts).some((attempt) => attempt.status === "running")) return;
    const next = state2.sites.flatMap((site) => site.offers).find((offer) => !this.failures.has(state2.id + "|" + unlockKey(offer)) && canAutoUnlock(state2, offer));
    if (!next) return;
    this.running = true;
    const token = this.generation, id = state2.id;
    this.ports.onBusy(next.id);
    void (async () => {
      try {
        const result = await this.ports.run(id, next.id);
        if (token !== this.generation) return;
        if (!result) throw new Error("Confronto non pi\xF9 disponibile.");
        this.failures.add(id + "|" + unlockKey(next));
        if (this.stopped.has(id) && result.comparison) result.comparison.stopped = true;
        this.state = result;
        this.ports.onState(result);
      } catch (error2) {
        if (token !== this.generation) return;
        this.failures.add(id + "|" + unlockKey(next));
        this.ports.onError(next.id, error2 instanceof Error ? error2.message : String(error2));
      } finally {
        this.running = false;
        if (token === this.generation) {
          this.ports.onBusy(null);
          this.update(this.state);
        }
      }
    })();
  }
  stop() {
    if (this.state) this.stopped.add(this.state.id);
  }
  dispose() {
    this.generation++;
    this.state = null;
  }
};

// src/search/comparison/presentation.ts
var rate = (value2) => (value2 / 1e6).toLocaleString("it-IT", { maximumFractionDigits: 2 }) + " Mb/s";
function renderComparisonPanel(root, state2, analysis, busy) {
  root.hidden = !state2?.comparison;
  if (!state2?.comparison || !analysis) return;
  const doc = root.ownerDocument;
  root.querySelector("[data-comparison-status]").textContent = (analysis.complete ? "Confronto completato" : "Confronto parziale") + " \xB7 " + analysis.improvedIds.length + (analysis.improvedIds.length === 1 ? " miglioramento disponibile" : " miglioramenti disponibili");
  root.querySelector("[data-comparison-progress]").textContent = state2.comparison.stopped ? "Letture automatiche interrotte. Puoi scegliere e importare i risultati disponibili." : busy ? "Ringraziamento e rilettura MediaInfo in corso\u2026" : state2.done && state2.comparison.reference.some((ref) => !videoBitrate(ref.variant.technical)) ? "Bitrate video medio non disponibile per alcune versioni attuali. Per queste versioni scegli i risultati manualmente." : analysis.complete ? "Lettura conclusa. Conferma la selezione prima di importare." : "Gli articoli corrispondenti con MediaInfo nascosti vengono letti uno alla volta. Il sito pu\xF2 consumare crediti.";
  const list = root.querySelector("[data-comparison-slots]");
  list.replaceChildren();
  for (const slot of analysis.slots) {
    const item = doc.createElement("li");
    item.className = slot.best ? "comparison-improved" : "";
    const current = slot.current.map((ref) => ref.siteName + " \xB7 " + (ref.variant.technical.codec || "Video") + " " + (videoBitrate(ref.variant.technical) ? rate(videoBitrate(ref.variant.technical)) : "bitrate non disponibile")).join(" / ");
    item.textContent = slot.label + " \xB7 Attuale: " + current + (slot.best ? " \u2192 Proposta: " + slot.best.siteName + " \xB7 " + slot.best.variant.technical.codec + " " + rate(videoBitrate(slot.best.variant.technical)) : " \xB7 Mantieni attuale");
    list.append(item);
  }
  const failures = state2.sites.flatMap((site) => site.offers).filter((offer) => state2.comparison.attempts[unlockKey(offer)]?.status === "failed" && needsComparisonRead(state2, offer));
  root.querySelector("[data-comparison-errors]").textContent = failures.length ? failures.length + " letture non riuscite. Nessun retry automatico: verifica i messaggi negli articoli." : "";
  const use = root.querySelector("[data-comparison-use]");
  use.disabled = busy || !analysis.improvedIds.length;
  root.querySelector("[data-comparison-originals]").disabled = busy;
  root.querySelector("[data-comparison-stop]").disabled = Boolean(state2.comparison.stopped);
}
function comparisonBadge(document2, text) {
  if (!text) return null;
  const span = document2.createElement("span");
  span.className = "badge comparison-mark";
  span.dataset.comparison = text;
  span.textContent = text;
  return span;
}

// src/ui/season-filter.ts
var SeasonFilter = class {
  constructor(root, changed) {
    this.root = root;
    this.changed = changed;
    root.hidden = true;
  }
  root;
  changed;
  identity = "";
  excluded = /* @__PURE__ */ new Set();
  signature = "";
  disabled = false;
  getExclusions() {
    return [...this.excluded];
  }
  restore(identity, excluded) {
    this.identity = identity;
    this.excluded = new Set(readSeasonExclusions(excluded));
    this.signature = "";
  }
  allows(item) {
    return !this.excluded.has(seasonOf(item));
  }
  filter(items) {
    return items.filter((item) => this.allows(item));
  }
  update(identity, items, disabled = false) {
    if (this.identity !== identity) {
      this.identity = identity;
      this.excluded.clear();
    }
    this.disabled = disabled;
    const seasons = availableSeasons(items);
    if (!seasons.length && items.length && this.excluded.size) seasons.push(null);
    const signature = JSON.stringify([identity, seasons, seasons.map((s) => !this.excluded.has(s)), disabled]);
    if (this.signature === signature) return;
    this.signature = signature;
    const focused = this.root.ownerDocument.activeElement instanceof HTMLElement ? this.root.ownerDocument.activeElement.dataset.season : void 0;
    this.root.hidden = !seasons.length;
    this.root.replaceChildren();
    if (!seasons.length) return;
    const doc = this.root.ownerDocument, fieldset = doc.createElement("fieldset"), legend = doc.createElement("legend");
    fieldset.className = "season-filter";
    fieldset.disabled = disabled;
    legend.textContent = "Stagioni";
    fieldset.append(legend);
    for (const season2 of seasons) {
      const label = doc.createElement("label"), box = doc.createElement("input");
      box.type = "checkbox";
      box.dataset.season = season2 === null ? "unknown" : String(season2);
      box.checked = !this.excluded.has(season2);
      label.className = "season-choice";
      label.append(box, doc.createTextNode(seasonLabel(season2)));
      box.addEventListener("change", () => {
        if (this.disabled) return;
        if (box.checked) this.excluded.delete(season2);
        else this.excluded.add(season2);
        this.signature = "";
        this.update(this.identity, items, this.disabled);
        this.changed();
      });
      fieldset.append(label);
    }
    const all = doc.createElement("button");
    all.type = "button";
    all.className = "secondary season-all";
    all.textContent = "Tutte";
    all.title = "Mostra e confronta tutte le stagioni";
    all.disabled = !this.excluded.size;
    all.addEventListener("click", () => {
      if (this.disabled) return;
      this.excluded.clear();
      this.signature = "";
      this.update(this.identity, items, this.disabled);
      this.changed();
    });
    fieldset.append(all);
    this.root.append(fieldset);
    if (focused !== void 0) [...this.root.querySelectorAll("[data-season]")].find((box) => box.dataset.season === focused)?.focus({ preventScroll: true });
  }
};

// src/ui/audio-summary.ts
function formatAudioTrack(track) {
  const language = /^(?:italian|italiano|ita|it)$/i.test(track.language) ? "ITA" : /^(?:english|inglese|eng|en)$/i.test(track.language) ? "ENG" : track.language;
  return [language || "Lingua \u2014", track.codec || "Formato \u2014", track.channels ? track.channels + " ch" : "", track.bitrate ? (track.bitrate / 1e3).toLocaleString("it-IT", { maximumFractionDigits: 0 }) + " kb/s" : ""].filter(Boolean).join(" \xB7 ");
}

// src/sidebar/technical-summary.ts
function formatMetric(value2, divisor, suffix) {
  return value2 === null ? "\u2014" : `${(value2 / divisor).toLocaleString("it-IT", { maximumFractionDigits: 2 })} ${suffix}`;
}
function formatBytes(value2) {
  if (value2 === null || !Number.isFinite(value2) || value2 <= 0) return "\u2014";
  const gibibyte = 1024 ** 3;
  const mebibyte = 1024 ** 2;
  const [divisor, unit] = value2 >= gibibyte ? [gibibyte, "GiB"] : [mebibyte, "MiB"];
  return `${(value2 / divisor).toLocaleString("it-IT", { maximumFractionDigits: 2 })} ${unit}`;
}
function formatDuration(value2) {
  if (value2 === null || !Number.isFinite(value2) || value2 <= 0) return "\u2014";
  const minutes = Math.floor(value2 / 60);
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
function renderTechnicalSummary(document2, technical, includeAudio = true) {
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
  if (includeAudio) {
    for (const track of technical.audio ?? []) {
      const line = document2.createElement("span");
      line.className = "audio-line";
      line.textContent = "Audio: " + formatAudioTrack(track);
      paragraph.append(line);
    }
  }
  return paragraph;
}
function renderAudioDetails(document2, technical) {
  const tracks = technical.audio ?? [];
  if (!tracks.length) return null;
  const details = document2.createElement("details");
  const summary = document2.createElement("summary");
  details.className = "offer-audio-details";
  summary.textContent = `Audio \xB7 ${tracks.length} ${tracks.length === 1 ? "traccia" : "tracce"}`;
  details.append(summary);
  for (const track of tracks) {
    const line = document2.createElement("span");
    line.className = "audio-line";
    line.textContent = formatAudioTrack(track);
    details.append(line);
  }
  return details;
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
  pollMs: 1500,
  sessionTimeoutMs: 3e5,
  readyTimeoutMs: 15e3,
  linkSelectors: [
    ".livelbl a[href]",
    "textarea.link_textarea",
    ".lcf .lcf-lb .lcf-l a[href]"
  ]
};

// src/collectors/keeplinks/protocol.ts
function normalizeKeeplinksUrl(value2) {
  if (typeof value2 !== "string") return null;
  try {
    const url = new URL(value2);
    if (!config_default2.origins.includes(url.origin) || url.username || url.password || url.port || url.search || url.hash || !new RegExp(config_default2.containerPath, "i").test(url.pathname)) return null;
    return config_default2.origins[0] + url.pathname;
  } catch {
    return null;
  }
}

// src/collectors/filecrypt/protocol.ts
function normalizeFilecryptUrl(value2) {
  if (typeof value2 !== "string") return null;
  try {
    const url = new URL(value2);
    if (!config_default.origins.includes(url.origin) || url.username || url.password || url.port || !new RegExp(config_default.containerPath, "i").test(url.pathname)) return null;
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}

// src/collectors/controlc/config.json
var config_default3 = {
  origin: "https://controlc.com",
  matches: [
    "https://controlc.com/*"
  ],
  containerPath: "^/[a-z0-9]{8}$",
  pasteSelector: ".paste-content",
  maxLinks: 500
};

// src/collectors/controlc/protocol.ts
function normalizeControlcUrl(value2) {
  if (typeof value2 !== "string") return null;
  try {
    const url = new URL(value2);
    if (url.origin !== config_default3.origin || url.username || url.password || url.search || url.hash || !new RegExp(config_default3.containerPath, "i").test(url.pathname) || url.href !== value2) return null;
    return url.href;
  } catch {
    return null;
  }
}

// src/collectors/keepshield/config.json
var config_default4 = {
  origins: ["https://www.keepshield.org", "https://keepshield.org"],
  matches: ["https://www.keepshield.org/safe/*", "https://keepshield.org/safe/*"],
  containerPath: "^/safe/[a-z0-9]{8}$",
  maxLinks: 500
};

// src/collectors/keepshield/protocol.ts
function normalizeKeepshieldUrl(value2) {
  if (typeof value2 !== "string") return null;
  try {
    const url = new URL(value2);
    if (!config_default4.origins.includes(url.origin) || url.username || url.password || url.search || url.hash || !new RegExp(config_default4.containerPath, "i").test(url.pathname) || url.href !== value2) return null;
    return config_default4.origins[0] + url.pathname;
  } catch {
    return null;
  }
}

// src/collectors/registry.ts
var collectorLabels = {
  keeplinks: "Keeplinks",
  filecrypt: "Filecrypt",
  controlc: "ControlC",
  keepshield: "KeepShield"
};
function resolveCollector(value2) {
  const keeplinks = normalizeKeeplinksUrl(value2);
  if (keeplinks) return { id: "keeplinks", label: "Keeplinks", url: keeplinks };
  const filecrypt = normalizeFilecryptUrl(value2);
  if (filecrypt) return { id: "filecrypt", label: "Filecrypt", url: filecrypt };
  const controlc = normalizeControlcUrl(value2);
  if (controlc) return { id: "controlc", label: "ControlC", url: controlc };
  const keepshield = normalizeKeepshieldUrl(value2);
  return keepshield ? { id: "keepshield", label: "KeepShield", url: keepshield } : null;
}

// src/sites/laforestaincantata/lficrypt.ts
function normalizeLfiCryptUrl(value2) {
  if (typeof value2 !== "string") return null;
  try {
    const url = new URL(value2);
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
    "quality",
    "resolution"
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
function normalizePresentation(value2) {
  const stored = value2 && typeof value2 === "object" ? value2 : {};
  return {
    view: presentation_config_default.views.includes(String(stored.view)) ? stored.view : presentation_config_default.defaultView,
    columns: presentation_config_default.columns.includes(Number(stored.columns)) ? Number(stored.columns) : presentation_config_default.defaultColumns
  };
}
function offerTier(offer, ranking) {
  if (ranking.global.keys.includes(offer.id)) return "global";
  return ranking.bySite[offer.siteId]?.keys.includes(offer.id) ? "site" : "alternative";
}
function recommendationPosition(offer, ranking) {
  const global = ranking.global.keys.indexOf(offer.id);
  if (global >= 0) return global;
  const site = ranking.bySite[offer.siteId]?.keys.indexOf(offer.id) ?? -1;
  return site >= 0 ? 1e6 + site : 2e6;
}
function bestFirst(offers, ranking) {
  return [...offers].sort((a, b) => recommendationPosition(a, ranking) - recommendationPosition(b, ranking));
}
function resultGroups(sites2, ranking, view) {
  if (view === "site") return sites2.map((site) => ({
    id: site.siteId,
    name: site.siteName,
    offers: bestFirst(site.offers, ranking),
    status: site.status,
    ...site.message ? { message: site.message } : {},
    ...site.truncated ? { truncated: true } : {}
  })).sort((a, b) => (a.offers[0] ? recommendationPosition(a.offers[0], ranking) : Number.MAX_SAFE_INTEGER) - (b.offers[0] ? recommendationPosition(b.offers[0], ranking) : Number.MAX_SAFE_INTEGER));
  const offers = sites2.flatMap((site) => site.offers);
  const groups = view === "resolution" ? resolutionGroups(offers, ranking) : [["global", "Migliori globali"], ["site", "Migliori dei singoli siti"], ["alternative", "Altre versioni"]].map(([id, name]) => ({ id, name, offers: bestFirst(offers.filter((offer) => !offer.metadataLocked && offerTier(offer, ranking) === id), ranking) })).filter((group) => group.offers.length > 0);
  const locked = offers.filter((offer) => offer.metadataLocked);
  if (locked.length) groups.push({ id: "locked", name: "Articoli da leggere", offers: locked });
  return groups;
}
function resolutionGroups(offers, ranking) {
  const visible = offers.filter((offer) => !offer.metadataLocked);
  const group = (id, name, items) => ({
    id,
    name,
    offers: bestFirst(items, ranking),
    ...!items.length ? { message: "Nessuna versione disponibile." } : {}
  });
  const other = visible.filter((offer) => ![2160, 1080].includes(offer.variant.technical.resolution ?? 0)).sort((a, b) => (b.variant.technical.resolution ?? 0) - (a.variant.technical.resolution ?? 0));
  return [
    group("resolution-2160", "4K \xB7 2160p", visible.filter((offer) => offer.variant.technical.resolution === 2160)),
    group("resolution-1080", "1080p", visible.filter((offer) => offer.variant.technical.resolution === 1080)),
    ...other.length ? [{ id: "resolution-other", name: "Altre risoluzioni", offers: other }] : []
  ];
}
function linkDeliveryLabels(variant) {
  const labels3 = /* @__PURE__ */ new Set();
  if (variant.links.some((link) => normalizeArchiveUrl(link))) labels3.add("Link diretti");
  if (variant.links.some((link) => normalizeArchiveUrl(link) !== null)) return [...labels3];
  for (const url of [...variant.collectors ?? [], ...variant.unsupportedCollectors ?? []]) {
    const interactive = resolveCollector(url);
    if (interactive) labels3.add(interactive.label);
    else if (normalizeLfiCryptUrl(url)) labels3.add("LFiCrypt");
    else {
      let service = "";
      try {
        const origin4 = new URL(url).origin;
        service = config_default.origins.includes(origin4) ? "Filecrypt" : config_default2.origins.includes(origin4) ? "Keeplinks" : "";
      } catch {
      }
      labels3.add(service ? service + " \xB7 formato non supportato" : "Altro contenitore");
    }
  }
  if (!labels3.size) labels3.add(variant.locked || !variant.linksLoaded ? "Tipo link da verificare \xB7 nascosti" : "Link non disponibili");
  return [...labels3];
}

// src/search/article-publication.ts
function calendarDate(year2, month, day) {
  const date = new Date(Date.UTC(year2, month - 1, day));
  if (date.getUTCFullYear() !== year2 || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return void 0;
  }
  return `${String(year2).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function normalizedDate(value2) {
  if (typeof value2 !== "string") return void 0;
  const match = value2.trim().match(
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:(Z)|([+-])(\d{2}):(\d{2}))?)?$/
  );
  if (!match) return void 0;
  const year2 = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const date = calendarDate(year2, month, day);
  if (!date) return void 0;
  if (match[4] !== void 0) {
    const hour = Number(match[4]), minute = Number(match[5]), second = Number(match[6] ?? 0);
    if (hour > 23 || minute > 59 || second > 59) return void 0;
    if (match[9] !== void 0) {
      const offsetHour = Number(match[9]), offsetMinute = Number(match[10]);
      if (offsetHour > 14 || offsetMinute > 59 || offsetHour === 14 && offsetMinute !== 0) return void 0;
    }
  }
  return date;
}
function formatArticlePublishedOn(value2) {
  const normalized = normalizedDate(value2);
  if (!normalized) return "Non disponibile";
  const [year2, month, day] = normalized.split("-");
  return `${day}/${month}/${year2}`;
}

// src/search/views/cards.ts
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
  const node2 = document2.createElement("span");
  node2.className = "badge " + className;
  node2.textContent = text;
  return node2;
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
  row.classList.toggle("selected", input.selected.has(offer.id));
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
  const publication = document2.createElement("span");
  publication.className = "muted";
  publication.textContent = "Pubblicato: " + formatArticlePublishedOn(offer.snapshot.articlePublishedOn);
  meta.append(articleLink(document2, offer), identity, publication);
  const badges = document2.createElement("div");
  badges.className = "badges";
  const comparison = comparisonBadge(document2, input.comparisonMarks?.[offer.id]);
  if (comparison) badges.append(comparison);
  if (tier === "global") badges.append(badge(document2, "\u2605 Consigliata globale", "global"));
  if (input.ranking.bySite[offer.siteId]?.keys.includes(offer.id)) badges.append(badge(document2, "Consigliata del sito", "site"));
  for (const label of linkDeliveryLabels(offer.variant)) badges.append(badge(document2, label, "delivery"));
  badges.append(badge(document2, offer.host === "locked" ? "Host da verificare \xB7 provvisoria" : offer.host === "available" ? "Archivi diretti disponibili" : "Archivi supportati assenti", offer.host === "locked" ? "provisional" : ""));
  if (offer.identityUncertain) badges.append(badge(document2, "Identit\xE0 da verificare", "provisional"));
  if (input.ranking.duplicateOf[offer.id]) badges.append(badge(document2, "Stessi archivi di un\u2019altra fonte"));
  body.append(name, meta, badges);
  if (!offer.metadataLocked) {
    body.append(renderTechnicalSummary(document2, offer.variant.technical, false));
    const audio = renderAudioDetails(document2, offer.variant.technical);
    if (audio) body.append(audio);
  }
  const ambiguity = renderResolutionAmbiguity(document2, offer.variant.packageName, offer.variant.technical);
  if (ambiguity && !offer.metadataLocked) body.append(ambiguity);
  const reason = input.ranking.global.reasons[offer.id] || input.ranking.bySite[offer.siteId]?.reasons[offer.id];
  if (!offer.metadataLocked && (reason || offer.host === "locked" || offer.identityUncertain || offer.variant.linkError)) {
    const note = document2.createElement("p");
    note.className = "offer-reason";
    note.textContent = [
      reason,
      offer.identityUncertain ? "Titolo, anno o stagione da verificare." : "",
      offer.host === "locked" ? "Disponibilit\xE0 effettiva da verificare con i controlli della versione." : "",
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
  input.renderCollectors?.(body, offer);
  if (!offer.metadataLocked) row.append(checkbox);
  row.append(body);
  return row;
}
function renderCards(document2, target, input) {
  const focus = document2.activeElement instanceof HTMLElement ? document2.activeElement.dataset.focusKey : void 0;
  target.dataset.view = input.presentation.view;
  target.dataset.columns = String(input.presentation.view === "resolution" ? 2 : input.presentation.columns);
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
  if (input.presentation.view !== "site") {
    const emptySites = (input.statusSites ?? input.sites).filter((site) => site.status === "empty" || site.status === "complete" && !site.offers.length);
    const otherStatuses = (input.statusSites ?? input.sites).filter((site) => !emptySites.includes(site) && (site.status !== "complete" || site.message || site.truncated));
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
        const node2 = document2.createElement("li");
        node2.dataset.status = site.status;
        node2.textContent = site.siteName + " \xB7 " + labels[site.status] + (site.message ? " \xB7 " + site.message : "") + (site.truncated ? " \xB7 Risultati parziali: raggiunto il limite di ricerca." : "");
        statuses.append(node2);
      }
      group.append(heading, statuses);
      fragment.append(group);
    }
  }
  target.replaceChildren(fragment);
  if (focus) [...target.querySelectorAll("[data-focus-key]")].find((node2) => node2.dataset.focusKey === focus)?.focus({ preventScroll: true });
}

// src/search/views/link-count.ts
function archiveLinkCount(offer) {
  return selectArchiveLinks(offer.variant.links, ARCHIVE_HOSTS).length;
}

// src/search/views/table-sort.ts
var tableSortFields = { recommendation: "Proposte automatiche", selected: "Selezionate", title: "Nome versione", site: "Sito", resolution: "Risoluzione", codec: "Codec video", hdr: "HDR", bitDepth: "Bit depth", videoBitrate: "Bitrate video", equivalentVideoBitrate: "Video equivalente AVC", overallBitrate: "Bitrate totale", totalBytes: "Dimensione file", videoBytes: "Dimensione video", duration: "Durata", audioLanguage: "Lingua audio", audioCodec: "Formato audio", audioChannels: "Canali audio", audioBitrate: "Bitrate audio", linkCount: "Numero link", articlePublishedOn: "Data articolo" };
function sortTableOffers(rows, sort, ranking, selected) {
  const value2 = (row) => {
    const t = row.variant.technical, a = t.audio?.[0];
    switch (sort.field) {
      case "recommendation":
        return recommendationPosition(row, ranking);
      case "selected":
        return selected.has(row.id) ? 0 : 1;
      case "title":
        return row.variant.packageName;
      case "site":
        return row.siteName;
      case "videoBitrate":
        return videoBitrate(t) || null;
      case "equivalentVideoBitrate":
        return equivalentVideoBitrate(t) || null;
      case "overallBitrate":
        return totalBitrate(t) || null;
      case "audioLanguage":
        return a?.language || null;
      case "audioCodec":
        return a?.codec || null;
      case "audioChannels":
        return a?.channels ? Number(a.channels) : null;
      case "audioBitrate":
        return a?.bitrate ?? null;
      case "linkCount":
        return archiveLinkCount(row);
      case "articlePublishedOn":
        return row.snapshot.articlePublishedOn ?? null;
      default:
        return t[sort.field] ?? null;
    }
  };
  return [...rows].sort((a, b) => {
    const x = value2(a), y = value2(b);
    if (x === null || x === "")
      return y === null || y === "" ? a.id.localeCompare(b.id) : 1;
    if (y === null || y === "")
      return -1;
    const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "it", { numeric: true });
    return (sort.direction === "ascending" ? order : -order) || a.id.localeCompare(b.id);
  });
}

// src/search/views/table.ts
var rate2 = (value2) => value2 ? (value2 / 1e6).toLocaleString("it-IT", { maximumFractionDigits: 2 }) + " Mb/s" : "\u2014";
var bytes = (value2) => value2 === null ? "\u2014" : (value2 / 1024 ** 3).toLocaleString("it-IT", { maximumFractionDigits: 2 }) + " GiB";
function renderTable(doc, target, input) {
  const display2 = input.display, wrap = doc.createElement("div"), table = doc.createElement("table"), head = doc.createElement("thead"), header = doc.createElement("tr"), body = doc.createElement("tbody");
  wrap.className = "comparison-table-wrap";
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", "Confronto versioni");
  table.className = "comparison-table";
  const columns = [["\u2713", "selected"], ["Versione / sito", "title"], ["Video", "resolution"], ["Bitrate video", "equivalentVideoBitrate"], ["Totale", "overallBitrate"], ["File / durata", "totalBytes"], ["Audio", "audioLanguage"], ["Link / azioni", "linkCount"], ["Data articolo", "articlePublishedOn"]];
  for (const [label, field] of columns) {
    const th = doc.createElement("th"), button = doc.createElement("button");
    th.scope = "col";
    th.setAttribute("aria-sort", display2.sort.field === field ? display2.sort.direction : "none");
    button.type = "button";
    button.textContent = label + (display2.sort.field === field ? display2.sort.direction === "ascending" ? " \u2191" : " \u2193" : " \u2195");
    button.className = "table-sort";
    button.addEventListener("click", () => input.onSort?.(field));
    th.append(button);
    header.append(th);
  }
  head.append(header);
  table.append(head, body);
  for (const offer of sortTableOffers(input.sites.flatMap((site) => site.offers), display2.sort, input.ranking, input.selected)) {
    const tr = doc.createElement("tr"), v = offer.variant, t = v.technical;
    const isGlobalRecommendation = input.ranking.global.keys.includes(offer.id);
    tr.dataset.offerId = offer.id;
    tr.classList.toggle("selected", input.selected.has(offer.id));
    tr.classList.toggle("recommended-global", isGlobalRecommendation);
    tr.classList.toggle("recommended-site", !isGlobalRecommendation && Boolean(input.ranking.bySite[offer.siteId]?.keys.includes(offer.id)));
    const cell = (text = "") => {
      const td = doc.createElement("td");
      td.textContent = text;
      tr.append(td);
      return td;
    };
    const checkbox = doc.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "offer-checkbox";
    checkbox.checked = input.selected.has(offer.id);
    checkbox.disabled = input.importing || !isOfferSelectable(offer);
    checkbox.setAttribute("aria-label", "Seleziona " + v.packageName);
    checkbox.dataset.focusKey = "check:" + offer.id;
    checkbox.addEventListener("change", () => input.onToggle(offer.id, checkbox.checked));
    cell().append(checkbox);
    const identity = cell(), name = doc.createElement("strong");
    name.textContent = v.packageName;
    identity.className = "table-version";
    identity.append(name);
    const comparison = comparisonBadge(doc, input.comparisonMarks?.[offer.id]);
    if (comparison) identity.append(comparison);
    const link = doc.createElement("a");
    try {
      const url = new URL(offer.articleUrl);
      if (["https:", "http:"].includes(url.protocol))
        link.href = url.href;
    } catch {
    }
    link.textContent = offer.siteName + " \u2197";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    identity.append(link);
    if (isGlobalRecommendation) {
      const star = doc.createElement("span");
      const quality = t.resolution === 2160 ? "4K" : t.resolution ? `${t.resolution}p` : "globale";
      star.className = "global-recommendation-mark";
      star.textContent = `\u2605 Migliore ${quality}`;
      star.title = "Proposta automatica globale";
      identity.append(star);
    }
    const warnings = [offer.identityUncertain ? "Identit\xE0 da verificare" : "", input.ranking.duplicateOf[offer.id] ? "Stessi archivi di un\u2019altra fonte" : "", v.linkError ?? ""].filter(Boolean);
    for (const text of warnings) {
      const note = doc.createElement("span");
      note.className = "table-row-warning";
      note.textContent = text;
      identity.append(note);
    }
    const details = doc.createElement("details"), summary = doc.createElement("summary");
    summary.textContent = "Dettagli";
    details.append(summary, renderTechnicalSummary(doc, t));
    const reason = doc.createElement("p");
    reason.textContent = input.ranking.global.reasons[offer.id] ?? input.ranking.bySite[offer.siteId]?.reasons[offer.id] ?? "Scelta manuale.";
    details.append(reason);
    identity.append(details);
    cell([t.resolution ? t.resolution + "p" : "\u2014", t.codec, t.hdr, t.bitDepth ? t.bitDepth + " bit" : ""].filter(Boolean).join(" \xB7 "));
    const video = cell(rate2(videoBitrate(t)));
    if (equivalentVideoBitrate(t) !== videoBitrate(t)) {
      const eq = doc.createElement("small");
      eq.textContent = "eq. AVC " + rate2(equivalentVideoBitrate(t));
      video.append(eq);
    }
    cell(rate2(totalBitrate(t)));
    const file = cell(bytes(t.totalBytes));
    const duration = doc.createElement("small");
    duration.textContent = t.duration ? Math.floor(t.duration / 3600) + " h " + Math.floor(t.duration % 3600 / 60) + " min" : "Durata \u2014";
    file.append(duration);
    const audio = cell();
    if (!t.audio?.length)
      audio.textContent = "\u2014";
    for (const track of t.audio ?? []) {
      const line = doc.createElement("div");
      line.textContent = formatAudioTrack(track);
      audio.append(line);
    }
    const delivery = cell();
    delivery.textContent = offer.host === "available" ? "Archivi diretti \xB7 " + archiveLinkCount(offer) : linkDeliveryLabels(v).join(" \xB7 ");
    if (offer.canThank && input.onUnlock) {
      const unlock = doc.createElement("button");
      unlock.type = "button";
      unlock.className = "secondary unlock-article";
      unlock.textContent = input.unlocking === offer.id ? "Lettura\u2026" : "Ringrazia e rileggi";
      unlock.disabled = input.importing || Boolean(input.unlocking);
      unlock.title = offer.thanksHint ?? "Leggi le versioni nascoste dal sito";
      unlock.addEventListener("click", () => input.onUnlock?.(offer.id));
      delivery.append(unlock);
    }
    if (offer.host === "locked" && !offer.canThank) {
      const note = doc.createElement("small");
      note.textContent = offer.variant.collectors?.length ? "Sblocca il contenitore qui sotto" : "Link da verificare";
      delivery.append(note);
    }
    input.renderCollectors?.(delivery, offer);
    const error2 = input.unlockErrors?.[offer.id];
    if (error2) {
      const note = doc.createElement("span");
      note.className = "unlock-error";
      note.setAttribute("role", "alert");
      note.textContent = error2;
      delivery.append(note);
    }
    cell(formatArticlePublishedOn(offer.snapshot.articlePublishedOn));
    body.append(tr);
  }
  wrap.append(table);
  target.replaceChildren(wrap);
  const statuses = (input.statusSites ?? input.sites).filter((site) => site.status !== "complete" || site.message || site.truncated);
  if (statuses.length) {
    const p = doc.createElement("p");
    p.className = "muted small";
    p.textContent = statuses.map((site) => site.siteName + " \xB7 " + site.status + (site.message ? " \xB7 " + site.message : "") + (site.truncated ? " \xB7 Risultati parziali: raggiunto il limite di ricerca." : "")).join(" | ");
    target.append(p);
  }
}

// src/search/views/table-state.ts
function captureTableState(target, previous) {
  const old = previous, wrap = target.querySelector(".comparison-table-wrap");
  const opened = new Set(old?.opened ?? []);
  for (const row of target.querySelectorAll("[data-offer-id]")) {
    const id = row.dataset.offerId;
    if (row.querySelector("details")?.open)
      opened.add(id);
    else
      opened.delete(id);
  }
  return { top: wrap?.scrollTop ?? old?.top ?? 0, left: wrap?.scrollLeft ?? old?.left ?? 0, opened: [...opened] };
}
function restoreTableState(target, value2) {
  const state2 = value2;
  if (!state2)
    return;
  for (const row of target.querySelectorAll("[data-offer-id]")) {
    const details = row.querySelector("details");
    if (details)
      details.open = state2.opened.includes(row.dataset.offerId);
  }
  const wrap = target.querySelector(".comparison-table-wrap");
  if (wrap) {
    wrap.scrollTop = state2.top;
    wrap.scrollLeft = state2.left;
  }
}

// src/search/views/registry.ts
var resultRenderers = {
  cards: { label: "Card", render: renderCards, grouping: true, sorting: false },
  table: { label: "Tabella", render: renderTable, grouping: false, sorting: true, capture: captureTableState, restore: restoreTableState }
};

// src/search/display.config.json
var display_config_default = {
  storageKey: "jspider.globalSearch.display",
  defaultRenderer: "cards",
  defaultResolutions: [
    "4k",
    "1080"
  ],
  resolutions: [
    "4k",
    "1080",
    "720",
    "sd"
  ]
};

// src/search/display.ts
function normalizeDisplay(value2) {
  const data = value2 && typeof value2 === "object" ? value2 : {};
  return {
    renderer: typeof data.renderer === "string" && Object.hasOwn(resultRenderers, data.renderer) ? data.renderer : display_config_default.defaultRenderer,
    resolutions: Array.isArray(data.resolutions) ? [...new Set(data.resolutions.filter((item) => display_config_default.resolutions.includes(item)))] : display_config_default.defaultResolutions,
    sort: data.sort && Object.hasOwn(tableSortFields, data.sort.field) && ["ascending", "descending"].includes(data.sort.direction) ? data.sort : { field: "recommendation", direction: "ascending" }
  };
}
function filterDisplayOffers(offers, display2) {
  return offers.filter((offer) => {
    const resolution = offer.variant.technical.resolution;
    const group = !resolution ? null : resolution >= 2160 ? "4k" : resolution === 1080 ? "1080" : resolution === 720 ? "720" : resolution <= 576 ? "sd" : null;
    return group === null || display2.resolutions.includes(group);
  });
}

// src/search/season-input.ts
function parseSearchSeason(value2) {
  const text = value2.trim();
  if (!text) return void 0;
  const match = text.match(/^s?(\d+)$/i);
  const season2 = match ? Number(match[1]) : NaN;
  if (!Number.isSafeInteger(season2) || season2 < 1) throw new Error("Verifica la stagione: inserisci S01 oppure 1, o lascia vuoto per tutte.");
  return season2;
}

// src/search/query-form.ts
function readSearchQuery(root, confirmed) {
  if (!confirmed) throw new Error("Convalida prima il titolo nella fase 1.");
  const field = (id) => root.getElementById(id);
  const season2 = parseSearchSeason(field("season").value);
  const limit2 = Number(field("limit").value) || 0;
  if (!Number.isFinite(limit2) || limit2 < 0 || !field("limit").reportValidity()) throw new Error("Verifica il limite bitrate.");
  const { title: title2, year: year2, mediaKind: mediaKind2, tmdbId, imdbId } = confirmed;
  const siteField = root.getElementById("sites-search-query");
  const searchText = siteField ? siteField.value.trim() || [title2, year2].filter(Boolean).join(" ") : void 0;
  return { title: title2, year: year2, ...searchText ? { searchText } : {}, mediaKind: mediaKind2, ...tmdbId !== void 0 ? { tmdbId } : {}, ...imdbId ? { imdbId } : {}, profile: field("profile").value, limitMbps: limit2, ...season2 !== void 0 ? { season: season2 } : {} };
}

// src/amule/config.json
var config_default5 = {
  timeoutMs: 2e4,
  searchType: "all",
  loginPath: "/api/v1/auth/login",
  webUiHash: "/search",
  channel: "jspider.amule.webui",
  scriptId: "jspider-amule-webui",
  scriptFile: "amule-webui.js",
  bridgeTimeoutMs: 3e4,
  pollMs: 25,
  refreshParameter: "_jspider",
  maxQueryLength: 256,
  selectors: {
    form: "form.search-form",
    query: 'input[name="query"]',
    type: 'select[name="search_type"]',
    tab: '[role="tab"]',
    selectedTab: '[role="tab"][aria-selected="true"]',
    login: "#login-password"
  }
};

// src/amule/client.ts
var AmuleError = class extends Error {
};
function normalizeAmuleBaseUrl(value2) {
  let url;
  try {
    url = new URL(value2.trim());
  } catch {
    throw new Error("URL base aMule non valido.");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.protocol === "http:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("URL base aMule non valido: usa HTTPS oppure HTTP su localhost.");
  return url.href.replace(/\/+$/, "");
}
var AmuleClient = class {
  constructor(base, password, fetcher = (request) => fetch(request), timeoutMs = config_default5.timeoutMs) {
    this.password = password;
    this.fetcher = fetcher;
    this.timeoutMs = timeoutMs;
    this.base = normalizeAmuleBaseUrl(base);
    if (!password || /^(?:INSERISCI_|YOUR_|REPLACE_)/i.test(password)) throw new Error("Password aMule non configurata nelle impostazioni.");
    const ui = new URL(this.base + "/");
    ui.hash = config_default5.webUiHash;
    this.webUiUrl = ui.href;
  }
  password;
  fetcher;
  timeoutMs;
  webUiUrl;
  base;
  login;
  async connect(signal) {
    if (!this.login) this.login = (async () => {
      const data = await this.request(config_default5.loginPath, { password: this.password }, signal);
      if (data.role === "guest") throw new AmuleError("La password aMule consente sola lettura: per cercare serve l\u2019accesso admin.");
      if (data.role !== "admin") throw new AmuleError("aMule: risposta di accesso non valida.");
    })().finally(() => {
      this.login = void 0;
    });
    await this.login;
  }
  async request(path, body, signal) {
    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) controller.abort();
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    try {
      const response = await this.fetcher(new Request(this.base + path, { method: "POST", credentials: "include", redirect: "error", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: controller.signal }));
      if (response.status === 401 || response.status === 403) {
        throw new AmuleError("Password aMule non valida o non autorizzata.");
      }
      if (response.status === 429) throw new AmuleError("aMule ha limitato le richieste: attendi prima di riprovare.");
      if (!response.ok) throw new AmuleError("aMule: HTTP " + response.status + ".");
      let value2;
      try {
        value2 = await response.json();
      } catch {
        throw new AmuleError("aMule: risposta JSON non valida.");
      }
      if (!value2 || typeof value2 !== "object" || Array.isArray(value2)) throw new AmuleError("aMule: risposta non valida.");
      return value2;
    } catch (reason) {
      if (reason instanceof AmuleError) throw reason;
      if (signal?.aborted) throw new DOMException("Operazione aMule interrotta.", "AbortError");
      throw new AmuleError(timedOut ? "Accesso aMule scaduto: verifica il server." : "aMule non raggiungibile. Verifica URL e collegamento.");
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abort);
    }
  }
};

// src/amule/frame-bridge.ts
function createAmuleFrameBridge(frame, base, nonce) {
  const owner = frame.ownerDocument.defaultView, origin4 = new URL(base).origin;
  let isReady = false, closed = false;
  const waiting = /* @__PURE__ */ new Set();
  const requests = /* @__PURE__ */ new Map();
  const message2 = (event) => {
    if (event.origin !== origin4 || event.source !== frame.contentWindow || event.data?.channel !== config_default5.channel || event.data.nonce !== nonce) return;
    if (event.data.type === "ready") {
      isReady = true;
      for (const waiter of waiting) waiter.resolve();
      waiting.clear();
    }
    if (event.data.type === "result" && typeof event.data.id === "string") {
      const task = requests.get(event.data.id);
      if (!task) return;
      requests.delete(event.data.id);
      if (event.data.ok === true) task.resolve();
      else task.reject(new Error(typeof event.data.error === "string" ? event.data.error : "Ricerca aMule non verificata. Controlla la WebUI prima di ripetere."));
    }
  };
  owner.addEventListener("message", message2);
  const ready = async () => {
    if (closed) throw new Error("WebUI aMule chiusa.");
    if (!isReady) await new Promise((resolve, reject) => waiting.add({ resolve, reject }));
  };
  const search = async (query) => {
    await ready();
    if (closed) throw new Error("WebUI aMule chiusa.");
    const id = crypto.randomUUID();
    await new Promise((resolve, reject) => {
      requests.set(id, { resolve, reject });
      frame.contentWindow.postMessage({ channel: config_default5.channel, nonce, type: "search", id, query }, origin4);
    });
  };
  return { ready, search, dispose() {
    closed = true;
    owner.removeEventListener("message", message2);
    const error2 = new Error("Collegamento WebUI aMule terminato.");
    for (const task of [...waiting, ...requests.values()]) task.reject(error2);
    waiting.clear();
    requests.clear();
  } };
}

// src/amule/embed.ts
async function prepareAmuleWebUi(base, scripting = chrome.scripting) {
  const url = new URL(normalizeAmuleBaseUrl(base)), match = url.protocol + "//" + url.hostname + "/*";
  const [existing] = await scripting.getRegisteredContentScripts({ ids: [config_default5.scriptId] });
  if (existing?.matches?.length === 1 && existing.matches[0] === match && existing.js?.[0] === config_default5.scriptFile) return;
  if (existing) await scripting.unregisterContentScripts({ ids: [config_default5.scriptId] });
  await scripting.registerContentScripts([{ id: config_default5.scriptId, matches: [match], js: [config_default5.scriptFile], allFrames: true, runAt: "document_idle", persistAcrossSessions: false }]);
}
async function openAmuleFrame(frame, base, query, signal) {
  const initial = new URL(base);
  await prepareAmuleWebUi(initial.origin + initial.pathname);
  if (signal.aborted) throw new DOMException("Interrotto", "AbortError");
  const nonce = crypto.randomUUID();
  const bridge = createAmuleFrameBridge(frame, base, nonce);
  let timer2;
  let abort;
  try {
    const url = new URL(base);
    url.searchParams.set(config_default5.refreshParameter, nonce);
    frame.hidden = false;
    frame.src = url.href;
    await Promise.race([
      query === null ? bridge.ready() : bridge.search(query),
      new Promise((_, reject) => {
        timer2 = setTimeout(() => reject(new Error("WebUI aMule non pronta o ricerca non verificata. Controlla il riquadro prima di ripetere la ricerca.")), config_default5.bridgeTimeoutMs);
        abort = () => reject(new DOMException("Interrotto", "AbortError"));
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) abort();
      })
    ]);
  } finally {
    if (timer2) clearTimeout(timer2);
    if (abort) signal.removeEventListener("abort", abort);
    bridge.dispose();
  }
}

// src/amule/query.ts
function buildAmuleQuery(input) {
  const title2 = input.title.trim();
  if (!title2 || title2.length > 200 || /[\r\n]/.test(title2)) throw new Error("Inserisci un titolo valido o risolvi prima l\u2019ID IMDb/TMDB.");
  if (input.year && !/^\d{4}$/.test(input.year)) throw new Error("Anno non valido.");
  if (input.mediaKind !== "movie" && input.mediaKind !== "tv") throw new Error("Tipo di contenuto aMule non valido.");
  if (input.season !== void 0 && (!Number.isSafeInteger(input.season) || input.season < 1)) throw new Error("Stagione non valida.");
  const manual = input.queryText?.trim();
  if (manual !== void 0 && (!manual || manual.length > 200)) throw new Error("Inserisci una ricerca aMule valida.");
  const parts = manual ? [manual] : [title2];
  if (!manual && input.year) parts.push(input.year);
  if (input.mediaKind === "tv" && input.season !== void 0) parts.push("S" + String(input.season).padStart(2, "0"));
  if (input.italianOnly) parts.push("ita");
  return { query: parts.join(" "), type: config_default5.searchType };
}

// src/amule/panel.ts
function initializeAmulePanel(root, ports) {
  const el = (id) => root.getElementById(id);
  const normal = el("search-amule"), queryInput = el("amule-search-query"), italian = el("amule-ita"), open = el("amule-open"), grant = el("amule-authorize");
  const details = el("amule-results"), frame = el("amule-frame"), caption = el("amule-query"), status2 = el("amule-status"), error2 = el("amule-error");
  let busy = false, generation2 = 0, attemptedOpen = false, controller, pending;
  let current;
  let audioTitle = "";
  function refreshAudioFilter() {
    if (!current || !frame.hasAttribute("src")) return;
    const url = new URL(frame.src);
    const nonce = url.searchParams.get(config_default5.refreshParameter);
    if (!nonce || url.origin !== new URL(current.client.webUiUrl).origin) return;
    frame.contentWindow?.postMessage({
      channel: config_default5.channel,
      nonce,
      type: "audio-md-filter",
      enabled: ports.hideMdAudio?.() ?? false,
      title: audioTitle
    }, url.origin);
  }
  function render2() {
    normal.disabled = busy;
    queryInput.disabled = busy;
    italian.disabled = busy;
    open.disabled = busy;
    grant.hidden = !pending;
  }
  function fail(reason, token) {
    if (token !== generation2) return;
    error2.textContent = reason instanceof Error ? reason.message : "Accesso aMule non riuscito.";
    error2.hidden = false;
    status2.textContent = "Operazione non riuscita";
  }
  function finish(token) {
    if (token === generation2 && !pending) {
      busy = false;
      render2();
    }
  }
  async function execute(operation) {
    if (operation.generation !== generation2) return;
    const { client, query, signal } = operation;
    status2.textContent = "Accesso aMule\u2026";
    await client.connect(signal);
    if (operation.generation !== generation2) return;
    status2.textContent = query ? "Avvio su Tutte le reti\u2026" : "Caricamento WebUI originale\u2026";
    audioTitle = query?.title ?? "";
    await (ports.showWebUi ?? openAmuleFrame)(frame, client.webUiUrl, query ? buildAmuleQuery(query).query : null, signal);
    if (operation.generation !== generation2) return;
    refreshAudioFilter();
    status2.textContent = query ? "Avviata \xB7 Tutte le reti" : "WebUI originale";
  }
  async function run(italianOnly) {
    if (busy) return;
    busy = true;
    attemptedOpen = true;
    const token = ++generation2;
    controller = new AbortController();
    pending = void 0;
    error2.hidden = true;
    details.open = true;
    status2.textContent = "Preparazione aMule\u2026";
    render2();
    try {
      const [metadata, connection] = await Promise.all([italianOnly === void 0 ? Promise.resolve(null) : ports.readQuery(), ports.loadConnection()]);
      if (token !== generation2) return;
      const manual = queryInput.value.trim();
      const query = metadata ? { ...metadata, ...manual ? { queryText: manual } : {}, italianOnly: italianOnly === true } : null;
      if (query) caption.textContent = buildAmuleQuery(query).query;
      if (!current || current.base !== connection.amuleBaseUrl || current.password !== connection.amulePassword) {
        current = { base: connection.amuleBaseUrl, password: connection.amulePassword, client: ports.createClient ? ports.createClient(connection) : new AmuleClient(connection.amuleBaseUrl, connection.amulePassword) };
      }
      const operation = { generation: token, client: current.client, base: connection.amuleBaseUrl, query, signal: controller.signal };
      const allowed = await ports.hasAccess(connection.amuleBaseUrl);
      if (token !== generation2) return;
      if (!allowed) {
        pending = operation;
        status2.textContent = "Autorizzazione richiesta \xB7 premi Autorizza aMule";
        render2();
        return;
      }
      await execute(operation);
    } catch (reason) {
      fail(reason, token);
    } finally {
      finish(token);
    }
  }
  const authorize = () => {
    const operation = pending;
    if (!operation) return;
    let permission;
    try {
      permission = ports.requestAccess(operation.base);
    } catch (reason) {
      pending = void 0;
      fail(reason, operation.generation);
      finish(operation.generation);
      return;
    }
    pending = void 0;
    render2();
    void (async () => {
      try {
        if (!await permission) throw new Error("Permesso di collegamento ad aMule non concesso.");
        await execute(operation);
      } catch (reason) {
        fail(reason, operation.generation);
      } finally {
        finish(operation.generation);
      }
    })();
  };
  const search = () => {
    void run(italian.checked);
  }, openUi = () => {
    void run();
  };
  const toggle = () => {
    if (details.open && !attemptedOpen && !busy) openUi();
  };
  normal.addEventListener("click", search);
  open.addEventListener("click", openUi);
  grant.addEventListener("click", authorize);
  details.addEventListener("toggle", toggle);
  render2();
  return { refreshAudioFilter, dispose() {
    generation2++;
    controller?.abort();
    pending = void 0;
    current = void 0;
    normal.removeEventListener("click", search);
    open.removeEventListener("click", openUi);
    grant.removeEventListener("click", authorize);
    details.removeEventListener("toggle", toggle);
  } };
}

// src/amule/permissions.ts
function origin(base) {
  const url = new URL(normalizeAmuleBaseUrl(base));
  return url.protocol + "//" + url.hostname + "/*";
}
function hasAmuleAccess(base, permissions = chrome.permissions) {
  return permissions.contains({ permissions: ["scripting"], origins: [origin(base)] });
}
function requestAmuleAccess(base, permissions = chrome.permissions) {
  return permissions.request({ permissions: ["scripting"], origins: [origin(base)] });
}

// src/prowlarr/icons.ts
function prowlarrActionIcon(doc, kind, phase) {
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [name, value2] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false", class: "prowlarr-action-icon" })) svg.setAttribute(name, value2);
  const path = doc.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", phase === "pending" ? "M20 12a8 8 0 1 1-8-8" : phase === "done" ? "m5 12 4 4L19 6" : kind === "client" ? "m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" : "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5");
  svg.append(path);
  return svg;
}

// src/prowlarr/config.json
var config_default6 = {
  searchPath: "/api/v1/search",
  timeoutMs: 18e4,
  categories: {
    movie: 2e3,
    tv: 5e3
  },
  searchType: "search",
  objectUrlLifetimeMs: 6e4
};

// src/prowlarr/local-file.ts
function prowlarrDownloadPath(value2, base) {
  if (typeof value2 !== "string" || !value2) return;
  try {
    const server = new URL(base), url = new URL(value2, base + "/");
    const prefix = server.pathname.replace(/\/+$/, "") + "/";
    if (url.origin !== server.origin || url.username || url.password || !url.pathname.startsWith(prefix) || !/^[1-9]\d*\/download$/.test(url.pathname.slice(prefix.length))) return;
    for (const name of [...url.searchParams.keys()]) if (name.toLowerCase() === "apikey") url.searchParams.delete(name);
    return url.pathname + url.search;
  } catch {
    return;
  }
}
async function downloadProwlarrFile(base, key, path, fetcher, timeoutMs) {
  const safe = prowlarrDownloadPath(path, base);
  if (!safe) throw new Error("File torrent non disponibile per questo risultato.");
  const controller = new AbortController(), timer2 = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(new Request(new URL(safe, base), {
      method: "GET",
      headers: { "X-Api-Key": key.trim() },
      signal: controller.signal,
      redirect: "error"
    }));
    if (response.status === 401 || response.status === 403) throw new Error("API key Prowlarr non valida o non autorizzata.");
    if (!response.ok) throw new Error("Download Prowlarr non riuscito (HTTP " + response.status + ").");
    const bytes2 = new Uint8Array(await response.arrayBuffer());
    if (bytes2.length < 2 || bytes2[0] !== 100 || bytes2[bytes2.length - 1] !== 101) throw new Error("Prowlarr non ha restituito un file torrent valido.");
    return new Blob([bytes2], { type: "application/x-bittorrent" });
  } catch (cause) {
    if (cause instanceof Error && /^(?:API key Prowlarr|Download Prowlarr|Prowlarr non ha restituito)/.test(cause.message)) throw cause;
    throw new Error(controller.signal.aborted ? "Download Prowlarr scaduto. Puoi riprovare." : "File torrent non recuperabile. Verifica Prowlarr o ripeti la ricerca.");
  } finally {
    clearTimeout(timer2);
  }
}
function saveProwlarrFile(blob, title2, doc) {
  const url = URL.createObjectURL(blob), anchor = doc.createElement("a");
  anchor.href = url;
  anchor.download = title2.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/\.torrent$/i, "").slice(0, 180).replace(/[. ]+$/, "") + ".torrent";
  anchor.hidden = true;
  doc.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), config_default6.objectUrlLifetimeMs);
  }
}

// src/prowlarr/downloads.ts
function createProwlarrDownloads(changed) {
  const states = /* @__PURE__ */ new Map();
  let connection;
  return {
    configure(base, actions) {
      connection = { base: base.replace(/\/+$/, ""), actions };
    },
    clear() {
      connection = void 0;
    },
    render(item, doc) {
      const cell = doc.createElement("td"), context = connection;
      cell.className = "prowlarr-download";
      const actions = doc.createElement("div");
      actions.className = "prowlarr-row-actions";
      cell.append(actions);
      for (const mode of ["client", "file"]) {
        const key = JSON.stringify([context?.base, mode, item.grab?.indexerId, item.grab?.guid, mode === "file" ? item.downloadPath : ""]);
        const state2 = states.get(key), available = mode === "client" ? Boolean(item.grab) : Boolean(item.downloadPath);
        const button = doc.createElement("button"), message2 = doc.createElement("span");
        button.className = mode === "client" ? "prowlarr-grab" : "prowlarr-file secondary";
        button.type = "button";
        button.textContent = state2?.phase === "pending" ? mode === "client" ? "Invio\u2026" : "Download\u2026" : mode === "client" && state2?.phase === "done" ? "Inviato al client" : mode === "client" ? "Invia al client" : "Scarica .torrent";
        button.disabled = !context || !available || state2?.phase === "pending" || mode === "client" && state2?.phase === "done";
        button.title = !available ? mode === "client" ? "Identificativo non disponibile. Ripeti la ricerca." : "File torrent non disponibile per questo risultato." : mode === "client" ? "Invia al client configurato in Prowlarr" : "Salva il file .torrent sul PC, senza inviarlo al client";
        const label = doc.createElement("span");
        label.className = "visually-hidden";
        label.textContent = button.textContent;
        button.replaceChildren(prowlarrActionIcon(doc, mode, state2?.phase), label);
        button.classList.toggle("is-pending", state2?.phase === "pending");
        if (state2?.phase === "pending" || state2?.phase === "done") button.title = (mode === "file" && state2.phase === "done" ? "Download avviato. Scarica di nuovo il .torrent" : label.textContent) ?? "";
        button.setAttribute("aria-label", label.textContent + ": " + item.title);
        message2.className = "prowlarr-download-message";
        message2.setAttribute("role", "status");
        message2.textContent = state2?.message ?? "";
        message2.classList.add(state2?.phase === "error" ? "failed" : "visually-hidden");
        button.addEventListener("click", () => {
          const current = states.get(key);
          if (!context || !available || current?.phase === "pending" || mode === "client" && current?.phase === "done") return;
          states.set(key, { phase: "pending", message: "" });
          changed();
          void (async () => {
            try {
              if (mode === "client") await context.actions.send(item.grab);
              else saveProwlarrFile(await context.actions.file(item.downloadPath), item.title, doc);
              states.set(key, { phase: "done", message: mode === "file" ? "Download avviato" : "" });
            } catch (cause) {
              states.set(key, { phase: "error", message: cause instanceof Error ? cause.message : "Operazione Prowlarr non riuscita." });
            }
            changed();
          })();
        });
        actions.append(button);
        cell.append(message2);
      }
      return cell;
    }
  };
}

// src/prowlarr/query.ts
function buildProwlarrQuery(input) {
  const title2 = input.title.trim();
  const mode = input.mode ?? "text";
  if (input.mediaKind !== "movie" && input.mediaKind !== "tv")
    throw new Error("Tipo di contenuto Prowlarr non valido.");
  if (title2.length > 200)
    throw new Error("Inserisci un titolo valido.");
  if (input.year && !/^\d{4}$/.test(input.year))
    throw new Error("Anno non valido.");
  if (input.imdbId && !/^tt\d{5,12}$/.test(input.imdbId))
    throw new Error("ID IMDb non valido.");
  if (input.tmdbId !== void 0 && (!Number.isSafeInteger(input.tmdbId) || input.tmdbId < 1))
    throw new Error("ID TMDB non valido.");
  if (input.season !== void 0 && (!Number.isSafeInteger(input.season) || input.season < 1))
    throw new Error("Stagione non valida.");
  if (mode === "imdb") {
    if (!input.imdbId) throw new Error("ID IMDb non disponibile per questo contenuto.");
    const season2 = input.mediaKind === "tv" && input.season !== void 0 ? `{Season:${input.season}}` : "";
    return { query: `{ImdbId:${input.imdbId}}${season2}`, type: input.mediaKind === "movie" ? "movie" : "tvsearch", category: config_default6.categories[input.mediaKind] };
  }
  if (mode === "tmdb") {
    if (input.tmdbId === void 0) throw new Error("ID TMDB non disponibile per questo contenuto.");
    const season2 = input.mediaKind === "tv" && input.season !== void 0 ? `{Season:${input.season}}` : "";
    return { query: `{TmdbId:${input.tmdbId}}${season2}`, type: input.mediaKind === "movie" ? "movie" : "tvsearch", category: config_default6.categories[input.mediaKind] };
  }
  const manual = input.queryText?.trim();
  if (manual !== void 0 && (!manual || manual.length > 200 || /[{}]/.test(manual))) throw new Error("Inserisci una ricerca Prowlarr valida.");
  if (!manual && !title2) throw new Error("Risolvi l\u2019ID in un titolo prima di cercare su Prowlarr.");
  const parts = manual ? [manual] : [title2, ...input.year ? [input.year] : []];
  if (input.mediaKind === "tv" && input.season !== void 0)
    parts.push("S" + String(input.season).padStart(2, "0"));
  if (input.italianOnly) parts.push("ita");
  return { query: parts.join(" "), type: config_default6.searchType, category: config_default6.categories[input.mediaKind] };
}

// src/prowlarr/sorting.ts
var collator = new Intl.Collator("it", { numeric: true, sensitivity: "base" });
function value(row, column) {
  if (column === "publishDate") {
    const timestamp = Date.parse(row.publishDate);
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  const result = row[column];
  return result === "" ? null : result;
}
function sortProwlarrResults(rows, order) {
  const sorted = [...rows];
  if (!order) return sorted;
  const direction = order.direction === "ascending" ? 1 : -1;
  return sorted.sort((a, b) => {
    const left = value(a, order.column), right = value(b, order.column);
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    return direction * (typeof left === "number" && typeof right === "number" ? left - right : collator.compare(String(left), String(right)));
  });
}
function initializeProwlarrSorting(root, onChange) {
  let order = null;
  const buttons = [...root.querySelectorAll("[data-prowlarr-sort]")];
  function update() {
    for (const button of buttons) {
      const active = order?.column === button.dataset.prowlarrSort;
      button.closest("th")?.setAttribute("aria-sort", active ? order.direction : "none");
      const indicator = button.querySelector("[data-sort-indicator]");
      if (indicator) indicator.textContent = active ? order.direction === "ascending" ? "\u2191" : "\u2193" : "\u2195";
      const next = active && order.direction === "ascending" ? "decrescente" : "crescente";
      button.setAttribute("aria-label", "Ordina per " + button.querySelector(".sort-label")?.textContent + " in ordine " + next);
    }
  }
  const click = (event) => {
    const column = event.currentTarget.dataset.prowlarrSort;
    order = { column, direction: order?.column === column && order.direction === "ascending" ? "descending" : "ascending" };
    update();
    onChange();
  };
  for (const button of buttons) button.addEventListener("click", click);
  update();
  return {
    get order() {
      return order;
    },
    reset() {
      order = null;
      update();
    },
    dispose() {
      for (const button of buttons) button.removeEventListener("click", click);
    }
  };
}

// src/prowlarr/grab.ts
var uncertain = "Esito non verificabile: controlla il client Prowlarr prima di riprovare.";
async function grabProwlarrRelease(base, key, reference, fetcher, timeoutMs) {
  if (!reference.guid?.trim() || !Number.isSafeInteger(reference.indexerId) || reference.indexerId <= 0)
    throw new Error("Prowlarr: identificativo del risultato mancante. Ripeti la ricerca.");
  const controller = new AbortController(), timer2 = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response;
    try {
      response = await fetcher(new Request(base + config_default6.searchPath, {
        method: "POST",
        headers: { "X-Api-Key": key.trim(), "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ guid: reference.guid, indexerId: reference.indexerId }),
        signal: controller.signal,
        redirect: "error"
      }));
    } catch {
      throw new Error(uncertain);
    }
    if (response.status === 401 || response.status === 403) throw new Error("API key Prowlarr non valida o non autorizzata.");
    if (response.status === 404) throw new Error("Risultato Prowlarr scaduto. Ripeti la ricerca.");
    if (response.status === 409) throw new Error("Invio rifiutato da Prowlarr: verifica il client e la disponibilit\xE0 del risultato.");
    if (!response.ok) throw new Error("Invio Prowlarr non riuscito (HTTP " + response.status + "). Verifica il client configurato.");
  } finally {
    clearTimeout(timer2);
  }
}

// src/prowlarr/client.ts
function normalizeProwlarrBaseUrl(value2) {
  let url;
  try {
    url = new URL(value2.trim());
  } catch {
    throw new Error("URL base Prowlarr non valido.");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw new Error("URL base Prowlarr non valido.");
  return url.href.replace(/\/+$/, "");
}
function infoUrl(value2, key) {
  if (typeof value2 !== "string" || value2.includes(key) || value2.includes(encodeURIComponent(key)))
    return "";
  try {
    const url = new URL(value2);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}
function releases(value2, key, base) {
  if (!Array.isArray(value2))
    throw new Error("Prowlarr: risposta non valida.");
  return value2.map((item) => {
    if (!item || typeof item !== "object" || typeof item.title !== "string" || !item.title.trim())
      throw new Error("Prowlarr: risposta non valida.");
    const number = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
    const grab = typeof item.guid === "string" && item.guid.trim() && Number.isSafeInteger(item.indexerId) && item.indexerId > 0 ? { guid: item.guid, indexerId: item.indexerId } : void 0;
    const downloadPath = item.protocol === "usenet" ? void 0 : prowlarrDownloadPath(item.downloadUrl, base);
    return {
      ...downloadPath ? { downloadPath } : {},
      ...grab ? { grab } : {},
      title: item.title,
      indexer: typeof item.indexer === "string" ? item.indexer : "Indexer sconosciuto",
      size: number(item.size),
      seeders: number(item.seeders),
      publishDate: typeof item.publishDate === "string" && Number.isFinite(Date.parse(item.publishDate)) ? item.publishDate : "",
      infoUrl: infoUrl(item.infoUrl, key)
    };
  });
}
var ProwlarrClient = class {
  constructor(base, key, fetcher = (request) => fetch(request), timeoutMs = config_default6.timeoutMs) {
    this.key = key;
    this.fetcher = fetcher;
    this.timeoutMs = timeoutMs;
    this.base = normalizeProwlarrBaseUrl(base);
    if (!key.trim() || /^(?:INSERISCI_|YOUR_|REPLACE_)/i.test(key))
      throw new Error("API key Prowlarr non configurata.");
  }
  key;
  fetcher;
  timeoutMs;
  base;
  downloadFile(path) {
    return downloadProwlarrFile(this.base, this.key, path, this.fetcher, this.timeoutMs);
  }
  grab(reference) {
    return grabProwlarrRelease(this.base, this.key, reference, this.fetcher, this.timeoutMs);
  }
  async search(input, signal) {
    const query = buildProwlarrQuery(input), url = new URL(this.base + config_default6.searchPath);
    url.searchParams.set("query", query.query);
    url.searchParams.set("type", query.type);
    url.searchParams.set("categories", String(query.category));
    const timeout = new AbortController(), timer2 = setTimeout(() => timeout.abort(), this.timeoutMs);
    const combined = signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal;
    try {
      const response = await this.fetcher(new Request(url, { method: "GET", headers: { "X-Api-Key": this.key.trim(), Accept: "application/json" }, signal: combined, redirect: "error" }));
      if (response.status === 401 || response.status === 403)
        throw new Error("API key Prowlarr non valida o non autorizzata.");
      if (!response.ok)
        throw new Error("Ricerca Prowlarr non riuscita (HTTP " + response.status + ").");
      let value2;
      try {
        value2 = await response.json();
      } catch {
        throw new Error("Prowlarr: risposta JSON non valida.");
      }
      const found = releases(value2, this.key.trim(), this.base);
      return input.italianOnly && input.mode && input.mode !== "text" ? found.filter((item) => /(?:^|[\s._-])ITA(?:$|[\s._-])/i.test(item.title)) : found;
    } catch (reason) {
      if (signal?.aborted)
        throw new DOMException("Ricerca Prowlarr interrotta.", "AbortError");
      if (timeout.signal.aborted)
        throw new Error("Prowlarr non ha risposto entro il tempo previsto.");
      if (reason instanceof Error && /^(?:API key Prowlarr|Ricerca Prowlarr non riuscita|Prowlarr: risposta)/.test(reason.message))
        throw reason;
      throw new Error("Server Prowlarr non raggiungibile.");
    } finally {
      clearTimeout(timer2);
    }
  }
};

// src/prowlarr/results.ts
function filterProwlarrResults(rows, value2) {
  const filter = value2.trim().toLocaleLowerCase();
  return rows.filter((row) => row.title.toLocaleLowerCase().includes(filter));
}
function size(value2) {
  if (value2 === null)
    return "\u2014";
  if (value2 >= 1024 ** 3)
    return (value2 / 1024 ** 3).toLocaleString("it-IT", { maximumFractionDigits: 2 }) + " GiB";
  return (value2 / 1024 ** 2).toLocaleString("it-IT", { maximumFractionDigits: 1 }) + " MiB";
}
function renderProwlarrResults(body, rows, action) {
  const doc = body.ownerDocument, fragment = doc.createDocumentFragment();
  for (const item of rows) {
    const tr = doc.createElement("tr"), title2 = doc.createElement("td");
    title2.className = "prowlarr-release-title";
    let url;
    try {
      url = new URL(item.infoUrl);
    } catch {
    }
    if (url && ["https:", "http:"].includes(url.protocol) && !url.username && !url.password) {
      const a = doc.createElement("a");
      a.textContent = item.title;
      a.href = url.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      title2.append(a);
    } else
      title2.textContent = item.title;
    tr.append(title2);
    for (const text of [item.indexer, size(item.size), item.seeders === null ? "\u2014" : String(item.seeders), item.publishDate ? new Date(item.publishDate).toLocaleDateString("it-IT") : "\u2014"]) {
      const td = doc.createElement("td");
      td.textContent = text;
      tr.append(td);
    }
    if (action) tr.append(action(item, doc));
    fragment.append(tr);
  }
  body.replaceChildren(fragment);
}

// src/search/audio-md.ts
var releaseMarker = /^(?:19\d{2}|20\d{2}|s\d{1,2}(?:e\d{1,3})*|\d{1,2}x\d{1,3}|(?:2160|1080|720|576|480)[pi]|[48]k|uhd|webdl|webrip|bluray|bdrip|brrip|hdtv|dvdrip|hdrip|ac3|eac3|aac|dts(?:hd)?|hevc|[xh]26[45]|av1)$/;
var languageTag = /^(?:ita|italian|eng|multi|dual)$/;
function tokens(label) {
  return label.normalize("NFKD").replace(new RegExp("\\p{M}", "gu"), "").toLowerCase().replace(/\bm\.\s*d\b/g, "md").replace(/\bweb[.\s_-]+(dl|rip)\b/g, "web$1").replace(/\be[.\s_-]+ac[.\s_-]*3\b/g, "eac3").replace(/\bac[.\s_-]+3\b/g, "ac3").match(/[\p{L}\p{N}]+/gu) ?? [];
}
function hasMdAudioTag(releaseName, title2) {
  const words = tokens(releaseName);
  if (!words.includes("md")) return false;
  const titleWords = tokens(title2);
  const hasTitle = titleWords.length > 0 && titleWords.every((word, index) => words[index] === word);
  const titleEnd = hasTitle ? titleWords.length : 0;
  const suffix = words.slice(titleEnd);
  const marker = suffix.findIndex((word, index) => (hasTitle || index > 0) && releaseMarker.test(word));
  return suffix.some((word, index) => {
    if (word !== "md") return false;
    if (marker !== -1 && index > marker) return true;
    const previous = suffix[index - 1] ?? "";
    const next = suffix[index + 1] ?? "";
    return (hasTitle || marker > index) && languageTag.test(previous) || hasTitle && (languageTag.test(next) || releaseMarker.test(next));
  });
}

// src/prowlarr/panel.ts
function initializeProwlarrPanel(root, ports) {
  const element2 = (id) => root.getElementById(id);
  const button = element2("search-prowlarr"), cancel2 = element2("cancel-prowlarr");
  const idButton = element2("search-prowlarr-id");
  const queryInput = element2("prowlarr-search-query"), idType = element2("prowlarr-id-type"), italian = element2("prowlarr-ita");
  const grant = element2("prowlarr-authorize");
  const details = element2("prowlarr-results"), filter = element2("prowlarr-filter"), clear = element2("prowlarr-clear-filter");
  const status2 = element2("prowlarr-status"), caption = element2("prowlarr-query"), error2 = element2("prowlarr-error"), empty2 = element2("prowlarr-empty");
  const body = element2("prowlarr-rows"), table = element2("prowlarr-table"), count = element2("prowlarr-count");
  let rows = [], loading = false, completed = false, generation2 = 0, controller;
  let searchTitle = "";
  let pendingAccess;
  const downloads = createProwlarrDownloads(() => render2());
  const sorting = initializeProwlarrSorting(root, () => render2());
  function render2() {
    const releases2 = ports.hideMdAudio?.() ? rows.filter((row) => !hasMdAudioTag(row.title, searchTitle)) : rows;
    const visible = sortProwlarrResults(filterProwlarrResults(releases2, filter.value), sorting.order);
    renderProwlarrResults(body, visible, downloads.render);
    count.textContent = visible.length + " / " + rows.length;
    filter.disabled = !completed;
    clear.disabled = !filter.value;
    button.disabled = loading;
    idButton.disabled = loading;
    queryInput.disabled = loading;
    idType.disabled = loading;
    italian.disabled = loading;
    cancel2.disabled = !loading;
    grant.hidden = !pendingAccess;
    table.hidden = !rows.length;
    empty2.hidden = !completed || Boolean(visible.length);
    empty2.textContent = rows.length ? "Nessun risultato corrisponde al filtro." : "Nessun risultato Prowlarr.";
    if (completed) status2.textContent = "Completata \xB7 " + rows.length + " risultati" + (visible.length !== rows.length ? " \xB7 " + visible.length + " visibili" : "");
  }
  function fail(cause, token) {
    if (token !== generation2) return;
    error2.textContent = cause instanceof Error ? cause.message : "Ricerca Prowlarr non riuscita.";
    error2.hidden = false;
    status2.textContent = "Ricerca non riuscita";
  }
  function finish(token) {
    if (token === generation2 && !pendingAccess) {
      loading = false;
      render2();
    }
  }
  async function search(context) {
    if (context.token !== generation2) return;
    status2.textContent = "Ricerca in corso sugli indexer\u2026";
    const { connection, query, signal, client } = context;
    const found = await (ports.search ? ports.search(connection, query, signal) : client.search(query, signal));
    if (context.token !== generation2) return;
    downloads.configure(connection.prowlarrBaseUrl, { send: (reference) => client.grab(reference), file: (path) => client.downloadFile(path) });
    searchTitle = query.title;
    rows = found;
    completed = true;
  }
  async function run(mode) {
    if (loading) return;
    const token = ++generation2;
    controller = new AbortController();
    const signal = controller.signal;
    loading = true;
    completed = false;
    rows = [];
    downloads.clear();
    filter.value = "";
    pendingAccess = void 0;
    sorting.reset();
    error2.hidden = true;
    details.open = true;
    caption.textContent = "";
    status2.textContent = "Preparazione ricerca\u2026";
    render2();
    try {
      const [metadata, connection] = await Promise.all([ports.readQuery(), ports.loadConnection()]);
      if (token !== generation2) return;
      const manual = queryInput.value.trim();
      const query = { ...metadata, mode, ...mode === "text" && manual ? { queryText: manual } : {}, ...italian.checked ? { italianOnly: true } : {} };
      caption.textContent = buildProwlarrQuery(query).query;
      const context = { token, signal, query, connection, client: new ProwlarrClient(connection.prowlarrBaseUrl, connection.prowlarrApiKey) };
      const allowed = await ports.hasAccess(connection.prowlarrBaseUrl);
      if (token !== generation2) return;
      if (!allowed) {
        pendingAccess = context;
        status2.textContent = "Autorizzazione richiesta \xB7 premi Autorizza e cerca";
        render2();
        return;
      }
      await search(context);
    } catch (cause) {
      fail(cause, token);
    } finally {
      finish(token);
    }
  }
  const authorize = () => {
    const context = pendingAccess;
    if (!context) return;
    let permission;
    try {
      permission = ports.requestAccess(context.connection.prowlarrBaseUrl);
    } catch (cause) {
      pendingAccess = void 0;
      fail(cause, context.token);
      finish(context.token);
      return;
    }
    pendingAccess = void 0;
    render2();
    void (async () => {
      try {
        if (!await permission) throw new Error("Permesso di collegamento a Prowlarr non concesso.");
        await search(context);
      } catch (cause) {
        fail(cause, context.token);
      } finally {
        finish(context.token);
      }
    })();
  };
  const start2 = () => {
    void run("text");
  };
  const startId = () => {
    void run(idType.value === "tmdb" ? "tmdb" : "imdb");
  };
  const cancelSearch = () => {
    generation2++;
    controller?.abort();
    pendingAccess = void 0;
    loading = false;
    status2.textContent = "Ricerca interrotta";
    render2();
  };
  const filterResults = () => render2();
  const clearFilter = () => {
    filter.value = "";
    render2();
    filter.focus();
  };
  idButton.addEventListener("click", startId);
  button.addEventListener("click", start2);
  cancel2.addEventListener("click", cancelSearch);
  grant.addEventListener("click", authorize);
  filter.addEventListener("input", filterResults);
  clear.addEventListener("click", clearFilter);
  render2();
  return { refresh: render2, dispose() {
    generation2++;
    controller?.abort();
    pendingAccess = void 0;
    sorting.dispose();
    idButton.removeEventListener("click", startId);
    button.removeEventListener("click", start2);
    cancel2.removeEventListener("click", cancelSearch);
    grant.removeEventListener("click", authorize);
    filter.removeEventListener("input", filterResults);
    clear.removeEventListener("click", clearFilter);
  } };
}

// src/prowlarr/permissions.ts
function origin2(baseUrl) {
  const url = new URL(normalizeProwlarrBaseUrl(baseUrl));
  if (url.protocol === "http:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("Per questo server Prowlarr usa HTTPS. HTTP \xE8 disponibile solo su localhost o 127.0.0.1.");
  return url.protocol + "//" + url.hostname + "/*";
}
function hasProwlarrAccess(baseUrl, permissions = chrome.permissions) {
  return permissions.contains({ origins: [origin2(baseUrl)] });
}
function requestProwlarrAccess(baseUrl, permissions = chrome.permissions) {
  return permissions.request({ origins: [origin2(baseUrl)] });
}

// src/sidebar/candidates.ts
var ratingLogos = {
  imdb: "imdb.png",
  tomatoes: "rotten-tomatoes.png",
  popcorn: "rotten-audience.png",
  metacritic: "metacritic.png",
  metacriticuser: "metacritic-user.png",
  letterboxd: "letterboxd.png",
  trakt: "trakt.png",
  rogerebert: "roger-ebert.png",
  myanimelist: "myanimelist.png",
  justwatch: "justwatch.svg"
};
function ratingLogo(source, value2) {
  const numericValue = value2 === null ? Number.NaN : Number.parseFloat(value2);
  if (source === "tomatoes" && numericValue < 60) return "rotten-tomatoes-rotten.png";
  if (source === "popcorn" && numericValue < 60) return "rotten-audience-rotten.png";
  return ratingLogos[source];
}
function ratingLink(document2, source, logoFile, sourceLabel, value2, href, title2) {
  const link = document2.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = `rating-badge rating-${source}`;
  link.title = title2;
  link.setAttribute("aria-label", title2);
  const icon = logoFile ? document2.createElement("img") : document2.createElement("span");
  icon.className = logoFile ? "rating-logo" : "rating-icon";
  if (icon instanceof HTMLImageElement) {
    icon.src = `assets/ratings/${logoFile}`;
    icon.alt = sourceLabel;
  } else {
    icon.textContent = sourceLabel;
    icon.setAttribute("aria-hidden", "true");
  }
  link.append(icon);
  if (value2) {
    const score = document2.createElement("span");
    score.className = "rating-value";
    score.textContent = value2;
    link.append(score);
  }
  return link;
}
function renderRatings(document2, candidate, enrichment) {
  const container = document2.createElement("div");
  container.className = "candidate-ratings";
  const tmdbValue = candidate.voteAverage === null ? null : candidate.voteAverage.toFixed(1);
  const tmdbTitle = tmdbValue === null ? "Apri su TMDB" : `TMDB: ${tmdbValue}${candidate.voteCount > 0 ? ` \xB7 ${new Intl.NumberFormat("it-IT").format(candidate.voteCount)} voti` : ""}`;
  container.append(ratingLink(
    document2,
    "tmdb",
    "tmdb.png",
    "TMDB",
    tmdbValue,
    candidate.url,
    tmdbTitle
  ));
  for (const rating of enrichment?.ratings ?? []) {
    const votes = rating.votes === null ? "" : ` \xB7 ${new Intl.NumberFormat("it-IT").format(rating.votes)} voti`;
    const title2 = rating.value === null ? `Apri ${rating.label}` : `${rating.label}: ${rating.value}${votes}`;
    container.append(ratingLink(
      document2,
      rating.source,
      ratingLogo(rating.source, rating.value),
      rating.label,
      rating.value,
      rating.url,
      title2
    ));
  }
  if (enrichment?.awards) {
    const awards = ratingLink(
      document2,
      "awards",
      null,
      "\u{1F3C6}",
      enrichment.awards.text,
      enrichment.awards.url,
      enrichment.awards.text
    );
    awards.classList.add("rating-awards");
    container.append(awards);
  }
  return container.childElementCount ? container : null;
}
function renderCandidateCards(container, candidates, validatedId, handlers, ratingsById = /* @__PURE__ */ new Map()) {
  const document2 = container.ownerDocument;
  container.replaceChildren();
  for (const candidate of candidates) {
    const card = document2.createElement("article");
    card.className = `candidate${validatedId === candidate.id ? " validated" : ""}`;
    const poster = candidate.poster ? document2.createElement("img") : document2.createElement("div");
    poster.className = "poster";
    if (poster instanceof HTMLImageElement) {
      poster.src = candidate.poster;
      poster.alt = "";
    } else {
      poster.textContent = "Nessuna locandina";
    }
    const artwork = document2.createElement("div");
    artwork.className = "candidate-artwork";
    artwork.append(poster);
    const genres = [...new Set((candidate.genres ?? []).map((name) => name.trim()).filter(Boolean))];
    if (genres.length) {
      const list = document2.createElement("ul");
      list.className = "candidate-genres";
      list.setAttribute("aria-label", "Generi");
      for (const name of genres) {
        const label = document2.createElement("li");
        label.textContent = name;
        list.append(label);
      }
      artwork.append(list);
    }
    const body = document2.createElement("div");
    body.className = "candidate-body";
    const title2 = document2.createElement("h3");
    title2.textContent = `${candidate.title}${candidate.year ? ` (${candidate.year})` : ""}`;
    const overview = document2.createElement("p");
    overview.className = "candidate-overview";
    overview.id = `candidate-overview-${candidate.mediaKind}-${candidate.id}`;
    overview.textContent = candidate.overview || "Trama non disponibile.";
    const overviewToggle = candidate.overview.trim().length > 160 ? document2.createElement("button") : null;
    if (overviewToggle) {
      overviewToggle.type = "button";
      overviewToggle.className = "overview-toggle";
      overviewToggle.textContent = "Leggi tutto";
      overviewToggle.setAttribute("aria-expanded", "false");
      overviewToggle.setAttribute("aria-controls", overview.id);
      overviewToggle.addEventListener("click", () => {
        const expanded = overview.classList.toggle("expanded");
        overviewToggle.textContent = expanded ? "Mostra meno" : "Leggi tutto";
        overviewToggle.setAttribute("aria-expanded", String(expanded));
      });
    }
    const actions = document2.createElement("div");
    actions.className = "candidate-actions";
    const validate = document2.createElement("button");
    validate.type = "button";
    validate.textContent = "Valida questo titolo";
    validate.addEventListener("click", () => handlers.validate(candidate));
    const fallback = document2.createElement("button");
    fallback.type = "button";
    fallback.className = "secondary candidate-fallback";
    fallback.append(
      "Usa esplicitamente titolo",
      document2.createElement("br"),
      " e anno senza TMDB ID"
    );
    fallback.disabled = !/^\d{4}$/.test(candidate.year);
    fallback.addEventListener("click", () => handlers.fallback(candidate));
    actions.append(
      validate,
      fallback
    );
    body.append(title2, overview);
    if (overviewToggle) body.append(overviewToggle);
    const ratings = renderRatings(document2, candidate, ratingsById.get(candidate.id));
    if (ratings) body.append(ratings);
    body.append(actions);
    card.append(artwork, body);
    container.append(card);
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
function parseMediaIdentifier(value2, kind) {
  const text = value2.trim();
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

// src/search/title-validation.ts
function initializeTitleValidation(root, ports) {
  const element2 = (id) => root.getElementById(id);
  const form = element2("search-form");
  const fields = { form, title: element2("title"), year: element2("year"), kind: element2("media-kind"), identifier: element2("media-id") };
  const mediaId = createMediaIdField(fields), phase = element2("title-validation"), results = element2("title-results"), status2 = element2("title-status");
  const imdb = element2("imdb-search"), tmdb = element2("tmdb-search");
  let confirmed = null, candidates = [], selected = null, ratings = /* @__PURE__ */ new Map();
  let generation2 = 0, busy = false, confirmedSignature = "", resultsSignature = "", lookupImdb = "";
  const signature = () => JSON.stringify([fields.title.value, fields.year.value, fields.kind.value, fields.identifier.value]);
  const valid = () => confirmed !== null && confirmedSignature === signature();
  function render2() {
    phase.classList.toggle("validated-phase", valid());
    imdb.disabled = busy;
    tmdb.disabled = busy;
    renderCandidateCards(results, candidates, valid() ? selected?.id ?? null : null, { validate: (c) => {
      void accept(c, false);
    }, fallback: (c) => {
      void accept(c, true);
    } }, ratings);
  }
  function invalidate() {
    generation2++;
    busy = false;
    confirmed = null;
    selected = null;
    candidates = [];
    ratings = /* @__PURE__ */ new Map();
    lookupImdb = "";
    mediaId.sync();
    status2.textContent = "Convalida il titolo per abilitare la fase 2.";
    render2();
    ports.invalidated?.();
    ports.changed();
  }
  async function accept(candidate, fallback, automatic = false) {
    if (busy && !automatic || resultsSignature !== signature() || !candidates.includes(candidate)) return;
    if (fallback && !/^\d{4}$/.test(candidate.year)) return;
    let imdbId = candidateImdbId(candidate) || ratings.get(candidate.id)?.imdbId || lookupImdb;
    if (!fallback && !imdbId) {
      const before = signature(), token = ++generation2;
      busy = true;
      status2.textContent = "Risoluzione degli ID IMDb/TMDB\u2026";
      render2();
      ports.changed();
      try {
        const result = await ports.lookup({ title: "", year: "", mediaKind: candidate.mediaKind, imdbId: "", mode: "auto", identifier: String(candidate.id) });
        if (token !== generation2 || before !== signature()) return;
        const exact = result.candidates.find((item) => item.id === candidate.id && item.mediaKind === candidate.mediaKind);
        if (exact) imdbId = candidateImdbId(exact);
      } catch {
      } finally {
        if (token === generation2) busy = false;
      }
      if (token !== generation2 || before !== signature()) return;
    }
    mediaId.apply(candidate);
    selected = candidate;
    confirmed = { title: candidate.title, year: candidate.year, mediaKind: candidate.mediaKind, ...!fallback ? { tmdbId: candidate.id, ...imdbId ? { imdbId } : {} } : {} };
    confirmedSignature = signature();
    resultsSignature = confirmedSignature;
    status2.textContent = "Convalidato: " + candidate.title + (candidate.year ? " (" + candidate.year + ")" : "") + (fallback ? " \xB7 titolo e anno" : " \xB7 TMDB " + candidate.id);
    render2();
    ports.accepted?.(candidate, fallback);
    ports.changed();
  }
  async function search(mode, autoAcceptTmdbId) {
    let input;
    try {
      input = mediaId.read(mode, ports.sourceImdbId());
    } catch (reason) {
      status2.textContent = reason instanceof Error ? reason.message : String(reason);
      return;
    }
    if (!input.identifier && (!fields.title.value.trim() || !form.reportValidity())) {
      status2.textContent = "Inserisci un titolo o un ID IMDb/TMDB.";
      return;
    }
    const before = signature(), token = ++generation2;
    confirmed = null;
    selected = null;
    candidates = [];
    ratings = /* @__PURE__ */ new Map();
    busy = true;
    status2.textContent = input.identifier ? "Ricerca dell\u2019ID in corso\u2026" : "Ricerca del titolo in corso\u2026";
    render2();
    ports.changed();
    try {
      const result = await ports.lookup(input);
      if (token !== generation2 || before !== signature()) return;
      if (!Array.isArray(result?.candidates)) throw new Error("Risposta metadati non valida. Riprova la ricerca del titolo.");
      candidates = result.candidates;
      lookupImdb = "";
      if (result.method === "imdb") lookupImdb = input.imdbId;
      if (input.identifier) {
        const parsed = parseMediaIdentifier(input.identifier, input.mediaKind);
        if (parsed.source === "imdb") lookupImdb = parsed.id;
      }
      if (input.identifier && candidates.length === 1) mediaId.apply(candidates[0]);
      resultsSignature = signature();
      status2.textContent = candidates.length ? candidates.length + " candidati trovati \xB7 convalida il titolo corretto." : "Nessun candidato trovato. Modifica titolo o anno e ripeti la ricerca.";
      const expectedSignature = resultsSignature, current = [...candidates];
      if (current.length && ports.enrich) void ports.enrich(current).then((result2) => {
        if (token !== generation2 || expectedSignature !== resultsSignature) return;
        ratings = result2;
        render2();
        ports.changed();
      }).catch(() => void 0);
      if (autoAcceptTmdbId !== void 0) {
        const exact = candidates.length === 1 && candidates[0].id === autoAcceptTmdbId && candidates[0].mediaKind === input.mediaKind ? candidates[0] : null;
        if (!exact) throw new Error("TMDB non ha confermato l\u2019identificativo Seer.");
        void accept(exact, false, true);
      }
    } catch (reason) {
      if (token === generation2) status2.textContent = reason instanceof Error ? reason.message : String(reason);
    } finally {
      if (token === generation2) {
        busy = false;
        render2();
        ports.changed();
      }
    }
  }
  const submit = (event) => {
    event.preventDefault();
    void search("title");
  };
  const fromImdb = () => {
    void search("auto");
  };
  form.addEventListener("submit", submit);
  imdb.addEventListener("click", fromImdb);
  const identityFields = [fields.title, fields.year, fields.kind, fields.identifier];
  for (const field of identityFields) field.addEventListener("input", invalidate);
  status2.textContent = "Convalida il titolo per abilitare la fase 2.";
  render2();
  return {
    get valid() {
      return valid();
    },
    identity() {
      return valid() ? { ...confirmed } : null;
    },
    sync() {
      mediaId.sync();
    },
    acceptReference(identity) {
      generation2++;
      busy = false;
      fields.title.value = identity.title;
      fields.year.value = identity.year;
      fields.kind.value = identity.mediaKind;
      fields.identifier.value = "";
      mediaId.sync();
      confirmed = { ...identity };
      confirmedSignature = signature();
      candidates = [];
      ratings = /* @__PURE__ */ new Map();
      selected = null;
      status2.textContent = "Convalidato: " + identity.title + (identity.year ? " (" + identity.year + ")" : "") + (identity.tmdbId ? " \xB7 TMDB " + identity.tmdbId : "");
      render2();
      ports.changed();
    },
    resolveTmdbReference(identity) {
      generation2++;
      busy = false;
      confirmed = null;
      selected = null;
      candidates = [];
      ratings = /* @__PURE__ */ new Map();
      lookupImdb = "";
      fields.title.value = identity.title;
      fields.year.value = identity.year;
      fields.kind.value = identity.mediaKind;
      fields.identifier.value = String(identity.tmdbId);
      mediaId.sync();
      return search("auto", identity.tmdbId);
    },
    dispose() {
      generation2++;
      form.removeEventListener("submit", submit);
      imdb.removeEventListener("click", fromImdb);
      for (const field of identityFields) field.removeEventListener("input", invalidate);
    }
  };
}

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
var labels2 = {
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
function record(value2) {
  return value2 !== null && typeof value2 === "object" && !Array.isArray(value2) ? value2 : null;
}
function relativePath(value2, prefix) {
  if (typeof value2 !== "string" || !prefix.test(value2) || value2.includes("..") || value2.includes("\\")) return null;
  return value2;
}
function finiteValue(value2) {
  return typeof value2 === "number" && Number.isFinite(value2) && value2 >= 0 ? value2 : null;
}
function textValue(value2) {
  return Number.isInteger(value2) ? String(value2) : String(Number(value2.toFixed(1)));
}
function ratingValue(source, value2) {
  if (source === "tomatoes" || source === "popcorn" || source === "trakt") return `${textValue(value2)}%`;
  if (source === "rogerebert") return `${textValue(value2)}/4`;
  return textValue(value2);
}
function searchQuery(input) {
  return [input.title.trim(), input.year.trim()].filter(Boolean).join(" ");
}
function queryUrl(origin4, pathname, key, value2) {
  const url = new URL(pathname, origin4);
  url.searchParams.set(key, value2);
  return url.toString();
}
function providerSearchUrl(source, input) {
  const query = searchQuery(input);
  if (source === "imdb") return queryUrl("https://www.imdb.com", "/find/", "q", query) + "&s=tt";
  if (source === "tomatoes" || source === "popcorn") {
    return queryUrl("https://www.rottentomatoes.com", "/search", "search", query);
  }
  if (source === "metacritic" || source === "metacriticuser") {
    return `https://www.metacritic.com/search/${encodeURIComponent(query)}/`;
  }
  if (source === "letterboxd") return `https://letterboxd.com/search/${encodeURIComponent(query)}/`;
  if (source === "trakt") {
    return `https://trakt.tv/search/tmdb/${input.tmdbId}?id_type=${input.mediaKind === "movie" ? "movie" : "show"}`;
  }
  if (source === "rogerebert") return queryUrl("https://www.rogerebert.com", "/search", "query", query);
  if (source === "myanimelist") {
    const url = new URL("/anime.php", "https://myanimelist.net");
    url.searchParams.set("q", query);
    url.searchParams.set("cat", "anime");
    return url.toString();
  }
  return queryUrl("https://www.justwatch.com", "/it/cerca", "q", query);
}
function sourceUrl(source, item, ratings, ids, mediaKind2) {
  const imdb = typeof ids.imdb === "string" && /^tt\d+$/.test(ids.imdb) ? ids.imdb : "";
  if (source === "imdb") return imdb ? `https://www.imdb.com/title/${imdb}/` : null;
  if (source === "trakt") {
    return Number.isSafeInteger(ids.trakt) && Number(ids.trakt) > 0 ? `https://trakt.tv/${mediaKind2 === "movie" ? "movies" : "shows"}/${String(ids.trakt)}` : null;
  }
  if (source === "myanimelist") {
    return Number.isSafeInteger(ids.mal) && Number(ids.mal) > 0 ? `https://myanimelist.net/anime/${String(ids.mal)}` : null;
  }
  if (source === "tomatoes" || source === "popcorn") {
    const path = relativePath(item.url, /^\/(?:m|tv)\/[A-Za-z0-9._~/-]+$/);
    return path ? `https://www.rottentomatoes.com${path}` : null;
  }
  if (source === "letterboxd") {
    const path = relativePath(item.url, /^\/film\/[A-Za-z0-9._~/-]+$/);
    return path ? `https://letterboxd.com${path}` : null;
  }
  if (source === "metacritic" || source === "metacriticuser") {
    const ownPath = relativePath(item.url, /^\/[A-Za-z0-9._~-]+$/);
    const critic = ratings.find((rating) => rating.source === "metacritic");
    const criticPath = relativePath(critic?.url, /^\/[A-Za-z0-9._~-]+$/);
    const path = ownPath ?? criticPath;
    return path ? `https://www.metacritic.com/${mediaKind2 === "movie" ? "movie" : "tv"}${path}/` : null;
  }
  if (source === "rogerebert") {
    const slug = typeof item.url === "string" && /^[A-Za-z0-9._~-]+$/.test(item.url) ? item.url : "";
    return slug ? `https://www.rogerebert.com/reviews/${slug}` : null;
  }
  return null;
}
function normalizeMdbListMedia(value2, input) {
  const body = record(value2) ?? {};
  const ids = record(body.ids) ?? {};
  const rawRatings = Array.isArray(body.ratings) ? body.ratings.map(record).filter((item) => item !== null) : [];
  const ratings = [];
  for (const source of sourceOrder) {
    const item = rawRatings.find((candidate) => candidate.source === source) ?? {};
    const valueNumber = finiteValue(item.value);
    const url = sourceUrl(source, item, rawRatings, ids, input.mediaKind) ?? providerSearchUrl(source, input);
    const votes = Number.isSafeInteger(item.votes) && Number(item.votes) >= 0 ? Number(item.votes) : null;
    ratings.push({
      source,
      label: labels2[source],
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

// src/sidebar/controller.ts
function directImdbId(value2) {
  if (!value2) return null;
  try {
    const url = new URL(value2);
    const match = url.origin === "https://www.imdb.com" ? url.pathname.match(/^\/title\/(tt\d+)\/?$/) : null;
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}
async function loadCandidateEnrichments(candidates, configured, lookup, justWatchLookup = async () => null, omdbConfigured = false, omdbAwardsLookup = async () => null) {
  const enrichments = /* @__PURE__ */ new Map();
  await Promise.all(candidates.map(async (candidate) => {
    const input = {
      tmdbId: candidate.id,
      mediaKind: candidate.mediaKind,
      title: candidate.title,
      year: candidate.year
    };
    let enrichment = normalizeMdbListMedia({}, input);
    if (configured) try {
      const loaded = await lookup(input);
      const fallback = enrichment;
      const bySource = new Map(fallback.ratings.map((rating) => [rating.source, rating]));
      for (const rating of loaded.ratings) bySource.set(rating.source, rating);
      enrichment = {
        ratings: fallback.ratings.map((rating) => bySource.get(rating.source) ?? rating),
        awards: loaded.awards,
        imdbId: loaded.imdbId
      };
    } catch {
    }
    const imdbId = enrichment.imdbId ?? directImdbId(candidate.imdbUrl);
    if (imdbId !== enrichment.imdbId) enrichment = { ...enrichment, imdbId };
    if (omdbConfigured && !enrichment.awards && imdbId) try {
      const awards = await omdbAwardsLookup(imdbId);
      if (awards) enrichment = { ...enrichment, awards };
    } catch {
    }
    try {
      const justWatch = await justWatchLookup({ ...input, imdbId: enrichment.imdbId });
      if (justWatch) {
        enrichment = {
          ...enrichment,
          ratings: enrichment.ratings.map((rating) => rating.source === "justwatch" ? justWatch : rating)
        };
      }
    } catch {
    }
    enrichments.set(candidate.id, enrichment);
  }));
  return enrichments;
}

// src/sidebar/emby-status.ts
function led(document2, state2) {
  const node2 = document2.createElement("span");
  node2.className = `emby-led ${state2}`;
  node2.setAttribute("aria-hidden", "true");
  return node2;
}
function renderEmbyStatus(container, status2, options = {}) {
  const document2 = container.ownerDocument;
  container.replaceChildren();
  container.className = `emby-status ${status2.state}`;
  const heading = document2.createElement("strong");
  heading.className = "emby-heading";
  heading.textContent = "Libreria Emby";
  container.append(heading);
  if (status2.state === "present" && status2.series) {
    const seasons = document2.createElement("div");
    seasons.className = "emby-season-list";
    seasons.setAttribute("aria-label", "Stagioni presenti in Emby");
    for (const season2 of status2.series.seasons) {
      const button = document2.createElement("button");
      button.type = "button";
      button.className = "emby-season-button";
      button.textContent = `S${String(season2.number).padStart(2, "0")}`;
      button.title = season2.name;
      button.setAttribute("aria-pressed", String(season2.id === status2.series.selectedSeasonId));
      button.disabled = options.loadingSeasonId === season2.id;
      button.addEventListener("click", () => options.onSeasonSelect?.(season2.id));
      seasons.append(button);
    }
    container.append(seasons);
  }
  const list = document2.createElement("div");
  list.className = "emby-file-list";
  container.append(list);
  if (status2.state === "present" || status2.state === "ambiguous") {
    const selectedSeries = status2.state === "present" ? status2.series : void 0;
    const selectedSeasonId = selectedSeries?.selectedSeasonId ?? null;
    const loading = selectedSeasonId !== null && options.loadingSeasonId === selectedSeasonId;
    const message2 = selectedSeries && status2.files.length === 0 ? options.seasonError ?? (loading ? "Caricamento episodio 1\u2026" : "Episodio 1 non presente.") : null;
    const files = status2.files.length ? status2.files : message2 ? [] : ["Nome file non disponibile"];
    if (message2) {
      const row = document2.createElement("div");
      row.className = "emby-file-row";
      row.append(led(document2, options.seasonError ? "unavailable" : loading ? "checking" : "absent"), message2);
      list.append(row);
    }
    for (const file of files) {
      const row = document2.createElement("div");
      row.className = "emby-file-row";
      const name = document2.createElement("span");
      name.className = "emby-file-name";
      name.textContent = file;
      row.append(led(document2, status2.state === "present" ? "present" : "ambiguous"), name);
      list.append(row);
    }
  } else {
    const row = document2.createElement("div");
    row.className = "emby-file-row";
    row.append(led(document2, status2.state));
    if (status2.state === "idle") row.append("Valida il titolo per controllare la libreria.");
    if (status2.state === "checking") row.append("Controllo in corso\u2026");
    if (status2.state === "absent") row.append("Nessun file trovato.");
    if (status2.state === "unavailable") row.append(status2.message);
    list.append(row);
  }
  const label = document2.createElement("span");
  label.className = "emby-result-label";
  label.textContent = {
    idle: "In attesa",
    checking: "Verifica",
    present: "Presente",
    absent: "Assente",
    ambiguous: "Ambiguo",
    unavailable: "Non verificabile"
  }[status2.state];
  container.append(label);
}
var EmbyPanelController = class {
  constructor(container, loadSeason) {
    this.container = container;
    this.loadSeason = loadSeason;
  }
  container;
  loadSeason;
  status = { state: "idle" };
  cache = /* @__PURE__ */ new Map();
  revision = 0;
  setStatus(status2) {
    this.revision += 1;
    this.cache.clear();
    this.status = status2;
    if (status2.state === "present" && status2.series?.selectedSeasonId) {
      this.cache.set(status2.series.selectedSeasonId, [...status2.files]);
    }
    this.render();
  }
  async selectSeason(seasonId) {
    const current = this.status;
    if (current.state !== "present" || !current.series || !current.series.seasons.some((season2) => season2.id === seasonId)) return;
    const revision = ++this.revision;
    const cached = this.cache.get(seasonId);
    this.status = {
      ...current,
      files: cached ? [...cached] : [],
      series: { ...current.series, selectedSeasonId: seasonId }
    };
    if (cached) {
      this.render();
      return;
    }
    this.render({ loadingSeasonId: seasonId });
    try {
      const result = await this.loadSeason(current.series.seriesId, seasonId);
      if (revision !== this.revision || result.seasonId !== seasonId) return;
      this.cache.set(seasonId, [...result.files]);
      this.status = { ...this.status, files: [...result.files] };
      this.render();
    } catch (reason) {
      if (revision !== this.revision) return;
      this.render({
        seasonError: reason instanceof Error ? reason.message : "Controllo stagione Emby non riuscito."
      });
    }
  }
  render(options = {}) {
    renderEmbyStatus(this.container, this.status, {
      ...options,
      onSeasonSelect: (seasonId) => {
        void this.selectSeason(seasonId);
      }
    });
  }
};

// src/domain/follow-url.ts
var DEFAULT_FOLLOW_WEBUI_URL = "https://follow.redprimrose.mov/";

// src/ui/follow-webui.ts
function initializeFollowWebUi({ home, panel, button, frame }, loadBaseUrl, reportError) {
  button.addEventListener("click", async () => {
    if (!panel.hidden) {
      panel.hidden = true;
      frame.removeAttribute("src");
      home.hidden = false;
      button.textContent = "Apri WebUI Follow";
      return;
    }
    button.disabled = true;
    try {
      reportError("");
      frame.src = await loadBaseUrl() || DEFAULT_FOLLOW_WEBUI_URL;
      home.hidden = true;
      panel.hidden = false;
      button.textContent = "Torna a JSpider";
    } catch (reason) {
      const message2 = reason instanceof Error ? reason.message : "Configurazione non disponibile.";
      reportError(`WebUI Follow non disponibile: ${message2}`);
    } finally {
      button.disabled = false;
    }
  });
}

// src/diagnostics/page.ts
var sensitiveControl = (element2) => {
  if (element2.closest("[data-secret]")) return true;
  if (element2 instanceof HTMLInputElement && element2.type === "password") return true;
  const identity = ["id", "name", "autocomplete", "placeholder", "aria-label"].map((name) => element2.getAttribute(name) ?? "").join(" ");
  return /(?:password|passphrase|token|secret|credential|api[-_ ]?key|authorization|bearer)/i.test(identity);
};
function sanitizeDiagnosticHtml(root) {
  const copy = root.documentElement.cloneNode(true);
  copy.querySelectorAll("script").forEach((node2) => node2.remove());
  const actual = [...root.querySelectorAll("input,textarea,select")];
  const cloned = [...copy.querySelectorAll("input,textarea,select")];
  actual.forEach((control, index) => {
    const clone = cloned[index];
    if (!clone) return;
    if (sensitiveControl(control)) {
      clone.remove();
      return;
    }
    if (control instanceof HTMLInputElement && clone instanceof HTMLInputElement) {
      clone.setAttribute("value", control.value);
      clone.toggleAttribute("checked", control.checked);
    } else if (control instanceof HTMLTextAreaElement && clone instanceof HTMLTextAreaElement) {
      clone.textContent = control.value;
    } else if (control instanceof HTMLSelectElement && clone instanceof HTMLSelectElement) {
      [...clone.options].forEach((option) => option.toggleAttribute("selected", option.value === control.value));
    }
  });
  copy.querySelectorAll("[data-secret]").forEach((node2) => node2.remove());
  return "<!doctype html>\n" + copy.outerHTML;
}
function installPageDiagnostics(options, api = chrome, root = document) {
  if (!api.runtime.onMessageExternal) return;
  api.runtime.onMessageExternal.addListener((message2, sender, reply) => {
    if (!options.actions.includes(String(message2?.action ?? ""))) return void 0;
    void (async () => {
      const url = new URL(root.location.href);
      if (url.protocol !== "chrome-extension:" || url.hostname !== api.runtime.id || url.pathname !== options.path) {
        throw new Error("diagnostic_page_not_allowed");
      }
      if (!sender.id || !/^[a-p]{32}$/.test(sender.id)) throw new Error("bridge_not_authorized");
      const response = await fetch(api.runtime.getURL("config.local.json"), { cache: "no-store" });
      if (!response.ok) throw new Error("bridge_not_authorized");
      const config = await response.json();
      if (config.diagnosticBridgeExtensionId !== sender.id) throw new Error("bridge_not_authorized");
      const tab = await api.tabs.getCurrent();
      if (!tab?.id || tab.id !== message2.tabId) return null;
      return options.snapshot(url.href);
    })().then(
      (data) => {
        if (data !== null) reply({ ok: true, data });
      },
      () => reply({ ok: false, error: { message: options.error } })
    );
    return true;
  });
}

// src/search/diagnostics.ts
function diagnosticSnapshot(root, url, state2) {
  return {
    url,
    title: root.title,
    source: "extension-dom",
    html: sanitizeDiagnosticHtml(root),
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
  installPageDiagnostics({
    path: "/search.html",
    actions: ["jspider.page.read", "jspider.search.read"],
    snapshot: (url) => diagnosticSnapshot(root, url, getState()),
    error: "global_search_read_not_authorized_or_available"
  }, api, root);
}

// src/search/results.ts
var memories = /* @__PURE__ */ new WeakMap();
function renderSearchResults(document2, target, input) {
  const focus = document2.activeElement instanceof HTMLElement ? document2.activeElement.dataset.focusKey : void 0;
  let memory = memories.get(target);
  if (!memory || memory.identity !== input.identity) {
    memory = { identity: input.identity, states: /* @__PURE__ */ new Map() };
    memories.set(target, memory);
  } else {
    const previous = target.dataset.renderer, renderer2 = previous ? resultRenderers[previous] : void 0;
    if (previous && renderer2?.capture)
      memory.states.set(previous, renderer2.capture(target, memory.states.get(previous)));
  }
  const display2 = input.display ?? normalizeDisplay(null);
  const sites2 = input.display ? input.sites.map((site) => ({ ...site, offers: filterDisplayOffers(site.offers, display2) })) : input.sites;
  target.dataset.renderer = display2.renderer;
  const renderer = resultRenderers[display2.renderer];
  renderer.render(document2, target, { ...input, display: display2, sites: sites2, statusSites: input.statusSites ?? input.sites });
  renderer.restore?.(target, memory.states.get(display2.renderer));
  if (!sites2.some((site) => site.offers.length) && input.sites.some((site) => site.offers.length)) {
    const note = document2.createElement("p");
    note.className = "muted";
    note.textContent = "Nessuna versione con i filtri attivi.";
    target.append(note);
  }
  if (focus)
    [...target.querySelectorAll("[data-focus-key]")].find((node2) => node2.dataset.focusKey === focus)?.focus({ preventScroll: true });
}

// src/search/config.json
var config_default7 = {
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

// src/seerr/contracts.ts
var SEERR_REQUEST_FILTERS = [
  "all",
  "approved",
  "available",
  "pending",
  "processing",
  "unavailable",
  "failed",
  "deleted"
];

// src/seerr/drawer.ts
var FILTER_LABELS = {
  all: "Tutte",
  approved: "Approvate",
  available: "Disponibili",
  pending: "Da approvare",
  processing: "In elaborazione",
  unavailable: "Non disponibili",
  failed: "Fallite",
  deleted: "Eliminate"
};
var WIDTH_STORAGE_KEY = "jspider.seerrDrawerWidth";
var DEFAULT_WIDTH = 430;
var MIN_WIDTH = 320;
var MAX_WIDTH = 720;
var OPEN_HANDLE_TOP = 18;
function node(document2, tag, className) {
  const element2 = document2.createElement(tag);
  if (className) element2.className = className;
  return element2;
}
function message(cause, fallback) {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}
function initializeSeerrDrawer(root, ports) {
  const handle = node(root, "button", "seerr-handle");
  handle.type = "button";
  handle.textContent = "Seer";
  handle.setAttribute("aria-expanded", "false");
  handle.setAttribute("aria-controls", "seerr-drawer");
  const drawer = node(root, "aside", "seerr-drawer");
  drawer.id = "seerr-drawer";
  drawer.hidden = true;
  drawer.setAttribute("aria-label", "Richieste Seer");
  const header = node(root, "header", "seerr-header");
  const title2 = node(root, "h2");
  title2.textContent = "Richieste Seer";
  const close = node(root, "button", "seerr-close");
  close.type = "button";
  close.textContent = "\xD7";
  close.title = "Chiudi";
  close.setAttribute("aria-label", "Chiudi Seer");
  header.append(title2, close);
  const controls = node(root, "div", "seerr-controls");
  const filterLabel = node(root, "label");
  filterLabel.textContent = "Stato richiesta";
  const filter = node(root, "select", "seerr-filter");
  filter.setAttribute("aria-label", "Stato richiesta");
  for (const value2 of SEERR_REQUEST_FILTERS) {
    const option = node(root, "option");
    option.value = value2;
    option.textContent = FILTER_LABELS[value2];
    filter.append(option);
  }
  filter.value = "pending";
  filterLabel.append(filter);
  const refresh = node(root, "button", "seerr-refresh");
  refresh.type = "button";
  refresh.textContent = "Aggiorna";
  const authorize = node(root, "button", "seerr-authorize");
  authorize.type = "button";
  authorize.textContent = "Autorizza Seer";
  authorize.hidden = true;
  controls.append(filterLabel, refresh, authorize);
  const status2 = node(root, "p", "seerr-status");
  status2.textContent = "Preparazione\u2026";
  const error2 = node(root, "p", "seerr-error");
  error2.hidden = true;
  const cards = node(root, "div", "seerr-cards");
  const more = node(root, "button", "seerr-more");
  more.type = "button";
  more.textContent = "Carica altre";
  more.hidden = true;
  drawer.append(header, controls, status2, error2, cards, more);
  root.body.append(handle, drawer);
  let connection;
  let access = false;
  let disposed = false;
  let loading = false;
  let loaded = false;
  let generation2 = 0;
  let items = [];
  let total = 0;
  let nextOffset = 0;
  let drawerWidth = DEFAULT_WIDTH;
  try {
    const stored = Number(root.defaultView?.localStorage.getItem(WIDTH_STORAGE_KEY));
    if (Number.isFinite(stored) && stored >= MIN_WIDTH && stored <= MAX_WIDTH) drawerWidth = Math.round(stored);
  } catch {
  }
  let dragStartX = null;
  let dragStartWidth = drawerWidth;
  let dragged = false;
  let dragShield = null;
  const approving = /* @__PURE__ */ new Set();
  const approvalErrors = /* @__PURE__ */ new Map();
  const currentFilter = () => filter.value;
  const showError2 = (text) => {
    error2.textContent = text;
    error2.hidden = false;
  };
  const clearError = () => {
    error2.textContent = "";
    error2.hidden = true;
  };
  const visibleWidth = () => Math.min(drawerWidth, root.defaultView?.innerWidth || drawerWidth);
  const positionDrawer = (open) => {
    const width = visibleWidth();
    drawer.style.width = `${width}px`;
    handle.style.top = open ? `${OPEN_HANDLE_TOP}px` : "0px";
    handle.style.right = open ? `${width}px` : "0px";
    handle.style.cursor = open ? "ew-resize" : "pointer";
  };
  const persistWidth = () => {
    try {
      root.defaultView?.localStorage.setItem(WIDTH_STORAGE_KEY, String(drawerWidth));
    } catch {
    }
  };
  function render2() {
    cards.replaceChildren();
    for (const item of items) {
      const card = node(root, "article", "seerr-card");
      card.dataset.seerrRequestId = String(item.requestId);
      const itemLink = node(root, "a", "seerr-poster");
      itemLink.href = item.itemUrl;
      itemLink.target = "_blank";
      itemLink.rel = "noopener noreferrer";
      itemLink.setAttribute("aria-label", `Apri ${item.title} in Seer`);
      if (item.posterUrl) {
        const poster = node(root, "img");
        poster.src = item.posterUrl;
        poster.alt = "";
        itemLink.append(poster);
      }
      const content = node(root, "div", "seerr-card-content");
      const heading = node(root, "a", "seerr-title");
      heading.href = item.itemUrl;
      heading.target = "_blank";
      heading.rel = "noopener noreferrer";
      heading.textContent = item.year ? `${item.title} (${item.year})` : item.title;
      const state2 = node(root, "p", "seerr-state");
      state2.textContent = item.status;
      const actions = node(root, "div", "seerr-actions");
      if (item.canApprove) {
        const approve = node(root, "button", "seerr-approve");
        approve.type = "button";
        approve.textContent = approving.has(item.requestId) ? "Approvazione\u2026" : "Approva richiesta";
        approve.disabled = approving.has(item.requestId);
        approve.addEventListener("click", () => {
          void approveRequest(item);
        });
        actions.append(approve);
      }
      const search = node(root, "button", "seerr-search");
      search.type = "button";
      search.textContent = "Carica nella ricerca";
      search.addEventListener("click", () => ports.openSearch(item));
      actions.append(search);
      const cardError = node(root, "p", "seerr-card-error");
      const failure = approvalErrors.get(item.requestId);
      cardError.hidden = !failure;
      cardError.textContent = failure ?? "";
      const open = (event) => {
        event.preventDefault();
        ports.openItem(item.itemUrl);
      };
      itemLink.addEventListener("click", open);
      heading.addEventListener("click", open);
      content.append(heading, state2, actions, cardError);
      card.append(itemLink, content);
      cards.append(card);
    }
    status2.textContent = loading ? "Caricamento richieste\u2026" : items.length ? `${items.length} di ${total} richieste` : "Nessuna richiesta per questo filtro.";
    filter.disabled = loading;
    refresh.disabled = loading;
    authorize.hidden = access || !connection?.configured;
    authorize.disabled = loading;
    more.hidden = loading || !items.length || items.length >= total;
    more.disabled = loading;
  }
  async function load(skip, append) {
    if (loading || !access) return;
    const token = ++generation2;
    loading = true;
    clearError();
    render2();
    try {
      const page = await ports.list(currentFilter(), skip);
      if (disposed || token !== generation2) return;
      const merged = append ? [...items, ...page.items] : page.items;
      items = [...new Map(merged.map((item) => [item.requestId, item])).values()];
      total = page.total;
      nextOffset = page.offset + page.limit;
      loaded = true;
    } catch (cause) {
      if (token === generation2) showError2(message(cause, "Lettura richieste Seer non riuscita."));
    } finally {
      if (token === generation2) {
        loading = false;
        render2();
      }
    }
  }
  async function approveRequest(item) {
    if (approving.has(item.requestId)) return;
    approving.add(item.requestId);
    approvalErrors.delete(item.requestId);
    render2();
    try {
      await ports.approve(item.requestId);
      if (!disposed) await load(0, false);
    } catch (cause) {
      approvalErrors.set(item.requestId, message(cause, "Approvazione non riuscita."));
    } finally {
      approving.delete(item.requestId);
      if (!disposed) render2();
    }
  }
  function grantAndLoad() {
    if (!connection?.configured || !connection.baseUrl) {
      showError2("Configura URL e API key di Seer nelle impostazioni.");
      return;
    }
    if (access) {
      void load(0, false);
      return;
    }
    clearError();
    status2.textContent = "Autorizzazione Seer\u2026";
    let permission;
    try {
      permission = ports.requestAccess(connection.baseUrl);
    } catch (cause) {
      showError2(message(cause, "Permesso Seer non concesso."));
      return;
    }
    void permission.then((granted) => {
      if (disposed) return;
      if (!granted) {
        showError2("Permesso di collegamento a Seer non concesso. Riprova dalla maniglia Seer.");
        return;
      }
      access = true;
      void load(0, false);
    }).catch((cause) => showError2(message(cause, "Permesso Seer non concesso.")));
  }
  async function prepareAndLoad() {
    clearError();
    status2.textContent = "Preparazione Seer\u2026";
    try {
      if (connection?.configured && access) {
        if (loaded) render2();
        else await load(0, false);
        return;
      }
      connection ??= await ports.connection();
      if (!connection.configured || !connection.baseUrl) {
        showError2("Configura URL e API key di Seer nelle impostazioni.");
        render2();
        return;
      }
      access = await ports.hasAccess(connection.baseUrl);
      if (access) {
        if (loaded) render2();
        else await load(0, false);
      } else {
        status2.textContent = "Autorizza il collegamento a Seer.";
        render2();
      }
    } catch (cause) {
      showError2(message(cause, "Configurazione Seer non disponibile."));
      render2();
    }
  }
  const openDrawer = () => {
    if (!drawer.hidden) return;
    drawer.hidden = false;
    handle.setAttribute("aria-expanded", "true");
    close.focus();
    positionDrawer(true);
    void prepareAndLoad();
  };
  const closeDrawer = () => {
    drawer.hidden = true;
    handle.setAttribute("aria-expanded", "false");
    positionDrawer(false);
    handle.focus();
  };
  const toggleDrawer = () => {
    if (drawer.hidden) openDrawer();
    else closeDrawer();
  };
  const changeFilter = () => {
    items = [];
    total = 0;
    nextOffset = 0;
    loaded = false;
    approvalErrors.clear();
    void load(0, false);
  };
  const refreshList = () => {
    items = [];
    total = 0;
    nextOffset = 0;
    loaded = false;
    approvalErrors.clear();
    void load(0, false);
  };
  const loadMore = () => {
    void load(nextOffset, true);
  };
  const escape = (event) => {
    if (event.key === "Escape" && !drawer.hidden) closeDrawer();
  };
  const finishDrag = (persist) => {
    if (dragStartX === null) return;
    dragShield?.removeEventListener("mousemove", dragMove);
    dragShield?.removeEventListener("mouseup", dragEnd);
    dragShield?.remove();
    dragShield = null;
    root.defaultView?.removeEventListener("blur", dragBlur);
    dragStartX = null;
    if (persist && dragged) persistWidth();
  };
  const dragMove = (event) => {
    if (dragStartX === null || drawer.hidden) return;
    if ((event.buttons & 1) === 0) {
      finishDrag(true);
      return;
    }
    const delta = dragStartX - event.clientX;
    if (Math.abs(delta) > 2) dragged = true;
    drawerWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(dragStartWidth + delta)));
    positionDrawer(true);
  };
  const dragEnd = () => {
    const activate = !dragged;
    finishDrag(true);
    if (activate) closeDrawer();
  };
  const dragBlur = () => finishDrag(true);
  const startDrag = (event) => {
    if (event.button !== 0 || drawer.hidden) return;
    event.preventDefault();
    dragStartX = event.clientX;
    dragStartWidth = drawerWidth;
    dragged = false;
    dragShield?.remove();
    dragShield = node(root, "div", "seerr-drag-shield");
    dragShield.addEventListener("mousemove", dragMove);
    dragShield.addEventListener("mouseup", dragEnd);
    root.body.append(dragShield);
    root.defaultView?.addEventListener("blur", dragBlur);
  };
  handle.addEventListener("click", toggleDrawer);
  handle.addEventListener("mousedown", startDrag);
  close.addEventListener("click", closeDrawer);
  authorize.addEventListener("click", grantAndLoad);
  filter.addEventListener("change", changeFilter);
  refresh.addEventListener("click", refreshList);
  more.addEventListener("click", loadMore);
  root.addEventListener("keydown", escape);
  positionDrawer(false);
  return { dispose() {
    disposed = true;
    generation2++;
    finishDrag(false);
    handle.removeEventListener("click", toggleDrawer);
    handle.removeEventListener("mousedown", startDrag);
    close.removeEventListener("click", closeDrawer);
    authorize.removeEventListener("click", grantAndLoad);
    filter.removeEventListener("change", changeFilter);
    refresh.removeEventListener("click", refreshList);
    more.removeEventListener("click", loadMore);
    root.removeEventListener("keydown", escape);
    handle.remove();
    drawer.remove();
  } };
}

// src/seerr/client.ts
function normalizeSeerrBaseUrl(value2) {
  let url;
  try {
    url = new URL(value2.trim());
  } catch {
    throw new Error("URL base Jellyseerr non valido.");
  }
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !localHttp || url.username || url.password || url.search || url.hash || !["", "/"].includes(url.pathname)) {
    throw new Error("URL base Jellyseerr non valido.");
  }
  return url.origin;
}

// src/seerr/permissions.ts
function origin3(baseUrl) {
  const url = new URL(normalizeSeerrBaseUrl(baseUrl));
  return `${url.protocol}//${url.hostname}/*`;
}
function hasSeerrAccess(baseUrl, permissions = chrome.permissions) {
  return permissions.contains({ origins: [origin3(baseUrl)] });
}
function requestSeerrAccess(baseUrl, permissions = chrome.permissions) {
  return permissions.request({ origins: [origin3(baseUrl)] });
}

// src/seerr/search-link.ts
function buildSeerrSearchUrl(baseUrl, item) {
  const destination = new URL(baseUrl);
  if (destination.protocol !== "chrome-extension:" || !destination.pathname.endsWith("/search.html")) {
    throw new Error("Destinazione della Ricerca globale non valida.");
  }
  const title2 = item.title.trim();
  if (!title2 || title2.length > 200) throw new Error("Il titolo Seer non \xE8 valido.");
  if (!Number.isSafeInteger(item.tmdbId) || item.tmdbId <= 0) throw new Error("ID TMDB Seer non valido.");
  if (item.mediaKind !== "movie" && item.mediaKind !== "tv") throw new Error("Il tipo Seer non \xE8 valido.");
  if (item.year && !/^\d{4}$/.test(item.year)) throw new Error("L\u2019anno Seer non \xE8 valido.");
  destination.search = "";
  destination.hash = "";
  destination.searchParams.set("title", title2);
  destination.searchParams.set("year", item.year);
  destination.searchParams.set("mediaKind", item.mediaKind);
  destination.searchParams.set("tmdbId", String(item.tmdbId));
  return destination.href;
}

// src/domain/tcs-follow-sources.ts
function normalizeFollowSourceUrl(value2) {
  if (typeof value2 !== "string" || value2.length === 0 || value2.length > 8192) {
    throw new Error("URL provenienza Follow non valido.");
  }
  let url;
  try {
    url = new URL(value2);
  } catch {
    throw new Error("URL provenienza Follow non valido.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("URL provenienza Follow non valido.");
  }
  url.hash = "";
  return url.toString();
}

// src/sidebar/collector-unlock.ts
var CollectorUnlockController = class {
  constructor(dependencies) {
    this.dependencies = dependencies;
  }
  dependencies;
  entries = /* @__PURE__ */ new Map();
  completed = /* @__PURE__ */ new Map();
  polling = /* @__PURE__ */ new Map();
  key(identity, variantKey, url) {
    return JSON.stringify([identity, variantKey, url]);
  }
  stopPolling(key) {
    const timer2 = this.polling.get(key);
    if (timer2 !== void 0) clearTimeout(timer2);
    this.polling.delete(key);
  }
  synchronize(identity, selected) {
    for (const [key, result] of this.completed) if (result.identity !== identity) this.completed.delete(key);
    for (const [key, entry] of this.entries) {
      if (entry.identity === identity && selected.has(entry.variantKey)) continue;
      this.stopPolling(key);
      this.entries.delete(key);
      void this.dependencies.request(entry.provider + ".cancel", { url: entry.url }).catch(() => void 0);
    }
  }
  busy() {
    return [...this.entries.values()].some((entry) => entry.challenge.busy || entry.challenge.waiting);
  }
  resolvedDeliveryPath(identity, variantKey, submittedLinks) {
    const submitted = new Set(submittedLinks.map(normalizeArchiveUrl).filter((url) => url !== null));
    const result = [...this.completed.values()].find((candidate) => candidate.identity === identity && candidate.variantKey === variantKey && candidate.links.some((link) => submitted.has(link)));
    return result ? { ...result.path } : null;
  }
  async run(entry, action) {
    if (entry.challenge.busy || !this.dependencies.isActive(entry.identity, entry.variantKey)) return;
    const key = this.key(entry.identity, entry.variantKey, entry.url);
    this.stopPolling(key);
    entry.challenge.busy = true;
    entry.challenge.error = false;
    this.dependencies.redraw();
    try {
      const result = await this.dependencies.request(entry.provider + "." + action, { url: entry.url });
      if (this.entries.get(key) !== entry) return;
      if (!this.dependencies.isActive(entry.identity, entry.variantKey)) {
        this.stopPolling(key);
        this.entries.delete(key);
        if (result && result.state !== "ready") {
          void this.dependencies.request(entry.provider + ".cancel", { url: entry.url }).catch(() => void 0);
        }
        return;
      }
      if (result?.state === "ready") {
        const links = [...new Set(result.links.map(normalizeArchiveUrl).filter((url) => url !== null))];
        if (!links.length) throw new Error("Il contenitore non contiene link Filestore o Terabytez supportati.");
        if (typeof result.entryUrl !== "string" || typeof result.lastUnlockedUrl !== "string") {
          throw new Error("Risposta del contenitore senza provenienza riutilizzabile.");
        }
        const path = {
          type: entry.provider,
          entryUrl: normalizeFollowSourceUrl(result.entryUrl),
          lastUnlockedUrl: normalizeFollowSourceUrl(result.lastUnlockedUrl)
        };
        await this.dependencies.resolved(entry.identity, entry.variantKey, entry.url, links, path);
        this.entries.delete(key);
        this.completed.set(key, { identity: entry.identity, variantKey: entry.variantKey, provider: entry.provider, links, path });
      } else if (result?.state === "waiting" && (entry.provider === "filecrypt" || entry.provider === "keeplinks")) {
        entry.challenge.waiting = true;
        entry.challenge.message = result.message;
      } else throw new Error("Risposta del contenitore non valida.");
    } catch (error2) {
      if (this.entries.get(key) === entry) {
        Object.assign(entry.challenge, {
          message: error2 instanceof Error ? error2.message : "Sblocco non riuscito.",
          error: true,
          waiting: false
        });
      }
    } finally {
      entry.challenge.busy = false;
      this.dependencies.redraw();
      if (this.entries.get(key) === entry && entry.challenge.waiting && !entry.challenge.error && this.dependencies.isActive(entry.identity, entry.variantKey)) {
        this.polling.set(key, setTimeout(() => {
          this.polling.delete(key);
          void this.run(entry, "check");
        }, config_default.pollMs));
      }
    }
  }
  render(card, identity, variant, selected) {
    const document2 = card.ownerDocument;
    const available = new Set(variant.links ?? []);
    for (const provider of Object.keys(collectorLabels)) {
      const recovered = [...new Set([...this.completed.values()].filter((result) => result.identity === identity && result.variantKey === variant.key && result.provider === provider && result.links.every((link) => available.has(link))).flatMap((result) => result.links))];
      if (!recovered.length) continue;
      const notice = document2.createElement("p");
      notice.className = "collector-unlock-result small";
      notice.setAttribute("role", "status");
      notice.textContent = collectorLabels[provider] + " sbloccato: " + recovered.length + " link recuperat" + (recovered.length === 1 ? "o" : "i") + ". Nessun invio a JD o TaskFlow.";
      card.append(notice);
    }
    const recoveredAny = [...this.completed.values()].some((result) => result.identity === identity && result.variantKey === variant.key);
    if (this.dependencies.hasUsableDirectLinks?.(variant) && !recoveredAny) {
      for (const [key, entry] of this.entries) {
        if (entry.identity !== identity || entry.variantKey !== variant.key) continue;
        this.stopPolling(key);
        this.entries.delete(key);
        void this.dependencies.request(entry.provider + ".cancel", { url: entry.url }).catch(() => void 0);
      }
      return;
    }
    const collectors = [...new Map((variant.collectors ?? []).flatMap((value2) => {
      const collector = resolveCollector(value2);
      return collector ? [[collector.url, collector]] : [];
    })).values()];
    for (const [index, collector] of collectors.entries()) {
      const { url, id: provider, label } = collector;
      const key = this.key(identity, variant.key, url);
      const entry = this.entries.get(key);
      const box = document2.createElement("div");
      box.className = "collector-unlock";
      const title2 = document2.createElement("strong");
      title2.textContent = label + (collectors.length > 1 ? " \xB7 contenitore " + (index + 1) : "");
      box.append(title2);
      if (!entry) {
        const button = document2.createElement("button");
        button.type = "button";
        button.className = "secondary";
        const publicRead = provider === "controlc" || provider === "keepshield";
        button.textContent = (publicRead ? "Leggi " : "Sblocca ") + label;
        button.disabled = !selected || !this.dependencies.isActive(identity, variant.key);
        button.title = publicRead ? `Legge i link pubblici dalla pagina ${label}. Nessun invio a JD o TaskFlow.` : provider === "keeplinks" ? "Apre la pagina Keeplinks originale. Completa l\xEC la verifica: i link torneranno automaticamente a questa versione." : "Apre la verifica nella pagina Filecrypt. Completa il checkbox: i link torneranno automaticamente a questa versione.";
        button.addEventListener("click", () => {
          if (!this.dependencies.isActive(identity, variant.key)) return;
          const created = {
            identity,
            variantKey: variant.key,
            url,
            provider,
            challenge: { busy: false, waiting: false, message: "", error: false }
          };
          this.entries.set(key, created);
          void this.run(created, "prepare");
        });
        box.append(button);
      } else {
        const state2 = entry.challenge;
        box.setAttribute("aria-busy", String(state2.busy));
        const message2 = document2.createElement("p");
        message2.className = "small" + (state2.error ? " collector-error" : "");
        message2.setAttribute("role", "status");
        message2.textContent = state2.busy ? "Lettura " + label + " in corso\u2026" : state2.message;
        box.append(message2);
        if (state2.waiting) {
          const focus = document2.createElement("button");
          focus.type = "button";
          focus.className = "secondary";
          focus.textContent = "Apri verifica " + label;
          focus.disabled = state2.busy;
          focus.addEventListener("click", () => void this.run(entry, "focus"));
          box.append(focus);
        } else if (!state2.busy) {
          const retry = document2.createElement("button");
          retry.type = "button";
          retry.className = "secondary";
          retry.textContent = "Riprova sblocco";
          retry.addEventListener("click", () => void this.run(entry, "prepare"));
          box.append(retry);
        }
      }
      card.append(box);
    }
  }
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
var title = element("title");
var year = element("year");
var mediaKind = element("media-kind");
var season = element("season");
var profile = element("profile");
var limit = element("limit");
var identifier = element("media-id");
var sitesSearchQuery = element("sites-search-query");
var prowlarrSearchQuery = element("prowlarr-search-query");
var amuleSearchQuery = element("amule-search-query");
var hideMdAudio = element("hide-md-audio");
var sourceImdbId = "";
var start = element("start-search");
var cancel = element("cancel-search");
var reset = element("reset-selection");
var importButton = element("import-selected");
var error = element("page-error");
var sites = element("sites");
var status = element("search-status");
var sitesSpoiler = element("sites-results");
var sitesCaption = element("sites-query");
var viewControl = element("result-view");
var columnControl = element("result-columns");
var presentation = normalizePresentation(null);
try {
  presentation = normalizePresentation(JSON.parse(localStorage.getItem(presentation_config_default.storageKey) ?? "null"));
} catch {
}
viewControl.value = presentation.view;
columnControl.value = String(presentation.columns);
var rendererControl = element("result-renderer");
rendererControl.replaceChildren(...Object.entries(resultRenderers).map(([id, renderer]) => {
  const option = document.createElement("option");
  option.value = id;
  option.textContent = renderer.label;
  return option;
}));
var resolutionControls = [...document.querySelectorAll("[data-resolution]")];
var tableSort = element("table-sort-field");
for (const [id, label] of Object.entries(tableSortFields)) {
  const option = document.createElement("option");
  option.value = id;
  option.textContent = label;
  tableSort.append(option);
}
var display = normalizeDisplay(null);
try {
  display = normalizeDisplay(JSON.parse(localStorage.getItem(display_config_default.storageKey) ?? "null"));
} catch {
}
function saveDisplay() {
  try {
    localStorage.setItem(display_config_default.storageKey, JSON.stringify(display));
  } catch {
  }
  render();
}
function changeSort(field) {
  display = { ...display, sort: { field, direction: display.sort.field === field && display.sort.direction === "ascending" ? "descending" : "ascending" } };
  saveDisplay();
}
rendererControl.addEventListener("change", () => {
  display = { ...display, renderer: rendererControl.value };
  saveDisplay();
});
for (const control of resolutionControls) control.addEventListener("change", () => {
  display = { ...display, resolutions: resolutionControls.filter((item) => item.checked).map((item) => item.dataset.resolution) };
  saveDisplay();
});
tableSort.addEventListener("change", () => changeSort(tableSort.value));
element("table-sort-direction").addEventListener("click", () => changeSort(display.sort.field));
var provisionalNotice = element("provisional-notice");
var state = null;
var initialSeasonExclusions = [];
var selection = null;
var generation = 0;
var timer;
var starting = false;
var importing = false;
var interrupted = false;
var unlocking = null;
var unlockErrors = {};
var renderedSites = "";
var collectorUnlock = new CollectorUnlockController({
  request: (action, data) => background(action, data),
  redraw() {
    renderedSites = "";
    render();
  },
  isActive(identity, offerId) {
    return state?.id === identity && allOffers().some((offer) => offer.id === offerId && Boolean(offer.variant.collectors?.length));
  },
  hasUsableDirectLinks: (variant) => (variant.links ?? []).some((link) => normalizeArchiveUrl(link) !== null),
  async resolved(identity, offerId, url, links, path) {
    const result = await background("search.collector.resolve", { id: identity, offerId, url, links, path });
    if (state?.id === identity) state = result;
  }
});
var seasonFilter = new SeasonFilter(element("season-filter"), () => render());
var comparisonRoot = element("reference-comparison");
var comparisonQueue = new ComparisonQueue({
  run: (id, offerId) => background("comparison.unlock", { id, offerId }),
  onState(result) {
    state = result;
    render();
  },
  onBusy(offerId) {
    if (offerId) {
      generation++;
      clearTimeout(timer);
    }
    unlocking = offerId;
    render();
    if (!offerId) schedulePoll(generation);
  },
  onError(offerId, message2) {
    unlockErrors[offerId] = message2;
  }
});
function comparisonState() {
  if (!state?.comparison) return null;
  return { ...state, comparison: { ...state.comparison, reference: state.comparison.reference.filter(offerInScope) }, sites: scopedSites() };
}
comparisonRoot.querySelector("[data-comparison-use]").addEventListener("click", () => {
  const scoped = comparisonState();
  if (!scoped || unlocking || importing) return;
  selection = { selectedIds: analyzeComparison(scoped).suggestedIds, manuallyAdjusted: true };
  render();
});
comparisonRoot.querySelector("[data-comparison-originals]").addEventListener("click", () => {
  const scoped = comparisonState();
  if (!scoped || unlocking || importing) return;
  selection = { selectedIds: scoped.comparison.reference.filter(isOfferSelectable).map((ref) => ref.id), manuallyAdjusted: true };
  render();
});
comparisonRoot.querySelector("[data-comparison-stop]").addEventListener("click", () => {
  if (!state?.comparison) return;
  const id = state.id;
  comparisonQueue.stop();
  state.comparison.stopped = true;
  render();
  void background("comparison.stop", { id }).then((result) => {
    if (state?.id === id && !unlocking) {
      state = result;
      render();
    }
  }).catch((cause) => showError("Letture fermate in questa pagina. " + String(cause.message ?? cause)));
});
function showError(message2) {
  error.textContent = message2;
  error.hidden = !message2;
}
var globalSettings = null;
var loadGlobalSettings = () => globalSettings ??= background("settings.get", {});
var webUiError = element("webui-error");
function reportWebUiError(message2) {
  webUiError.textContent = message2;
  webUiError.hidden = !message2;
}
element("open-taskflow-webui").addEventListener("click", async () => {
  reportWebUiError("");
  try {
    const settings = await background("settings.get", {});
    if (!settings.taskflowBaseUrl) throw new Error("Configura l\u2019URL TaskFlow nelle Impostazioni di JSpider.");
    await chrome.tabs.create({ url: settings.taskflowBaseUrl });
  } catch (reason) {
    reportWebUiError(reason instanceof Error ? reason.message : "Impossibile aprire la WebUI TaskFlow.");
  }
});
initializeFollowWebUi({
  home: element("search-home"),
  panel: element("follow-full-panel"),
  button: element("open-follow-webui"),
  frame: element("follow-webui-frame")
}, async () => (await background("settings.get", {})).followBaseUrl, reportWebUiError);
var embyPanel = new EmbyPanelController(
  element("global-emby-status"),
  (seriesId, seasonId) => background("emby.season", { seriesId, seasonId })
);
embyPanel.setStatus({ state: "idle" });
var embyRevision = 0;
async function checkGlobalEmby(candidate, fallback) {
  const revision = ++embyRevision;
  embyPanel.setStatus({ state: "checking" });
  try {
    const settings = await loadGlobalSettings();
    if (revision !== embyRevision) return;
    if (!settings.embyConfigured || !settings.embyBaseUrl) {
      embyPanel.setStatus({ state: "unavailable", message: "Emby non configurato in config.local.json." });
      return;
    }
    const url = new URL(settings.embyBaseUrl), originPattern = `${url.protocol}//${url.hostname}/*`;
    if (!await chrome.permissions.request({ origins: [originPattern] })) throw new Error("Permesso di collegamento a Emby non concesso.");
    const input = fallback ? { mode: "title", title: candidate.title, ...candidate.year ? { year: Number(candidate.year) } : {}, mediaKind: candidate.mediaKind } : { mode: "tmdb", tmdbId: candidate.id, mediaKind: candidate.mediaKind };
    const result = await background("emby.check", { input });
    if (revision === embyRevision) embyPanel.setStatus(result);
  } catch (reason) {
    if (revision === embyRevision) embyPanel.setStatus({ state: "unavailable", message: reason instanceof Error ? reason.message : "Controllo Emby non riuscito." });
  }
}
var titleValidation = initializeTitleValidation(document, {
  lookup: (input) => background("tmdb.search", { input }),
  enrich: async (candidates) => {
    const settings = await loadGlobalSettings();
    return loadCandidateEnrichments(
      candidates,
      settings.mdblistConfigured,
      (input) => background("mdblist.lookup", { input }),
      (input) => background("justwatch.lookup", { input }),
      settings.omdbConfigured,
      (imdbId) => background("omdb.awards", { imdbId })
    );
  },
  sourceImdbId: () => sourceImdbId,
  accepted: (candidate, fallback) => {
    void checkGlobalEmby(candidate, fallback);
  },
  invalidated: () => {
    embyRevision++;
    embyPanel.setStatus({ state: "idle" });
  },
  changed: () => render()
});
var readQuery = async () => readSearchQuery(document, titleValidation.identity());
var prowlarrPanel = initializeProwlarrPanel(document, {
  readQuery,
  hideMdAudio: () => hideMdAudio.checked,
  loadConnection: () => background("settings.get", {}),
  hasAccess: hasProwlarrAccess,
  requestAccess: requestProwlarrAccess
});
var amulePanel = initializeAmulePanel(document, {
  readQuery,
  hideMdAudio: () => hideMdAudio.checked,
  loadConnection: () => background("settings.get", {}),
  hasAccess: hasAmuleAccess,
  requestAccess: requestAmuleAccess
});
hideMdAudio.addEventListener("change", () => {
  render();
  prowlarrPanel.refresh();
  amulePanel.refreshAudioFilter();
});
var seerrDrawer = initializeSeerrDrawer(document, {
  connection: () => background("seerr.connection", {}),
  hasAccess: hasSeerrAccess,
  requestAccess: requestSeerrAccess,
  list: (filter, skip) => background("seerr.requests", { filter, skip }),
  approve: async (requestId) => {
    await background("seerr.approve", { requestId });
  },
  openItem: (url) => {
    window.open(url, "_blank", "noopener,noreferrer");
  },
  openSearch: (item) => {
    location.href = buildSeerrSearchUrl(location.href, item);
  }
});
var engineIdentityKey = "";
function prefillEngineQueries() {
  const identity = titleValidation.identity();
  if (!identity) {
    engineIdentityKey = "";
    return;
  }
  const key = JSON.stringify([identity.title, identity.year, identity.mediaKind, identity.tmdbId, identity.imdbId]);
  if (key === engineIdentityKey) return;
  const value2 = [identity.title, identity.year].filter(Boolean).join(" ");
  sitesSearchQuery.value = value2;
  prowlarrSearchQuery.value = value2;
  amuleSearchQuery.value = value2;
  engineIdentityKey = key;
}
function allOffers() {
  return state?.sites.flatMap((site) => site.offers) ?? [];
}
function offerInScope(offer) {
  if (!seasonFilter.allows(offer.variant)) return false;
  const query = state?.query;
  if (!hideMdAudio.checked || !query) return true;
  return ![offer.variant.packageName, offer.snapshot.title].some((label) => hasMdAudioTag(label, query.title));
}
function scopedOffers() {
  return allOffers().filter(offerInScope);
}
function scopedSites() {
  return state?.sites.map((site) => ({ ...site, offers: site.offers.filter(offerInScope) })) ?? [];
}
function render() {
  prefillEngineQueries();
  rendererControl.value = display.renderer;
  const renderer = resultRenderers[display.renderer];
  viewControl.disabled = !renderer.grouping;
  for (const control of resolutionControls) control.checked = display.resolutions.includes(control.dataset.resolution);
  element("table-sorting").hidden = !renderer.sorting;
  tableSort.value = display.sort.field;
  element("table-sort-direction").textContent = display.sort.direction === "ascending" ? "\u2191" : "\u2193";
  columnControl.disabled = !renderer.grouping || presentation.view === "resolution";
  columnControl.value = String(presentation.view === "resolution" ? 2 : presentation.columns);
  const all = allOffers();
  seasonFilter.update(state?.id ?? "", all.map((offer) => offer.variant), importing || Boolean(unlocking));
  const filteredSites = scopedSites();
  const offers = filteredSites.flatMap((site) => site.offers);
  const scopedComparison = comparisonState();
  const comparison = scopedComparison ? analyzeComparison(scopedComparison) : null;
  const ranking = state ? rankGlobalOffers(offers, state.query) : null;
  if (ranking && comparison) ranking.global = { ...ranking.global, keys: comparison.suggestedIds };
  reset.hidden = Boolean(comparison);
  renderComparisonPanel(comparisonRoot, state, comparison, Boolean(unlocking) || importing);
  if (ranking) selection = reconcileGlobalSelection(selection, offers, ranking);
  const selected = new Set(selection?.selectedIds ?? []);
  const collectorOffers = new Set(offers.filter((offer) => offer.variant.collectors?.length).map((offer) => offer.id));
  collectorUnlock.synchronize(state?.id ?? "", collectorOffers);
  element("search-controls").disabled = !titleValidation.valid;
  element("engine-results").inert = !titleValidation.valid;
  element("engines-state").textContent = titleValidation.valid ? "Titolo convalidato. Avvia il motore desiderato con il suo pulsante." : "Convalida il titolo nella fase 1 per abilitare le ricerche.";
  start.disabled = !titleValidation.valid || starting || importing || Boolean(unlocking);
  cancel.disabled = !state || state.done || interrupted || importing || Boolean(unlocking);
  reset.disabled = !ranking || !selection?.manuallyAdjusted || importing;
  importButton.disabled = !titleValidation.valid || !selected.size || importing || starting || Boolean(unlocking);
  importButton.textContent = importing ? "Importazione in corso\u2026" : "Importa nella raccolta";
  const visibleIds = new Set(filterDisplayOffers(offers, display).map((offer) => offer.id));
  const hidden = [...selected].filter((id) => !visibleIds.has(id)).length;
  element("selection-count").textContent = `${selected.size} ${selected.size === 1 ? "versione selezionata" : "versioni selezionate"}${hidden ? " \xB7 " + hidden + " nascoste dai filtri" : ""}`;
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
    status.textContent = `${interrupted ? "Ricerca interrotta" : state.done ? "Ricerca terminata" : "Ricerca in corso"} \xB7 ${progress}`;
    element("results-title").textContent = `Risultati per ${state.query.searchText ?? state.query.title}`;
    sitesCaption.textContent = (state.query.searchText ?? state.query.title) + (state.query.season !== void 0 ? ` \xB7 S${String(state.query.season).padStart(2, "0")}` : "");
  }
  const persistedErrors = Object.fromEntries(offers.flatMap((offer) => {
    const attempt = state?.comparison?.attempts[unlockKey(offer)];
    return attempt?.status === "failed" && state && needsComparisonRead(state, offer) ? [[offer.id, attempt.error ?? "Lettura non riuscita."]] : [];
  }));
  const displayedErrors = { ...persistedErrors, ...unlockErrors };
  const visibleSites = filteredSites.filter((site) => !(site.offers.length === 0 && ["empty", "complete"].includes(site.status) && !site.truncated && !site.message));
  element("empty-results").hidden = !state?.done || interrupted || visibleSites.length > 0;
  const allFiltered = Boolean(state?.done && all.length && !offers.length);
  const noSeasons = allFiltered && !all.some((offer) => seasonFilter.allows(offer.variant));
  element("empty-results").textContent = noSeasons ? "Nessuna versione nelle stagioni selezionate." : allFiltered ? "Nessuna versione con i filtri attivi." : "Nessuna versione trovata per questa ricerca.";
  if (allFiltered) element("empty-results").hidden = false;
  const signature = JSON.stringify([comparison, filteredSites, visibleSites, selection, ranking, presentation, display, importing, unlocking, displayedErrors]);
  if (signature === renderedSites) {
    if (!unlocking && !starting && !importing) comparisonQueue.update(titleValidation.valid ? scopedComparison : null);
    return;
  }
  renderedSites = signature;
  if (ranking) renderSearchResults(document, sites, {
    ...comparison ? { comparisonMarks: comparison.marks } : {},
    identity: state?.id,
    sites: filteredSites,
    statusSites: state?.sites ?? [],
    ranking,
    selected,
    presentation,
    display,
    onSort: changeSort,
    importing,
    unlocking,
    unlockErrors: displayedErrors,
    onUnlock: unlockArticle,
    renderCollectors(container, offer) {
      collectorUnlock.render(container, state?.id ?? "", { ...offer.variant, key: offer.id }, true);
    },
    onToggle(id, checked) {
      selection = setOfferSelected(selection ?? { selectedIds: [], manuallyAdjusted: false }, scopedOffers(), id, checked);
      render();
    }
  });
  else sites.replaceChildren();
  if (!unlocking && !starting && !importing) comparisonQueue.update(titleValidation.valid ? scopedComparison : null);
}
async function unlockArticle(offerId) {
  if (!titleValidation.valid || !state || unlocking || importing || starting) return;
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
  if (!state || state.done && !Object.values(state.comparison?.attempts ?? {}).some((attempt) => attempt.status === "running") || interrupted || unlocking || token !== generation) return;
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
  }, config_default7.pollIntervalMs);
}
start.addEventListener("click", async () => {
  if (!titleValidation.valid || importing || unlocking || starting) return;
  let query;
  try {
    query = readSearchQuery(document, titleValidation.identity());
  } catch (cause) {
    sitesSpoiler.open = true;
    showError(cause instanceof Error ? cause.message : String(cause));
    return;
  }
  const oldId = state && (!state.done || state.comparison) ? state.id : null;
  comparisonQueue.dispose();
  const inheritedExclusions = initialSeasonExclusions;
  initialSeasonExclusions = [];
  const destination = new URL(location.href);
  if (destination.searchParams.has("comparison") || state) {
    destination.searchParams.delete("comparison");
    destination.searchParams.delete("seasonExclusions");
    history.replaceState(null, "", destination.pathname + destination.search);
  }
  const token = ++generation;
  clearTimeout(timer);
  state = null;
  selection = null;
  unlockErrors = {};
  interrupted = false;
  starting = true;
  sitesSpoiler.open = true;
  sitesCaption.textContent = query.searchText ?? query.title;
  showError("");
  render();
  status.textContent = identifier.value.trim() ? "Risoluzione ID IMDb / TMDB\u2026" : "Avvio ricerca\u2026";
  if (oldId) void background("search.cancel", { id: oldId }).catch(() => void 0);
  try {
    if (token !== generation) return;
    sitesCaption.textContent = query.searchText ?? query.title;
    const result = await background("search.start", { query });
    if (token !== generation) {
      void background("search.cancel", { id: result.id }).catch(() => void 0);
      return;
    }
    seasonFilter.restore(result.id, inheritedExclusions);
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
  presentation = normalizePresentation({ view: viewControl.value, columns: presentation.view === "resolution" ? presentation.columns : Number(columnControl.value) });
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
  if (!titleValidation.valid || !state || !selection?.selectedIds.length || importing || unlocking) return;
  const id = state.id;
  const allowed = new Set(scopedOffers().map((offer) => offer.id));
  const offerIds = selection.selectedIds.filter((id2) => allowed.has(id2));
  if (!offerIds.length) return;
  const token = ++generation;
  clearTimeout(timer);
  comparisonQueue.stop();
  importing = true;
  showError("");
  render();
  try {
    const result = await background("search.import", { id, offerIds });
    const destination = new URL(result.url, location.href);
    const allowed2 = new URL(chrome.runtime.getURL("sidebar.html"));
    if (destination.protocol !== allowed2.protocol || destination.host !== allowed2.host || destination.pathname !== allowed2.pathname || !destination.searchParams.get("collection")) throw new Error("Destinazione della raccolta non valida.");
    location.href = destination.href;
  } catch (cause) {
    showError(cause instanceof Error ? cause.message : String(cause));
    importing = false;
    schedulePoll(token);
    render();
  }
});
var params = new URLSearchParams(location.search);
var validSeasonSeed = true;
try {
  initialSeasonExclusions = readSeasonExclusions(JSON.parse(params.get("seasonExclusions") ?? "[]"));
} catch {
  validSeasonSeed = false;
  showError("Filtro stagioni nel collegamento non valido. Riapri la ricerca dalla sidebar oppure avviane una nuova.");
}
title.value = params.get("title") ?? "";
year.value = params.get("year") ?? "";
mediaKind.value = params.get("mediaKind") === "tv" ? "tv" : "movie";
season.value = "";
var initialProfile = params.get("profile");
if (initialProfile && ["4k1080", "manual"].includes(initialProfile)) profile.value = initialProfile;
var initialLimit = Number(params.get("limitMbps"));
if (Number.isFinite(initialLimit) && initialLimit >= 0) limit.value = String(initialLimit);
identifier.value = params.get("identifier") ?? params.get("imdbId") ?? "";
sourceImdbId = /^tt\d{5,12}$/.test(params.get("sourceImdbId") ?? "") ? params.get("sourceImdbId") : "";
for (const field of [title, year, mediaKind, identifier]) field.addEventListener("input", () => {
  sourceImdbId = "";
});
titleValidation.sync();
var seededTmdbId = Number(params.get("tmdbId"));
var seededTitle = title.value.trim();
var seededYear = year.value.trim();
var seededKind = params.get("mediaKind");
if (params.has("tmdbId") && seededTitle && seededTitle.length <= 200 && (!seededYear || /^\d{4}$/.test(seededYear)) && (seededKind === "movie" || seededKind === "tv") && Number.isSafeInteger(seededTmdbId) && seededTmdbId > 0) {
  void titleValidation.resolveTmdbReference({ title: seededTitle, year: seededYear, mediaKind: seededKind, tmdbId: seededTmdbId });
}
window.addEventListener("pagehide", () => {
  collectorUnlock.synchronize("", /* @__PURE__ */ new Set());
  comparisonQueue.dispose();
  generation++;
  clearTimeout(timer);
  titleValidation.dispose();
  prowlarrPanel.dispose();
  amulePanel.dispose();
  seerrDrawer.dispose();
});
installSearchDiagnostics(() => state);
render();
var comparisonId = params.get("comparison");
if (!validSeasonSeed) {
  starting = false;
} else if (comparisonId) {
  const token = ++generation;
  starting = true;
  render();
  status.textContent = "Caricamento del confronto dalla sidebar\u2026";
  void background("search.get", { id: comparisonId }).then((result) => {
    if (token !== generation) return;
    if (!result?.comparison) throw new Error("Confronto scaduto: riaprilo dalla sidebar.");
    seasonFilter.restore(result.id, initialSeasonExclusions);
    initialSeasonExclusions = [];
    state = result;
    starting = false;
    const query = result.query;
    title.value = query.title;
    year.value = query.year;
    mediaKind.value = query.mediaKind;
    profile.value = query.profile;
    limit.value = String(query.limitMbps);
    sourceImdbId = query.imdbId ?? "";
    titleValidation.acceptReference(query);
    selection = { selectedIds: result.comparison.reference.filter(isOfferSelectable).map((ref) => ref.id), manuallyAdjusted: true };
    sitesSpoiler.open = true;
    render();
    schedulePoll(generation);
  }).catch((cause) => {
    if (token !== generation) return;
    starting = false;
    showError(cause.message);
    render();
  });
}
