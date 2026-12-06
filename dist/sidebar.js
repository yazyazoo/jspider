// src/domain/season-filter.ts
function seasonOf(value) {
  const season = value && typeof value === "object" ? value.season : void 0;
  return typeof season === "number" && Number.isInteger(season) && season >= 0 ? season : null;
}
function availableSeasons(items) {
  const seasons = [...new Set(items.map(seasonOf))];
  return seasons.some((season) => season !== null) ? seasons.sort((a, b) => a === null ? 1 : b === null ? -1 : a - b) : [];
}
function seasonLabel(season) {
  return season === null ? "Non identificata" : "S" + String(season).padStart(2, "0");
}
function readSeasonExclusions(value) {
  if (value === void 0) return [];
  if (!Array.isArray(value) || value.some((season) => season !== null && (typeof season !== "number" || !Number.isSafeInteger(season) || season < 0))) throw new Error("Filtro stagioni non valido.");
  return [...new Set(value)];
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
    for (const season of seasons) {
      const label = doc.createElement("label"), box = doc.createElement("input");
      box.type = "checkbox";
      box.dataset.season = season === null ? "unknown" : String(season);
      box.checked = !this.excluded.has(season);
      label.className = "season-choice";
      label.append(box, doc.createTextNode(seasonLabel(season)));
      box.addEventListener("change", () => {
        if (this.disabled) return;
        if (box.checked) this.excluded.delete(season);
        else this.excluded.add(season);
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

// src/sidebar/settings-panel.ts
function initializeSettingsPanel({ panel, opener, close, background: background2 }) {
  const root = panel.ownerDocument;
  const previousInert = /* @__PURE__ */ new Map();
  const setOpen = (open) => {
    if (open === !panel.hidden) return;
    if (open) {
      for (const node of background2) {
        previousInert.set(node, node.hasAttribute("inert"));
        node.setAttribute("inert", "");
      }
    } else {
      for (const [node, inert] of previousInert) node.toggleAttribute("inert", inert);
      previousInert.clear();
    }
    panel.hidden = !open;
    opener.setAttribute("aria-expanded", String(open));
    root.body.classList.toggle("settings-open", open);
    (open ? close : opener).focus();
  };
  const toggle = () => setOpen(panel.hidden);
  const dismiss = () => setOpen(false);
  const keydown = (event) => {
    if (panel.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      dismiss();
      return;
    }
    if (event.key !== "Tab") return;
    const controls = [...panel.querySelectorAll('button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), a[href], textarea:not([disabled])')];
    const first = controls[0], last = controls.at(-1);
    if (!first || !last) return;
    if (!panel.contains(root.activeElement) || !event.shiftKey && root.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && root.activeElement === first) {
      event.preventDefault();
      last.focus();
    }
  };
  const jump = (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-settings-jump]");
    const section = button?.dataset.settingsJump ? root.getElementById(button.dataset.settingsJump) : null;
    if (!section || !panel.contains(section)) return;
    section.scrollIntoView?.({ behavior: "smooth", block: "start" });
    section.querySelector("h3")?.focus({ preventScroll: true });
  };
  opener.addEventListener("click", toggle);
  close.addEventListener("click", dismiss);
  root.addEventListener("keydown", keydown);
  panel.addEventListener("click", jump);
  return () => {
    dismiss();
    opener.removeEventListener("click", toggle);
    close.removeEventListener("click", dismiss);
    root.removeEventListener("keydown", keydown);
    panel.removeEventListener("click", jump);
  };
}
function renderConfigFileLink(linked, root = document) {
  const state = root.querySelector("#config-file-state");
  const button = root.querySelector("#link-config");
  state.textContent = linked ? "Collegato \xB7 config.local.json" : "File non collegato \xB7 seleziona config.local.json per abilitare il salvataggio.";
  state.classList.toggle("connected", linked);
  button.textContent = linked ? "Cambia file" : "Collega config.local.json";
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

// src/ui/media-id-field.ts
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
      const identifier = fields.identifier.value.trim();
      if (identifier) parseMediaIdentifier(identifier, fields.kind.value);
      return {
        title: identifier ? "" : fields.title.value,
        year: identifier ? "" : fields.year.value,
        mediaKind: fields.kind.value,
        imdbId: pageImdbId,
        mode,
        ...identifier ? { identifier } : {}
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

// src/workflow-runner/jobs.ts
var JOB_PREFIX = "jspider.workflowJob.";

// src/workflow-runner/client.ts
function runWorkflowOperation(protectedExecution, action, data, standard, retryOf) {
  return protectedExecution ? runInWorkflowTab(action, data, retryOf) : standard(action, data);
}
async function closeFailedAttempt(reason) {
  if (!reason || typeof reason !== "object") return;
  const previous = reason;
  if (previous.retrySubmission !== true || typeof previous.workflowJobId !== "string" || typeof previous.workflowTabId !== "number") return;
  const key = JOB_PREFIX + previous.workflowJobId;
  const job = (await chrome.storage.local.get(key))[key];
  if (job?.state !== "failed" || job.id !== previous.workflowJobId || job.request.action !== "taskflow.quickWorkflow" || job.error?.retrySubmission !== true) {
    throw new Error("Il precedente tentativo non \xE8 una Submission fallita riprendibile. Nessun nuovo invio.");
  }
  try {
    const tab = await chrome.tabs.get(previous.workflowTabId);
    if (tab.url === chrome.runtime.getURL(`workflow-runner.html#${job.id}`)) {
      await chrome.tabs.remove(previous.workflowTabId);
    }
  } catch {
  }
}
function failedJob(job, tabId) {
  return Object.assign(new Error(String(job.error?.message ?? "Quick Workflow non riuscito.")), job.error, {
    workflowJobId: job.id,
    workflowTabId: tabId
  });
}
async function runInWorkflowTab(action, data, retryOf) {
  await closeFailedAttempt(retryOf);
  const id = crypto.randomUUID();
  const key = JOB_PREFIX + id;
  const job = {
    id,
    state: "pending",
    request: { target: "background", action, ...data }
  };
  await chrome.storage.local.set({ [key]: job });
  const tab = await chrome.tabs.create({
    url: chrome.runtime.getURL(`workflow-runner.html#${id}`),
    active: false
  });
  if (tab.id !== void 0) await chrome.tabs.update(tab.id, { autoDiscardable: false });
  while (true) {
    const current = (await chrome.storage.local.get(key))[key];
    if (current?.state === "succeeded") return current.result;
    if (current?.state === "failed") {
      throw failedJob(current, tab.id);
    }
    if (tab.id === void 0) throw new Error("Scheda di esecuzione JSpider non disponibile.");
    try {
      await chrome.tabs.get(tab.id);
    } catch {
      const completed = (await chrome.storage.local.get(key))[key];
      if (completed?.state === "succeeded") return completed.result;
      if (completed?.state === "failed") {
        throw failedJob(completed, tab.id);
      }
      throw new Error("Scheda di esecuzione chiusa. TaskFlow potrebbe avere gi\xE0 ricevuto i package: verifica nella WebUI prima di riprovare.");
    }
    await new Promise((resolve) => setTimeout(resolve, 1e3));
  }
}

// src/sidebar/quick-workflow-retry.ts
var QuickWorkflowRetry = class {
  constructor(execute, changed) {
    this.execute = execute;
    this.changed = changed;
  }
  execute;
  changed;
  request = null;
  failure;
  generation = 0;
  busy = false;
  get available() {
    const error = this.failure;
    return this.request !== null && error?.quickWorkflowPhase === "submission" && error.retrySubmission === true;
  }
  clear() {
    this.generation++;
    this.request = null;
    this.failure = void 0;
    this.busy = false;
  }
  start(request) {
    if (this.busy) return Promise.reject(new Error("Quick Workflow gi\xE0 in corso."));
    this.request = structuredClone(request);
    this.failure = void 0;
    return this.run();
  }
  resume() {
    if (this.busy || !this.available) return Promise.reject(new Error("Submission non riprendibile."));
    return this.run();
  }
  async run() {
    const generation = this.generation;
    const request = structuredClone(this.request);
    this.busy = true;
    this.changed();
    try {
      const result = await this.execute(request, this.failure);
      if (generation === this.generation) this.clear();
      return result;
    } catch (reason) {
      if (generation === this.generation) this.failure = reason;
      throw reason;
    } finally {
      if (generation === this.generation) this.busy = false;
      this.changed();
    }
  }
};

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
  maxImageBytes: 262144,
  linkSelectors: [
    ".livelbl a[href]",
    "textarea.link_textarea",
    ".lcf .lcf-lb .lcf-l a[href]"
  ]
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
function normalizeInteractiveCollectorUrl(value) {
  return resolveCollector(value)?.url ?? null;
}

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
async function sourceIdentity(siteId, articleUrl) {
  const canonical = JSON.stringify({ articleUrl, siteId });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}
function normalizedPath(path, articleUrl) {
  const result = {
    type: path.type,
    entryUrl: normalizeFollowSourceUrl(path.entryUrl),
    lastUnlockedUrl: normalizeFollowSourceUrl(path.lastUnlockedUrl)
  };
  if (result.type === "direct" && (result.entryUrl !== articleUrl || result.lastUnlockedUrl !== articleUrl)) {
    throw new Error("Percorso direct Follow non valido.");
  }
  if (result.type !== "direct" && result.lastUnlockedUrl === articleUrl) {
    throw new Error("Landing Follow non valida.");
  }
  return result;
}
async function createFollowSources(selections, capabilities) {
  if (!selections.length) throw new Error("Nessuna provenienza Follow selezionata.");
  const identities = /* @__PURE__ */ new Set();
  const qualities = /* @__PURE__ */ new Set();
  const groups = /* @__PURE__ */ new Map();
  for (const selection of selections) {
    if (!["1080p", "2160p"].includes(selection.quality)) {
      throw new Error("Qualit\xE0 Follow non valida.");
    }
    if (qualities.has(selection.quality)) throw new Error("Qualit\xE0 Follow duplicata.");
    qualities.add(selection.quality);
    if (!selection.siteId || !selection.sourceVariantKey || !selection.key) {
      throw new Error("Provenienza Follow non valida.");
    }
    if (!capabilities.sites.some((site) => site.siteId === selection.siteId && site.deliveryTypes.includes(selection.deliveryPath.type))) {
      throw new Error("Sito o percorso Follow non compatibile.");
    }
    const articleUrl = normalizeFollowSourceUrl(selection.articleUrl);
    const sourceId = await sourceIdentity(selection.siteId, articleUrl);
    const identity = sourceId + ":" + selection.sourceVariantKey;
    if (identities.has(identity)) throw new Error("Versione Follow duplicata.");
    identities.add(identity);
    const version = {
      sourceVariantKey: selection.sourceVariantKey,
      deliveryPaths: [normalizedPath(selection.deliveryPath, articleUrl)]
    };
    const source = groups.get(sourceId);
    if (source) source.versions.push(version);
    else groups.set(sourceId, {
      sourceId,
      siteId: selection.siteId,
      articleUrl,
      versions: [version]
    });
  }
  const sources = [...groups.values()];
  for (const source of sources) {
    source.versions.sort((left, right) => left.sourceVariantKey.localeCompare(right.sourceVariantKey));
  }
  return sources.sort((left, right) => left.sourceId.localeCompare(right.sourceId));
}

// src/sidebar/collector-unlock.ts
var labels = { keeplinks: "Keeplinks", filecrypt: "Filecrypt" };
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
    const timer = this.polling.get(key);
    if (timer !== void 0) clearTimeout(timer);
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
      const result = await this.dependencies.request(entry.provider + "." + action, {
        url: entry.url,
        ...action === "submit" ? { code: entry.challenge.code } : {}
      });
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
        this.entries.delete(key);
        this.completed.set(key, { identity: entry.identity, variantKey: entry.variantKey, provider: entry.provider, links, path });
        this.dependencies.resolved(entry.identity, entry.variantKey, entry.url, links, path);
      } else if (result?.state === "captcha") {
        entry.challenge.waiting = false;
        entry.challenge.image = result.image;
        entry.challenge.code = "";
        entry.challenge.message = result.message;
      } else if (result?.state === "waiting" && entry.provider === "filecrypt") {
        entry.challenge.waiting = true;
        entry.challenge.message = result.message;
      } else throw new Error("Risposta del contenitore non valida.");
    } catch (error) {
      if (this.entries.get(key) === entry) {
        Object.assign(entry.challenge, {
          message: error instanceof Error ? error.message : "Sblocco non riuscito.",
          error: true,
          waiting: false,
          image: "",
          code: ""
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
    for (const provider of ["keeplinks", "filecrypt"]) {
      const recovered = [...new Set([...this.completed.values()].filter((result) => result.identity === identity && result.variantKey === variant.key && result.provider === provider && result.links.every((link) => available.has(link))).flatMap((result) => result.links))];
      if (!recovered.length) continue;
      const notice = document2.createElement("p");
      notice.className = "collector-unlock-result small";
      notice.setAttribute("role", "status");
      notice.textContent = labels[provider] + " sbloccato: " + recovered.length + " link recuperat" + (recovered.length === 1 ? "o" : "i") + ". Nessun invio a JD o TaskFlow.";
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
    const collectors = [...new Map((variant.collectors ?? []).flatMap((value) => {
      const collector = resolveCollector(value);
      return collector ? [[collector.url, collector]] : [];
    })).values()];
    for (const [index, collector] of collectors.entries()) {
      const { url, id: provider, label } = collector;
      const key = this.key(identity, variant.key, url);
      const entry = this.entries.get(key);
      const box = document2.createElement("div");
      box.className = "collector-unlock";
      const title = document2.createElement("strong");
      title.textContent = label + (collectors.length > 1 ? " \xB7 contenitore " + (index + 1) : "");
      box.append(title);
      if (!entry) {
        const button = document2.createElement("button");
        button.type = "button";
        button.className = "secondary";
        button.textContent = "Sblocca " + label;
        button.disabled = !selected || !this.dependencies.isActive(identity, variant.key);
        button.title = provider === "keeplinks" ? "Apre una scheda di appoggio in secondo piano. Il CAPTCHA si compila qui; nessun invio a JD o TaskFlow." : "Apre la verifica nella pagina Filecrypt. Completa il checkbox: i link torneranno automaticamente a questa versione.";
        button.addEventListener("click", () => {
          if (!this.dependencies.isActive(identity, variant.key)) return;
          const created = {
            identity,
            variantKey: variant.key,
            url,
            provider,
            challenge: { busy: false, waiting: false, image: "", code: "", message: "", error: false }
          };
          this.entries.set(key, created);
          void this.run(created, "prepare");
        });
        box.append(button);
      } else {
        const state = entry.challenge;
        box.setAttribute("aria-busy", String(state.busy));
        const message = document2.createElement("p");
        message.className = "small" + (state.error ? " collector-error" : "");
        message.setAttribute("role", "status");
        message.textContent = state.busy ? "Lettura " + label + " in corso\u2026" : state.message;
        box.append(message);
        if (state.waiting) {
          const focus = document2.createElement("button");
          focus.type = "button";
          focus.className = "secondary";
          focus.textContent = "Apri verifica Filecrypt";
          focus.disabled = state.busy;
          focus.addEventListener("click", () => void this.run(entry, "focus"));
          box.append(focus);
        } else if (state.image) {
          const image = document2.createElement("img");
          image.className = "collector-captcha";
          image.src = state.image;
          image.alt = "Codice CAPTCHA Keeplinks da trascrivere";
          const form = document2.createElement("form");
          form.className = "collector-captcha-form";
          const inputLabel = document2.createElement("label");
          inputLabel.textContent = "Codice CAPTCHA";
          const input2 = document2.createElement("input");
          input2.type = "text";
          input2.autocomplete = "off";
          input2.spellcheck = false;
          input2.maxLength = 64;
          input2.value = state.code;
          input2.required = true;
          input2.disabled = state.busy;
          input2.addEventListener("input", () => {
            state.code = input2.value;
          });
          inputLabel.append(input2);
          const submit = document2.createElement("button");
          submit.type = "submit";
          submit.textContent = "Conferma codice";
          submit.disabled = state.busy;
          const refresh = document2.createElement("button");
          refresh.type = "button";
          refresh.className = "secondary";
          refresh.textContent = "Rigenera";
          refresh.disabled = state.busy;
          refresh.addEventListener("click", () => void this.run(entry, "refresh"));
          form.addEventListener("submit", (event) => {
            event.preventDefault();
            if (state.code.trim()) void this.run(entry, "submit");
          });
          form.append(inputLabel, submit, refresh);
          box.append(image, form);
        } else if (!state.busy) {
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

// src/sidebar/link-availability.ts
var hostLabels = {
  "filestore.me": "Filestore",
  "terabytez.org": "Terabytez"
};
function renderLinkAvailability(document2, links) {
  const counts = ARCHIVE_HOSTS.flatMap((host) => {
    const count = selectArchiveLinks(links, [host]).length;
    return count ? [hostLabels[host] + ": " + count.toLocaleString("it-IT")] : [];
  });
  if (!counts.length) return null;
  const node = document2.createElement("p");
  node.className = "version-links small";
  node.textContent = "Link gi\xE0 disponibili \xB7 " + counts.join(" \xB7 ");
  return node;
}

// src/domain/taskflow-contract.ts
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

// src/domain/create-mode.ts
function initialCreateModeState() {
  return { selected: "quick", locked: false };
}
function selectCreateMode(state, selected) {
  return state.locked ? state : { selected, locked: false };
}
function lockCreateMode(state) {
  return { ...state, locked: true };
}
function validatePassword(value) {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("La password RAR contiene caratteri non supportati.");
  }
}
function resolveArchivePassword(variants, manualValue) {
  if (manualValue !== null) {
    validatePassword(manualValue);
    return {
      value: manualValue,
      source: manualValue ? "manual" : "empty",
      conflict: false
    };
  }
  const passwords = [...new Set(variants.map(({ password }) => password).filter(Boolean))];
  for (const password of passwords) validatePassword(password);
  if (passwords.length > 1) return { value: "", source: "conflict", conflict: true };
  if (passwords.length === 1) return { value: passwords[0], source: "detected", conflict: false };
  return { value: "", source: "empty", conflict: false };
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

// src/domain/recommendations.ts
var empty = () => ({ keys: [], reasons: {}, notes: [], comparisons: [] });
var textRate = (rate) => (rate / 1e6).toLocaleString("it-IT", { maximumFractionDigits: 2 }) + " Mb/s";
function recommendVersions(variants, profile = "4k1080", limitMbps = 0) {
  const result = empty();
  if (profile === "manual")
    return result;
  if (variants.some((variant) => Number.isInteger(variant.season))) {
    for (const season of new Set(variants.map((variant) => variant.season ?? null))) {
      const group = variants.filter((variant) => (variant.season ?? null) === season).map(({ season: _season, ...variant }) => variant);
      const proposal = recommendVersions(group, profile, limitMbps);
      result.keys.push(...proposal.keys);
      Object.assign(result.reasons, proposal.reasons);
      result.comparisons.push(...proposal.comparisons.map((item) => ({ ...item, season })));
      result.notes.push(...proposal.notes.map((note) => (season === null ? "" : "Stagione " + season + " \xB7 ") + note));
    }
    return result;
  }
  const unlimited = limitMbps === null || String(limitMbps).trim() === "" || Number(limitMbps) === 0;
  const resolutions = [.../* @__PURE__ */ new Set([2160, 1080, ...variants.map((v) => v.technical.resolution).filter((value) => value !== null && value > 0)])].sort((a, b) => b - a);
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
function record(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function relativePath(value, prefix) {
  if (typeof value !== "string" || !prefix.test(value) || value.includes("..") || value.includes("\\")) return null;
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
function searchQuery(input2) {
  return [input2.title.trim(), input2.year.trim()].filter(Boolean).join(" ");
}
function queryUrl(origin, pathname, key, value) {
  const url = new URL(pathname, origin);
  url.searchParams.set(key, value);
  return url.toString();
}
function providerSearchUrl(source, input2) {
  const query = searchQuery(input2);
  if (source === "imdb") return queryUrl("https://www.imdb.com", "/find/", "q", query) + "&s=tt";
  if (source === "tomatoes" || source === "popcorn") {
    return queryUrl("https://www.rottentomatoes.com", "/search", "search", query);
  }
  if (source === "metacritic" || source === "metacriticuser") {
    return `https://www.metacritic.com/search/${encodeURIComponent(query)}/`;
  }
  if (source === "letterboxd") return `https://letterboxd.com/search/${encodeURIComponent(query)}/`;
  if (source === "trakt") {
    return `https://trakt.tv/search/tmdb/${input2.tmdbId}?id_type=${input2.mediaKind === "movie" ? "movie" : "show"}`;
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
function sourceUrl(source, item, ratings, ids, mediaKind) {
  const imdb = typeof ids.imdb === "string" && /^tt\d+$/.test(ids.imdb) ? ids.imdb : "";
  if (source === "imdb") return imdb ? `https://www.imdb.com/title/${imdb}/` : null;
  if (source === "trakt") {
    return Number.isSafeInteger(ids.trakt) && Number(ids.trakt) > 0 ? `https://trakt.tv/${mediaKind === "movie" ? "movies" : "shows"}/${String(ids.trakt)}` : null;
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
    return path ? `https://www.metacritic.com/${mediaKind === "movie" ? "movie" : "tv"}${path}/` : null;
  }
  if (source === "rogerebert") {
    const slug = typeof item.url === "string" && /^[A-Za-z0-9._~-]+$/.test(item.url) ? item.url : "";
    return slug ? `https://www.rogerebert.com/reviews/${slug}` : null;
  }
  return null;
}
function normalizeMdbListMedia(value, input2) {
  const body = record(value) ?? {};
  const ids = record(body.ids) ?? {};
  const rawRatings = Array.isArray(body.ratings) ? body.ratings.map(record).filter((item) => item !== null) : [];
  const ratings = [];
  for (const source of sourceOrder) {
    const item = rawRatings.find((candidate) => candidate.source === source) ?? {};
    const valueNumber = finiteValue(item.value);
    const url = sourceUrl(source, item, rawRatings, ids, input2.mediaKind) ?? providerSearchUrl(source, input2);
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

// src/sidebar/state.ts
function reconcileSelection(previous, explicitlyAdjusted2, available, recommended) {
  const availableKeys = new Set(available);
  const source = explicitlyAdjusted2 ? previous : recommended;
  return [...new Set(source.filter((key) => availableKeys.has(key)))];
}
function applyThankReplacements(selected, replacements, available) {
  const availableKeys = new Set(available);
  return [...new Set(selected.flatMap((key) => replacements[key] ?? [key]).filter((key) => availableKeys.has(key)))];
}
function shouldAutoSearchTmdb(configured, mediaKind) {
  return configured && (mediaKind === "movie" || mediaKind === "tv");
}
var BITRATE_LIMIT_STORAGE_KEY = "jspider.bitrateLimitMbps";
function normalizeBitrateLimit(value) {
  if (value === "") return "";
  if (typeof value !== "string" && typeof value !== "number") return "";
  const text = String(value).trim();
  const number = Number(text);
  return text && Number.isFinite(number) && number >= 0 ? text : "";
}
function createBitrateLimitState(storage) {
  let pendingWrite = Promise.resolve();
  return {
    async load() {
      await pendingWrite;
      const stored = await storage.get(BITRATE_LIMIT_STORAGE_KEY);
      return normalizeBitrateLimit(stored[BITRATE_LIMIT_STORAGE_KEY]);
    },
    save(value) {
      const normalized = normalizeBitrateLimit(value);
      pendingWrite = pendingWrite.then(() => storage.set({
        [BITRATE_LIMIT_STORAGE_KEY]: normalized
      }));
      return pendingWrite;
    }
  };
}
function resolveThanksPresentation(mode) {
  return {
    showUnlock: mode === "unlock-container",
    showSelection: mode !== "unlock-container",
    selectionLabel: mode === "validate-selection" ? "Conferma le versioni selezionate" : "Ringrazia le versioni selezionate"
  };
}
function shouldSubmitSelectionThanks(mode) {
  return mode !== "validate-selection";
}
function validateUnlockedSelection(variants) {
  if (!variants.length) return "Seleziona almeno una versione.";
  return variants.some((variant) => variant.locked || !variant.linksLoaded || !variant.links.length) ? "Una o pi\xF9 versioni selezionate non hanno link disponibili." : null;
}

// src/sidebar/controller.ts
function directImdbId(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const match = url.origin === "https://www.imdb.com" ? url.pathname.match(/^\/title\/(tt\d+)\/?$/) : null;
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}
async function loadCandidateEnrichments(candidates2, configured, lookup, justWatchLookup = async () => null, omdbConfigured = false, omdbAwardsLookup = async () => null) {
  const enrichments = /* @__PURE__ */ new Map();
  await Promise.all(candidates2.map(async (candidate) => {
    const input2 = {
      tmdbId: candidate.id,
      mediaKind: candidate.mediaKind,
      title: candidate.title,
      year: candidate.year
    };
    let enrichment = normalizeMdbListMedia({}, input2);
    if (configured) try {
      const loaded = await lookup(input2);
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
      const justWatch = await justWatchLookup({ ...input2, imdbId: enrichment.imdbId });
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
function applyCreateModeView(state, view) {
  const quick = state.selected === "quick";
  view.quickPanel.hidden = !quick;
  view.taskflowPanel.hidden = quick;
  view.quickChoice.checked = quick;
  view.taskflowChoice.checked = !quick;
  view.quickChoice.disabled = state.locked;
  view.taskflowChoice.disabled = state.locked;
}
function autoSearchSnapshot(snapshot2, configured, search) {
  if (!shouldAutoSearchTmdb(configured, snapshot2.mediaKind) || snapshot2.mediaKind !== "movie" && snapshot2.mediaKind !== "tv") {
    return Promise.resolve(null);
  }
  return search({
    title: snapshot2.title,
    year: snapshot2.year,
    mediaKind: snapshot2.mediaKind,
    imdbId: snapshot2.imdbId,
    mode: "auto"
  });
}
var LatestResultGate = class {
  #revision = 0;
  async run(operation) {
    const revision = ++this.#revision;
    try {
      const result = await operation();
      return revision === this.#revision ? result : null;
    } catch (reason) {
      if (revision !== this.#revision) return null;
      throw reason;
    }
  }
  invalidate() {
    this.#revision += 1;
  }
};
function clearTmdbView(view) {
  view.results.replaceChildren();
  view.validation.textContent = "";
}
function renderUnlockPrompt(document2, container, onUnlock) {
  container.replaceChildren();
  const prompt = document2.createElement("div");
  prompt.className = "unlock-versions-prompt";
  const button = document2.createElement("button");
  button.type = "button";
  button.className = "unlock-versions";
  button.textContent = "Ringrazia e carica le versioni";
  button.addEventListener("click", onUnlock);
  prompt.append(button);
  container.append(prompt);
  return button;
}
async function initializeOverlayWidthControl(pageUrl, view, getStatus) {
  let overlay = false;
  try {
    overlay = new URL(pageUrl).searchParams.get("surface") === "overlay";
  } catch {
    overlay = false;
  }
  if (!overlay) return false;
  view.container.hidden = false;
  const status2 = await getStatus();
  view.select.value = String(status2.width);
  return true;
}
async function runSidebarStartup(dependencies) {
  await Promise.all([
    dependencies.loadSettings(),
    dependencies.initializeOverlayWidth()
  ]);
  void dependencies.loadCatalog().catch(() => void 0);
  void dependencies.refreshOptionalStatus().catch(() => void 0);
  await dependencies.readSnapshot();
}

// src/sidebar/taskflow-create-bridge.ts
var bridgedPresetChanges = /* @__PURE__ */ new WeakSet();
var commonTaskDataKeys = ["media_kind", "tmdb", "unrar"];
function buildTaskFlowSeedData(seed) {
  return {
    media_kind: seed.mediaKind,
    tmdb: seed.tmdb,
    ...seed.password ? { unrar: { password: seed.password } } : {}
  };
}
function selectablePackageIds(ui) {
  if (!ui.store) return null;
  if (!Array.isArray(ui.store.selectablePackages)) {
    throw new Error("WebUI TaskFlow incompatibile: manca il catalogo dei package selezionabili.");
  }
  return new Set(ui.store.selectablePackages.map(({ id }) => id));
}
function hasPackages(ui, packageIds) {
  const available = selectablePackageIds(ui);
  if (!available) return false;
  return packageIds.every((id) => available.has(id));
}
function parseTaskData(value) {
  try {
    const parsed = JSON.parse(value);
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
function preserveCommonDataAcrossPresetChanges(ui) {
  if (bridgedPresetChanges.has(ui)) return;
  if (typeof ui.changePreset !== "function") {
    throw new Error("WebUI TaskFlow incompatibile: manca il selettore preset richiesto.");
  }
  const original = ui.changePreset;
  ui.changePreset = (presetCode) => {
    const before = parseTaskData(ui.createState.taskJson);
    const common = Object.fromEntries(commonTaskDataKeys.flatMap((key) => before && Object.hasOwn(before, key) ? [[key, before[key]]] : []));
    original.call(ui, presetCode);
    const after = parseTaskData(ui.createState.taskJson) ?? {};
    ui.createState.taskJson = JSON.stringify({ ...after, ...common }, null, 2);
    ui.requestUpdate();
  };
  bridgedPresetChanges.add(ui);
}
async function waitForCatalog(ui, packageIds) {
  const deadline = Date.now() + 1e4;
  while (!hasPackages(ui, packageIds) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
async function openTaskFlowCreate(ui, seed, configuration, wait = waitForCatalog) {
  ui.view = "create";
  ui.configure(configuration);
  await wait(ui, seed.packageIds);
  if (!hasPackages(ui, seed.packageIds)) {
    const available = selectablePackageIds(ui) ?? /* @__PURE__ */ new Set();
    const missing = seed.packageIds.filter((id) => !available.has(id));
    throw new Error(`La WebUI non trova i package caricati: ${missing.join(", ")}.`);
  }
  preserveCommonDataAcrossPresetChanges(ui);
  ui.createState = {
    ...ui.createState,
    packageIds: [...seed.packageIds],
    workflowName: seed.workflowName,
    taskJson: JSON.stringify(buildTaskFlowSeedData(seed), null, 2)
  };
  ui.requestUpdate();
}

// src/sidebar/tooltips.ts
function triggerFrom(target) {
  return target instanceof Element ? target.closest("[data-tooltip]") : null;
}
function tooltipFor(trigger) {
  const id = trigger.getAttribute("aria-describedby");
  return id ? trigger.ownerDocument.getElementById(id) : null;
}
function positionTooltip(trigger, tooltip) {
  const margin = 12;
  const gap = 7;
  const bounds = trigger.getBoundingClientRect();
  const tooltipBounds = tooltip.getBoundingClientRect();
  const viewport = trigger.ownerDocument.documentElement;
  const window2 = trigger.ownerDocument.defaultView;
  const viewportWidth = viewport.clientWidth || window2?.innerWidth || 0;
  const viewportHeight = viewport.clientHeight || window2?.innerHeight || 0;
  const maxLeft = Math.max(margin, viewportWidth - tooltipBounds.width - margin);
  const left = Math.min(Math.max(bounds.left, margin), maxLeft);
  const below = bounds.bottom + gap;
  const above = bounds.top - gap - tooltipBounds.height;
  const top = below + tooltipBounds.height <= viewportHeight - margin ? below : Math.max(margin, above);
  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
}
function initializeTooltips(root) {
  let active = null;
  let pinned = false;
  const hide = () => {
    if (!active) return;
    const tooltip = tooltipFor(active);
    if (tooltip) tooltip.hidden = true;
    active.setAttribute("aria-expanded", "false");
    active = null;
    pinned = false;
  };
  const show = (trigger, pin = false) => {
    const tooltip = tooltipFor(trigger);
    if (!tooltip || tooltip.getAttribute("role") !== "tooltip") return;
    if (active !== trigger) {
      hide();
      pinned = pin;
    } else if (pin) {
      pinned = true;
    }
    active = trigger;
    tooltip.hidden = false;
    positionTooltip(trigger, tooltip);
    trigger.setAttribute("aria-expanded", "true");
  };
  const containsActive = (target) => {
    if (!(target instanceof Node) || !active) return false;
    return active.contains(target) || Boolean(tooltipFor(active)?.contains(target));
  };
  const pointerOver = (event) => {
    const trigger = triggerFrom(event.target);
    if (trigger) show(trigger);
  };
  const pointerOut = (event) => {
    const pointer = event;
    if (!active || !(event.target instanceof Node)) return;
    const leavingActiveArea = active.contains(event.target) || Boolean(tooltipFor(active)?.contains(event.target));
    if (!pinned && leavingActiveArea && !containsActive(pointer.relatedTarget)) hide();
  };
  const focusIn = (event) => {
    const trigger = triggerFrom(event.target);
    if (trigger) show(trigger);
  };
  const focusOut = (event) => {
    const focus = event;
    if (!pinned && triggerFrom(event.target) === active && !containsActive(focus.relatedTarget)) hide();
  };
  const click = (event) => {
    const trigger = triggerFrom(event.target);
    if (!trigger) {
      if (!containsActive(event.target)) hide();
      return;
    }
    if (active === trigger && pinned) hide();
    else show(trigger, true);
  };
  const keydown = (event) => {
    if (event.key === "Escape") hide();
  };
  root.addEventListener("pointerover", pointerOver);
  root.addEventListener("pointerout", pointerOut);
  root.addEventListener("focusin", focusIn);
  root.addEventListener("focusout", focusOut);
  root.addEventListener("click", click);
  root.addEventListener("keydown", keydown);
  return () => {
    hide();
    root.removeEventListener("pointerover", pointerOver);
    root.removeEventListener("pointerout", pointerOut);
    root.removeEventListener("focusin", focusIn);
    root.removeEventListener("focusout", focusOut);
    root.removeEventListener("click", click);
    root.removeEventListener("keydown", keydown);
  };
}

// src/sidebar/popover.ts
function initializeDismissiblePopover(button, panel, root) {
  const setOpen = (open) => {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  };
  const click = (event) => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (button.contains(target)) {
      setOpen(panel.hidden);
    } else if (!panel.contains(target)) {
      setOpen(false);
    }
  };
  const keydown = (event) => {
    if (event.key === "Escape") setOpen(false);
  };
  root.addEventListener("click", click);
  root.addEventListener("keydown", keydown);
  return () => {
    setOpen(false);
    root.removeEventListener("click", click);
    root.removeEventListener("keydown", keydown);
  };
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
function ratingLogo(source, value) {
  const numericValue = value === null ? Number.NaN : Number.parseFloat(value);
  if (source === "tomatoes" && numericValue < 60) return "rotten-tomatoes-rotten.png";
  if (source === "popcorn" && numericValue < 60) return "rotten-audience-rotten.png";
  return ratingLogos[source];
}
function ratingLink(document2, source, logoFile, sourceLabel, value, href, title) {
  const link = document2.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = `rating-badge rating-${source}`;
  link.title = title;
  link.setAttribute("aria-label", title);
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
  if (value) {
    const score = document2.createElement("span");
    score.className = "rating-value";
    score.textContent = value;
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
    const title = rating.value === null ? `Apri ${rating.label}` : `${rating.label}: ${rating.value}${votes}`;
    container.append(ratingLink(
      document2,
      rating.source,
      ratingLogo(rating.source, rating.value),
      rating.label,
      rating.value,
      rating.url,
      title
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
function renderCandidateCards(container, candidates2, validatedId, handlers, ratingsById = /* @__PURE__ */ new Map()) {
  const document2 = container.ownerDocument;
  container.replaceChildren();
  for (const candidate of candidates2) {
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
    const title = document2.createElement("h3");
    title.textContent = `${candidate.title}${candidate.year ? ` (${candidate.year})` : ""}`;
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
    body.append(title, overview);
    if (overviewToggle) body.append(overviewToggle);
    const ratings = renderRatings(document2, candidate, ratingsById.get(candidate.id));
    if (ratings) body.append(ratings);
    body.append(actions);
    card.append(artwork, body);
    container.append(card);
  }
}

// src/sidebar/phase-validation.ts
function resolvePhaseValidity(input2) {
  const phase1 = input2.metadataValid;
  const phase2 = input2.variants.length > 0 && input2.variants.every((variant) => selectArchiveLinks(variant.links, input2.hosts).length > 0) && !input2.passwordConflict;
  const phase3 = phase1 && phase2 && input2.taskflowConfigured && input2.workflowNameValid && (!input2.quickPresetRequired || input2.quickPresetSelected);
  return { phase1, phase2, phase3 };
}
function applyPhaseValidity(validity, sections) {
  for (const key of ["phase1", "phase2", "phase3"]) {
    sections[key].classList.toggle("validated-phase", validity[key]);
  }
}

// src/sidebar/settings-form.ts
function assertCompatibleSettingsFields(settings2, fields) {
  const values = settings2;
  if (!values || typeof values !== "object" || Object.keys(fields).some((key) => typeof values[key] !== "string")) {
    throw new Error("La pagina JSpider e il background non sono allineati. Ricarica JSpider nella pagina Estensioni del browser, poi aggiorna la pagina del sito e riapri JSpider. I valori digitati non sono stati sostituiti.");
  }
}
function fillSettingsFields(settings2, fields) {
  assertCompatibleSettingsFields(settings2, fields);
  fields.tcsFollowBaseUrl.value = settings2.tcsFollowBaseUrl;
  fields.tcsFollowCollaborator.value = settings2.tcsFollowCollaborator;
  fields.taskflowBaseUrl.value = settings2.taskflowBaseUrl;
  fields.taskflowToken.value = settings2.taskflowToken;
  fields.tmdbCredential.value = settings2.tmdbCredential;
  fields.omdbApiKey.value = settings2.omdbApiKey;
  fields.mdblistApiKey.value = settings2.mdblistApiKey;
  fields.amuleBaseUrl.value = settings2.amuleBaseUrl;
  fields.amulePassword.value = settings2.amulePassword;
  fields.prowlarrBaseUrl.value = settings2.prowlarrBaseUrl;
  fields.prowlarrApiKey.value = settings2.prowlarrApiKey;
}
function readSettingsFields(fields) {
  return {
    tcsFollowBaseUrl: fields.tcsFollowBaseUrl.value,
    tcsFollowCollaborator: fields.tcsFollowCollaborator.value,
    taskflowBaseUrl: fields.taskflowBaseUrl.value,
    taskflowToken: fields.taskflowToken.value,
    tmdbCredential: fields.tmdbCredential.value,
    omdbApiKey: fields.omdbApiKey.value,
    mdblistApiKey: fields.mdblistApiKey.value,
    amuleBaseUrl: fields.amuleBaseUrl.value,
    amulePassword: fields.amulePassword.value,
    prowlarrBaseUrl: fields.prowlarrBaseUrl.value,
    prowlarrApiKey: fields.prowlarrApiKey.value
  };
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

// src/ui/audio-summary.ts
function formatAudioTrack(track) {
  const language = /^(?:italian|italiano|ita|it)$/i.test(track.language) ? "ITA" : /^(?:english|inglese|eng|en)$/i.test(track.language) ? "ENG" : track.language;
  return [language || "Lingua \u2014", track.codec || "Formato \u2014", track.channels ? track.channels + " ch" : "", track.bitrate ? (track.bitrate / 1e3).toLocaleString("it-IT", { maximumFractionDigits: 0 }) + " kb/s" : ""].filter(Boolean).join(" \xB7 ");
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
  const metadata2 = [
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
  return `${metadata2} \xB7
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
  for (const track of technical.audio ?? []) {
    const line = document2.createElement("span");
    line.className = "audio-line";
    line.textContent = "Audio: " + formatAudioTrack(track);
    paragraph.append(line);
  }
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

// src/sidebar/full-webui.ts
function initializeFullWebUiToggle(view, dependencies) {
  let ui = null;
  const toggle = () => {
    if (!view.panel.hidden) {
      view.home.hidden = false;
      view.panel.hidden = true;
      view.button.textContent = "Apri WebUI TaskFlow";
      return;
    }
    view.button.disabled = true;
    void (async () => {
      try {
        const configuration = await dependencies.loadConfiguration();
        if (!ui) {
          const candidate = await dependencies.createUi();
          candidate.view = "dashboard";
          candidate.configure(configuration);
          view.panel.replaceChildren(candidate);
          ui = candidate;
        } else {
          ui.configure(configuration);
        }
        view.status.textContent = "";
        view.home.hidden = true;
        view.panel.hidden = false;
        view.button.textContent = "Torna a JSpider";
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : "Configurazione non disponibile.";
        view.status.textContent = `WebUI TaskFlow non disponibile: ${message}`;
        view.home.hidden = false;
        view.panel.hidden = true;
      } finally {
        view.button.disabled = false;
      }
    })();
  };
  view.button.addEventListener("click", toggle);
  return () => view.button.removeEventListener("click", toggle);
}

// src/sidebar/preset-cleanup.ts
var DEFAULT_QUICK_WORKFLOW_PRESET = "default-with-cleanup";
function resolvePresetSelection(previousCode, presets) {
  if (previousCode && presets.some((preset) => preset.code === previousCode)) return previousCode;
  return presets.some((preset) => preset.code === DEFAULT_QUICK_WORKFLOW_PRESET) ? DEFAULT_QUICK_WORKFLOW_PRESET : "";
}
function resolvePresetCleanup(presetCode, presets) {
  if (!presetCode) return true;
  const preset = presets.find((candidate) => candidate.code === presetCode);
  return preset?.defaults?.cleanup_on_success === true;
}

// src/sidebar/emby-status.ts
function led(document2, state) {
  const node = document2.createElement("span");
  node.className = `emby-led ${state}`;
  node.setAttribute("aria-hidden", "true");
  return node;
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
    for (const season of status2.series.seasons) {
      const button = document2.createElement("button");
      button.type = "button";
      button.className = "emby-season-button";
      button.textContent = `S${String(season.number).padStart(2, "0")}`;
      button.title = season.name;
      button.setAttribute("aria-pressed", String(season.id === status2.series.selectedSeasonId));
      button.disabled = options.loadingSeasonId === season.id;
      button.addEventListener("click", () => options.onSeasonSelect?.(season.id));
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
    const message = selectedSeries && status2.files.length === 0 ? options.seasonError ?? (loading ? "Caricamento episodio 1\u2026" : "Episodio 1 non presente.") : null;
    const files = status2.files.length ? status2.files : message ? [] : ["Nome file non disponibile"];
    if (message) {
      const row = document2.createElement("div");
      row.className = "emby-file-row";
      row.append(led(document2, options.seasonError ? "unavailable" : loading ? "checking" : "absent"), message);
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
    if (current.state !== "present" || !current.series || !current.series.seasons.some((season) => season.id === seasonId)) return;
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

// src/sidebar/quick-workflow-log.ts
var phaseLabel = { submission: "Submission", create: "Create", start: "Start" };
var kindLabel = { request: "richiesta", response: "risposta", error: "errore" };
function copyText(value, root = document, execute = (command) => root.execCommand(command)) {
  const source = root.createElement("textarea");
  source.dataset.quickLogCopySource = "";
  source.value = value;
  source.setAttribute("readonly", "");
  source.style.position = "fixed";
  source.style.opacity = "0";
  root.body.append(source);
  source.select();
  try {
    return execute("copy");
  } finally {
    source.remove();
  }
}
function renderQuickWorkflowLog(view, log) {
  view.entries.replaceChildren();
  view.copyButton.disabled = log === null;
  view.clearButton.disabled = log === null;
  if (!log) {
    view.state.textContent = "Nessuna esecuzione Quick Workflow registrata.";
    return;
  }
  view.state.textContent = log.entries.length ? `Ultima esecuzione: ${new Date(log.startedAt).toLocaleString("it-IT")}` : "Quick Workflow avviato; in attesa del primo JSON.";
  if (log.followRun) {
    const details = document.createElement("details");
    details.className = "quick-log-entry";
    const summary = document.createElement("summary");
    summary.textContent = "Segui \xB7 episodi e impostazioni";
    const json = document.createElement("pre");
    json.textContent = JSON.stringify({ follow: log.follow, followRun: log.followRun }, null, 2);
    details.append(summary, json);
    view.entries.append(details);
  }
  for (const entry of log.entries) {
    const details = document.createElement("details");
    details.className = "quick-log-entry";
    if (entry.kind === "error") {
      details.classList.add("error");
      details.open = true;
    }
    const summary = document.createElement("summary");
    const time = new Date(entry.timestamp).toLocaleTimeString("it-IT");
    summary.textContent = `${phaseLabel[entry.phase]} \xB7 ${kindLabel[entry.kind]} \xB7 ${time}`;
    const json = document.createElement("pre");
    json.textContent = JSON.stringify(
      entry.metadata ? { metadata: entry.metadata, body: entry.payload } : entry.payload,
      null,
      2
    );
    details.append(summary, json);
    view.entries.append(details);
  }
}
function initializeQuickWorkflowLog(view, dependencies) {
  let current = null;
  const refresh = async () => {
    current = await dependencies.load();
    renderQuickWorkflowLog(view, current);
  };
  const copy = async () => {
    if (!current) return;
    await dependencies.copy(JSON.stringify(current, null, 2));
  };
  const clear = async () => {
    await dependencies.clear();
    current = null;
    renderQuickWorkflowLog(view, null);
  };
  const copyClick = () => {
    void copy();
  };
  const clearClick = () => {
    void clear();
  };
  view.copyButton.addEventListener("click", copyClick);
  view.clearButton.addEventListener("click", clearClick);
  renderQuickWorkflowLog(view, null);
  return {
    refresh,
    copy,
    clear,
    dispose() {
      view.copyButton.removeEventListener("click", copyClick);
      view.clearButton.removeEventListener("click", clearClick);
    }
  };
}

// src/sidebar/log-directory-settings.ts
function renderLogDirectoryStatus(view, status2) {
  view.pathInput.value = status2.configuredPath;
  view.chooseButton.textContent = "Autorizza cartella log";
  if (!status2.configuredPath) {
    view.state.textContent = "CONFIG MANCANTE \xB7 inserisci il percorso completo della cartella log.";
    return;
  }
  if (!status2.configured || !status2.name || status2.permission === "prompt" || status2.permission === "denied" || status2.permission === "missing") {
    view.state.textContent = `CHROMIUM NON AUTORIZZATO \xB7 config: ${status2.configuredPath}.`;
    return;
  }
  if (!status2.authorizedPath) {
    view.state.textContent = `NON ALLINEATI \xB7 config: ${status2.configuredPath} \xB7 Chromium: percorso completo non verificato.`;
    return;
  }
  if (status2.configuredPath !== status2.authorizedPath) {
    view.state.textContent = `NON ALLINEATI \xB7 config: ${status2.configuredPath} \xB7 Chromium: ${status2.authorizedPath}.`;
    return;
  }
  view.chooseButton.textContent = "Riautorizza cartella log";
  view.state.textContent = `CONFIG E CHROMIUM ALLINEATI \xB7 ${status2.configuredPath}.`;
}
function initializeLogDirectorySettings(view, dependencies) {
  let configuredPath = "";
  const refresh = async () => {
    const status2 = await dependencies.loadStatus();
    configuredPath = status2.configuredPath.trim();
    renderLogDirectoryStatus(view, status2);
  };
  const choose = () => {
    const path = view.pathInput.value.trim();
    if (!path) {
      view.state.textContent = "CONFIG MANCANTE \xB7 inserisci il percorso completo della cartella log.";
      return;
    }
    if (configuredPath && path !== configuredPath) {
      view.state.textContent = "Salva impostazioni per aggiornare il percorso nel config, poi autorizza la cartella log.";
      return;
    }
    view.state.textContent = "Seleziona direttamente la cartella log nella nuova scheda JSpider.";
    void dependencies.openPicker(path);
  };
  view.chooseButton.addEventListener("click", choose);
  return {
    refresh,
    dispose() {
      view.chooseButton.removeEventListener("click", choose);
    }
  };
}

// src/sidebar/webui-version.ts
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", value);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function checkTaskFlowWebUiVersion(embedded, fetcher = fetch) {
  const response = await fetcher(embedded.source, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const liveSha256 = await sha256Hex(await response.arrayBuffer());
  return {
    state: liveSha256 === embedded.sha256 ? "current" : "update-available",
    liveSha256,
    etag: response.headers.get("etag"),
    lastModified: response.headers.get("last-modified")
  };
}
function initializeWebUiVersionCheck(view, dependencies) {
  let disposed = false;
  const refresh = async () => {
    view.button.disabled = true;
    view.state.classList.remove("error-text");
    view.state.textContent = "Controllo versione WebUI in corso\u2026";
    try {
      const embedded = await dependencies.loadEmbedded();
      const result = await (dependencies.check ?? checkTaskFlowWebUiVersion)(embedded);
      if (disposed) return;
      const shortHash = result.liveSha256.slice(0, 12);
      view.state.textContent = result.state === "current" ? `WebUI TaskFlow aggiornata \xB7 ${shortHash}` : `Aggiornamento disponibile \xB7 esegui Aggiorna-WebUI.cmd su Windows oppure Aggiorna-WebUI.command su macOS dalla root JSpider.`;
    } catch (reason) {
      if (disposed) return;
      const message = reason instanceof Error ? reason.message : "errore sconosciuto";
      view.state.textContent = `Versione WebUI non verificabile: ${message}`;
      view.state.classList.add("error-text");
    } finally {
      if (!disposed) view.button.disabled = false;
    }
  };
  const click = () => {
    void refresh();
  };
  view.button.addEventListener("click", click);
  return {
    refresh,
    dispose() {
      disposed = true;
      view.button.removeEventListener("click", click);
    }
  };
}

// src/sidebar/follow-season.ts
function resolveFollowSeasonAvailability(input2) {
  if (!input2.tcsConfigured) {
    return { available: false, reason: "Configura TCS Follow per seguire la stagione." };
  }
  if (input2.metadata?.mode !== "validated" || input2.metadata.mediaKind !== "tv") {
    return { available: false, reason: "Valida una serie con ID TMDB per usare Segui stagione." };
  }
  const seasons = [...new Set(input2.variants.map((variant) => variant.season))];
  if (!input2.variants.length || seasons.length !== 1 || !Number.isSafeInteger(seasons[0])) {
    return { available: false, reason: "Segui stagione richiede versioni di una sola stagione." };
  }
  if (Number(seasons[0]) <= 0) {
    return { available: false, reason: "Gli speciali non sono supportati da TCS Follow." };
  }
  const qualities = input2.variants.map((variant) => variant.technical.resolution);
  const allowed = qualities.length === 1 && qualities[0] === 1080 || qualities.length === 2 && qualities.includes(1080) && qualities.includes(2160) && new Set(qualities).size === 2;
  if (!allowed) {
    return { available: false, reason: "Seleziona una release 1080p oppure una 2160p e una 1080p." };
  }
  if (!input2.hosts.length) {
    return { available: false, reason: "Seleziona almeno un host per usare Segui stagione." };
  }
  if (input2.createMode !== "quick") {
    return { available: false, reason: "Segui stagione \xE8 disponibile soltanto con Quick Workflow." };
  }
  if (!input2.autodownload) {
    return { available: false, reason: "Segui stagione richiede Autodownload attivo." };
  }
  if (!input2.logStatus.configured || !input2.logStatus.name || !["granted", "unknown"].includes(input2.logStatus.permission)) {
    return { available: false, reason: "Configura e autorizza la cartella log per usare Segui stagione." };
  }
  return { available: true, season: seasons[0] };
}
async function buildRemoteFollowPreparation(input2) {
  const sources = await createFollowSources(input2.selections, input2.capabilities);
  const selections = new Map(input2.selections.map((selection) => [selection.key, selection]));
  const versions = input2.variants.map((variant) => {
    const selection = selections.get(variant.key);
    if (!selection) throw new Error("Provenienza Follow mancante per una versione selezionata.");
    const source = sources.find((candidate) => candidate.siteId === selection.siteId && candidate.articleUrl === new URL(selection.articleUrl).toString() && candidate.versions.some((version) => version.sourceVariantKey === selection.sourceVariantKey));
    if (!source) throw new Error("Provenienza Follow non coerente.");
    const packageName = variant.packageName.trim();
    if (!packageName) throw new Error("Nome package Follow mancante.");
    return {
      key: variant.key,
      sourceId: source.sourceId,
      sourceVariantKey: selection.sourceVariantKey,
      quality: selection.quality,
      packageName,
      technical: {
        resolution: variant.technical.resolution,
        codec: variant.technical.codec,
        hdr: variant.technical.hdr
      }
    };
  });
  if (new Set(versions.map((version) => version.packageName)).size !== versions.length) {
    throw new Error("Le qualit\xE0 Follow devono avere nomi package distinti.");
  }
  return {
    registrationId: input2.registrationId,
    sources,
    selection: { hosts: [...input2.hosts], versions },
    show: { tmdbId: input2.metadata.id, title: input2.title.trim(), season: input2.season }
  };
}
function followOutboxAction(state) {
  if (["awaiting_start", "start_failed", "start_uncertain"].includes(state)) return "retryStart";
  if (["pending", "manual_action_required"].includes(state)) return "retryRegistration";
  return null;
}
function sameRemoteFollowChain(outbox, current) {
  const hosts = outbox.draft?.selection?.hosts;
  if (!(outbox.draft?.show?.tmdbId === current.tmdbId && outbox.draft?.show?.season === current.season && Array.isArray(hosts) && [...hosts].sort().join("|") === [...current.hosts].sort().join("|"))) return false;
  if (current.qualities) {
    const versions = outbox.draft?.selection?.versions;
    if (!Array.isArray(versions) || versions.some((value) => value === null || typeof value !== "object")) return false;
    const qualities = versions.map((value) => value.quality).filter((value) => typeof value === "string");
    if ([...qualities].sort().join("|") !== [...current.qualities].sort().join("|")) return false;
  }
  if (current.sourceVersions) {
    const versions = outbox.draft?.selection?.versions;
    if (!Array.isArray(versions) || versions.some((value) => value === null || typeof value !== "object")) return false;
    const sourceVersions = versions.map((value) => {
      const version = value;
      return typeof version.sourceId === "string" && typeof version.sourceVariantKey === "string" ? [version.sourceId, version.sourceVariantKey] : null;
    });
    if (sourceVersions.some((value) => value === null)) return false;
    const canonical = (values) => JSON.stringify(
      values.map((value) => JSON.stringify(value)).sort()
    );
    const currentVersions = current.sourceVersions.map((value) => [value.sourceId, value.sourceVariantKey]);
    if (canonical(sourceVersions) !== canonical(currentVersions)) return false;
  }
  return true;
}

// src/sidebar/index.ts
var element = (id) => document.getElementById(id);
var input = (id) => element(id);
var select = (id) => element(id);
var mediaId = createMediaIdField({ form: element("search-form"), title: input("title"), year: input("year"), kind: select("kind"), identifier: input("media-id") });
var collectionId = new URLSearchParams(location.search).get("collection");
var snapshot = null;
var selectedKeys = [];
var explicitlyAdjusted = false;
var candidates = [];
var candidateRatings = /* @__PURE__ */ new Map();
var metadata = null;
var catalog = null;
var settings = null;
var createMode = initialCreateModeState();
var manualPassword = null;
var logDirectoryStatus = {
  configured: false,
  name: null,
  permission: "missing"
};
var followDependencySignature = "";
var followRefreshScheduled = false;
var followCapabilities = null;
var followPreparation = null;
var followPreparationPending = false;
var followPreparationError = null;
var followPreparationRevision = 0;
var pendingFollowOutboxes = [];
var followOutboxesLoaded = false;
var followOutboxBusy = null;
var tmdbResultGate = new LatestResultGate();
var embyResultGate = new LatestResultGate();
var ratingsResultGate = new LatestResultGate();
var quickRetry = new QuickWorkflowRetry(
  (request, failure) => executeWorkflow("taskflow.quickWorkflow", request, failure),
  () => renderCreateState()
);
var bitrateLimitState = createBitrateLimitState({
  get: (key) => chrome.storage.local.get(key),
  set: (items) => chrome.storage.local.set(items)
});
var collectorUnlock = new CollectorUnlockController({
  request: (action, data) => background(action, data),
  redraw: () => renderVersions(),
  hasUsableDirectLinks: (variant) => {
    const hosts = selectedHosts();
    return hosts.length > 0 && hosts.every((host) => selectArchiveLinks(variant.links, [host]).length > 0);
  },
  isActive: (identity, key) => snapshot?.sourceUrl === identity && selectedKeys.includes(key) && !createMode.locked,
  resolved(identity, key, url, links) {
    if (snapshot?.sourceUrl !== identity || !selectedKeys.includes(key)) return;
    const variant = snapshot.variants.find((variant2) => variant2.key === key);
    if (!variant || !variant.collectors?.some((value) => normalizeInteractiveCollectorUrl(value) === url)) return;
    variant.links = [.../* @__PURE__ */ new Set([...variant.links, ...links])];
    variant.collectors = variant.collectors.filter((value) => normalizeInteractiveCollectorUrl(value) !== url);
    variant.linksLoaded = true;
    variant.locked = false;
    if (variant.unsupportedCollectors?.length) variant.linkError = "Altri contenitori non supportati restano esclusi.";
    else delete variant.linkError;
  }
});
window.addEventListener("pagehide", () => collectorUnlock.synchronize("", /* @__PURE__ */ new Set()));
var embyPanel = new EmbyPanelController(
  element("emby-status"),
  (seriesId, seasonId) => background("emby.season", { seriesId, seasonId })
);
embyPanel.setStatus({ state: "idle" });
initializeTooltips(document);
initializeSettingsPanel({
  opener: element("settings-button"),
  panel: element("settings-panel"),
  close: element("settings-close"),
  background: [document.querySelector("body > header"), document.querySelector("body > main")]
});
initializeWebUiVersionCheck({
  button: element("webui-version-check"),
  state: element("webui-version-state")
}, {
  async loadEmbedded() {
    const response = await fetch(chrome.runtime.getURL("taskflow-ui-version.json"), {
      cache: "no-store"
    });
    if (!response.ok) throw new Error(`metadati incorporati HTTP ${response.status}`);
    return response.json();
  }
});
var quickLogButton = element("quick-log-button");
var logDirectorySettings = initializeLogDirectorySettings({
  pathInput: input("log-directory-config"),
  state: element("log-directory-state"),
  chooseButton: element("log-directory-choose")
}, {
  async loadStatus() {
    const [directory, summary, stored] = await Promise.all([
      background("taskflow.logDirectory.status").catch(() => ({ configured: false, name: null, permission: "missing" })),
      background("settings.get"),
      chrome.storage.local.get("jspider.logDirectoryPath")
    ]);
    logDirectoryStatus = directory;
    return {
      ...directory,
      configuredPath: summary.logDirectoryConfig,
      authorizedPath: typeof stored["jspider.logDirectoryPath"] === "string" ? stored["jspider.logDirectoryPath"] : null
    };
  },
  async openPicker(path) {
    await chrome.storage.local.set({ "jspider.logDirectoryDraft": path });
    await chrome.tabs.create({ url: chrome.runtime.getURL("log-directory.html") });
  }
});
initializeDismissiblePopover(
  quickLogButton,
  element("quick-log-panel"),
  document
);
var quickLog = initializeQuickWorkflowLog({
  state: element("quick-log-state"),
  entries: element("quick-log-entries"),
  copyButton: element("quick-log-copy"),
  clearButton: element("quick-log-clear")
}, {
  load: () => background("taskflow.quickWorkflowLog.get"),
  async clear() {
    await background("taskflow.quickWorkflowLog.clear");
  },
  async copy(value) {
    if (!copyText(value)) window.prompt("Copia il log JSON Quick Workflow", value);
  }
});
var refreshQuickLog = () => void quickLog.refresh().catch((reason) => {
  element("quick-log-state").textContent = reason instanceof Error ? reason.message : "Log Quick Workflow non disponibile.";
});
quickLogButton.addEventListener("click", refreshQuickLog);
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes["jspider.configFileRevision"]) {
    void loadSettingsSummary().catch((reason) => status(reason.message, true));
  }
  if (areaName === "local" && changes["jspider.quickWorkflowLog"]) refreshQuickLog();
  if (areaName === "local" && (changes["jspider.logDirectoryName"] || changes["jspider.logDirectoryPath"] || changes["jspider.logDirectoryRevision"])) {
    void logDirectorySettings.refresh().then(renderCreateState);
  }
});
initializeFullWebUiToggle({
  home: element("home-view"),
  panel: element("taskflow-full-panel"),
  button: element("open-taskflow-webui"),
  status: element("status")
}, {
  loadConfiguration: taskFlowConfiguration,
  createUi: async () => {
    await customElements.whenDefined("taskflow-ui");
    return document.createElement("taskflow-ui");
  }
});
async function background(action, data = {}) {
  const response = await chrome.runtime.sendMessage({ target: "background", action, ...data });
  if (!response.ok) {
    const error = new Error(response.error?.message ?? "Operazione non riuscita.");
    Object.assign(error, response.error);
    throw error;
  }
  return response.data;
}
function executeWorkflow(action, data, retryOf) {
  return runWorkflowOperation(settings?.protectedExecution !== false, action, data, background, retryOf);
}
async function page(action, data = {}) {
  return background("page.forward", { request: { action, data: { ...data, ...collectionId ? { collectionId } : {} } } });
}
function status(message, error = false) {
  const node = element("status");
  node.textContent = message;
  node.classList.toggle("error", error);
}
function settingsFields() {
  return {
    tcsFollowBaseUrl: input("tcs-follow-url"),
    tcsFollowCollaborator: input("tcs-follow-collaborator"),
    taskflowBaseUrl: input("taskflow-url"),
    taskflowToken: input("taskflow-token"),
    tmdbCredential: input("tmdb-token"),
    omdbApiKey: input("omdb-api-key"),
    mdblistApiKey: input("mdblist-api-key"),
    amuleBaseUrl: input("amule-url"),
    amulePassword: input("amule-password"),
    prowlarrBaseUrl: input("prowlarr-url"),
    prowlarrApiKey: input("prowlarr-api-key")
  };
}
var seasonFilter = new SeasonFilter(element("season-filter"), () => renderVersions());
function scopedVariants() {
  const variants = snapshot?.variants ?? [];
  seasonFilter.update(snapshot ? collectionId ?? snapshot.siteId + ":" + snapshot.sourceUrl : "", variants, createMode.locked);
  return seasonFilter.filter(variants);
}
function selectedVariants() {
  const selected = new Set(selectedKeys);
  return scopedVariants().filter((variant) => selected.has(variant.key));
}
function selectedHosts() {
  return [
    ...input("filestore").checked ? ["filestore.me"] : [],
    ...input("terabytez").checked ? ["terabytez.org"] : []
  ];
}
function followAvailability() {
  const availability = resolveFollowSeasonAvailability({
    metadata,
    variants: selectedVariants(),
    hosts: selectedHosts(),
    createMode: createMode.selected,
    autodownload: input("autodownload").checked,
    logStatus: logDirectoryStatus,
    tcsConfigured: settings?.tcsFollowConfigured === true
  });
  if (!availability.available) return availability;
  if (!followCapabilities) {
    return { available: false, reason: "Verifica delle capabilities TCS Follow in corso o non riuscita." };
  }
  if (!followOutboxesLoaded) {
    return { available: false, reason: "Caricamento delle outbox TCS Follow in corso." };
  }
  return availability;
}
function currentFollowSignature() {
  return JSON.stringify({
    sourceUrl: snapshot?.sourceUrl,
    metadata,
    variants: selectedVariants().map((variant) => ({
      key: variant.key,
      season: variant.season,
      links: variant.links,
      resolution: variant.technical.resolution
    })),
    hosts: selectedHosts(),
    createMode: createMode.selected,
    autodownload: input("autodownload").checked,
    logDirectoryStatus,
    tcsConfigured: settings?.tcsFollowConfigured,
    capabilities: followCapabilities,
    followOutboxesLoaded,
    pending: pendingFollowOutboxes.map((item) => "document" in item ? [item.fileName, item.document.state] : [item.fileName, item.registrationId, item.state]),
    title: input("title").value
  });
}
function invalidateFollowPreparation() {
  followPreparationRevision += 1;
  followPreparation = null;
  followPreparationPending = false;
  followPreparationError = null;
}
function pendingMatchesRemoteFollow(item, chain) {
  if ("document" in item) return sameRemoteFollowChain(item.document, chain);
  if (!item.chain) return false;
  return sameRemoteFollowChain({ draft: {
    show: { tmdbId: item.chain.tmdbId, season: item.chain.season },
    selection: { hosts: item.chain.hosts, versions: item.chain.sourceVersions.map((version, index) => ({
      ...version,
      quality: item.chain.qualities[index] ?? ""
    })) }
  } }, chain);
}
function syncFollowDependencies() {
  const signature = currentFollowSignature();
  if (signature === followDependencySignature) return;
  followDependencySignature = signature;
  invalidateFollowPreparation();
  if (!input("follow-season").checked || !followAvailability().available || followRefreshScheduled) return;
  followRefreshScheduled = true;
  queueMicrotask(() => {
    followRefreshScheduled = false;
    void refreshFollowPreparation().catch(() => void 0);
  });
}
function renderFollowSeasonState() {
  const checkbox = input("follow-season");
  const availability = followAvailability();
  checkbox.disabled = createMode.locked || !availability.available && !checkbox.checked;
  let text = "Disattivato.";
  let blocking = false;
  let tone = "idle";
  if (!availability.available) {
    text = availability.reason;
    blocking = checkbox.checked;
    tone = "error";
  } else if (checkbox.checked && followPreparationPending) {
    text = "Verifica provenienza e capabilities TCS Follow\u2026";
    blocking = true;
    tone = "active";
  } else if (checkbox.checked && followPreparationError) {
    text = followPreparationError;
    blocking = true;
    tone = "error";
  } else if (checkbox.checked && !followPreparation) {
    text = "Provenienza TCS Follow da verificare.";
    blocking = true;
  } else if (checkbox.checked) {
    text = `Follow remoto S${availability.season} pronto: il primo run invier\xE0 tutti i link selezionati.`;
    tone = "active";
  }
  const container = checkbox.closest(".follow-season-control");
  if (container) container.hidden = createMode.selected !== "quick";
  container?.classList.toggle("active", checkbox.checked && tone === "active");
  container?.classList.toggle("error", checkbox.checked && tone === "error");
  element("follow-season-state").textContent = !checkbox.checked && !availability.available ? availability.reason : text;
  return { blocking: checkbox.checked && blocking };
}
async function followSourceSelections(variants) {
  if (!snapshot) throw new Error("Scheda articolo non disponibile.");
  const resolvedPaths = Object.fromEntries(variants.flatMap((variant) => {
    const submittedLinks = selectArchiveLinks(variant.links, selectedHosts());
    const path = collectorUnlock.resolvedDeliveryPath(snapshot.sourceUrl, variant.key, submittedLinks);
    return path ? [[variant.key, path]] : [];
  }));
  if (collectionId) return background("taskflow.follow.sources", {
    collectionId,
    variants,
    resolvedPaths
  });
  return variants.map((variant) => {
    const resolution = variant.technical.resolution;
    if (resolution !== 1080 && resolution !== 2160) throw new Error("Qualit\xE0 Follow non valida.");
    const deliveryPath = resolvedPaths[variant.key] ?? (() => {
      const articleUrl = snapshot.sourceUrl;
      if (!selectedHosts().every((host) => selectArchiveLinks(variant.links, [host]).length > 0)) {
        throw new Error("Percorso di consegna Follow non risolto.");
      }
      return { type: "direct", entryUrl: articleUrl, lastUnlockedUrl: articleUrl };
    })();
    return {
      key: variant.key,
      siteId: snapshot.siteId,
      articleUrl: snapshot.sourceUrl,
      sourceVariantKey: variant.key,
      quality: `${resolution}p`,
      deliveryPath
    };
  });
}
async function refreshFollowCapabilities() {
  followCapabilities = null;
  if (!settings?.tcsFollowConfigured) return;
  followCapabilities = await background("taskflow.follow.capabilities");
}
async function refreshFollowPreparation() {
  if (!followCapabilities && settings?.tcsFollowConfigured) await refreshFollowCapabilities();
  const availability = followAvailability();
  if (!availability.available) {
    invalidateFollowPreparation();
    renderCreateState();
    return null;
  }
  const revision = ++followPreparationRevision;
  followPreparationPending = true;
  followPreparation = null;
  followPreparationError = null;
  renderCreateState();
  try {
    await refreshFollowCapabilities();
    const validatedMetadata = metadata?.mode === "validated" ? metadata : null;
    if (!followCapabilities || !validatedMetadata) throw new Error("Capabilities TCS Follow non disponibili.");
    const variants = selectedVariants();
    const result = await buildRemoteFollowPreparation({
      registrationId: crypto.randomUUID(),
      metadata: validatedMetadata,
      title: candidates.find((candidate) => candidate.id === validatedMetadata.id)?.title ?? input("title").value.trim(),
      season: availability.season,
      variants,
      hosts: selectedHosts(),
      selections: await followSourceSelections(variants),
      capabilities: followCapabilities
    });
    const chain = {
      tmdbId: result.show.tmdbId,
      season: result.show.season,
      hosts: result.selection.hosts,
      qualities: result.selection.versions.map((version) => version.quality),
      sourceVersions: result.selection.versions.map((version) => ({
        sourceId: version.sourceId,
        sourceVariantKey: version.sourceVariantKey
      }))
    };
    if (pendingFollowOutboxes.some((item) => pendingMatchesRemoteFollow(item, chain))) throw new Error("Esiste gi\xE0 un\u2019outbox incompleta per questa catena Follow.");
    if (revision !== followPreparationRevision) return null;
    followPreparation = result;
    return result;
  } catch (reason) {
    if (revision === followPreparationRevision) followPreparationError = reason instanceof Error ? reason.message : "Preparazione TCS Follow non riuscita.";
    throw reason;
  } finally {
    if (revision === followPreparationRevision) followPreparationPending = false;
    renderCreateState();
  }
}
function renderFollowOutboxes() {
  const container = element("follow-outboxes");
  container.replaceChildren();
  container.hidden = pendingFollowOutboxes.length === 0;
  for (const item of pendingFollowOutboxes) {
    if (!("document" in item)) {
      const row2 = document.createElement("article");
      row2.className = "follow-outbox";
      row2.dataset.followCheckpoint = item.checkpointId;
      const summary2 = document.createElement("p");
      summary2.textContent = item.state === "preparation_pending" ? `${item.fileName} \xB7 workflow ${item.workflowId} \xB7 preparazione_incompleta` : "Checkpoint Follow non valido \xB7 intervento manuale richiesto";
      row2.append(summary2);
      if (item.state === "preparation_pending" && item.registrationId && item.fileName) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary";
        button.textContent = "Riprova preparazione Follow";
        button.setAttribute("aria-label", `${button.textContent}: ${item.fileName} \xB7 ${item.registrationId}`);
        button.disabled = followOutboxBusy !== null;
        button.addEventListener("click", () => {
          if (followOutboxBusy) return;
          followOutboxBusy = item.registrationId;
          renderFollowOutboxes();
          void background("taskflow.follow.retryPreparation", { fileName: item.fileName, registrationId: item.registrationId }).then(() => refreshFollowOutboxes()).catch(() => status("Recupero preparazione TCS Follow non riuscito.", true)).finally(() => {
            followOutboxBusy = null;
            renderFollowOutboxes();
          });
        });
        row2.append(button);
      } else {
        const note = document.createElement("p");
        note.className = "muted small";
        note.textContent = "Il checkpoint non \xE8 utilizzabile automaticamente.";
        row2.append(note);
      }
      container.append(row2);
      continue;
    }
    const row = document.createElement("article");
    row.className = "follow-outbox";
    row.dataset.followOutbox = item.fileName;
    const summary = document.createElement("p");
    summary.textContent = `${item.fileName} \xB7 workflow ${item.document.draft.workflowId} \xB7 ${item.document.state}`;
    row.append(summary);
    const action = followOutboxAction(item.document.state);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary";
      button.textContent = action === "retryStart" ? "Riprova Start" : "Riprova registrazione TCS";
      button.setAttribute("aria-label", `${button.textContent}: ${item.fileName}`);
      button.disabled = followOutboxBusy !== null;
      button.addEventListener("click", () => {
        if (followOutboxBusy) return;
        followOutboxBusy = item.fileName;
        renderFollowOutboxes();
        const backgroundAction = action === "retryStart" ? "taskflow.follow.retryStart" : "taskflow.follow.retryRegistration";
        void background(backgroundAction, { fileName: item.fileName }).then(() => refreshFollowOutboxes()).catch(() => status("Operazione outbox TCS Follow non riuscita.", true)).finally(() => {
          followOutboxBusy = null;
          renderFollowOutboxes();
        });
      });
      row.append(button);
    } else {
      const note = document.createElement("p");
      note.className = "muted small";
      note.textContent = "Conflitto di registrazione: \xE8 richiesto un intervento manuale.";
      row.append(note);
    }
    container.append(row);
  }
}
async function refreshFollowOutboxes() {
  const outboxes = await background("taskflow.follow.pending");
  pendingFollowOutboxes = outboxes;
  followOutboxesLoaded = true;
  renderFollowOutboxes();
  renderCreateState();
}
function recommendation() {
  return recommendVersions(
    scopedVariants(),
    select("profile").value,
    input("limit").value === "" ? null : Number(input("limit").value)
  );
}
function renderVersions() {
  const variants = scopedVariants();
  const container = element("versions");
  container.replaceChildren();
  const thanksPresentation = resolveThanksPresentation(snapshot?.thanksMode);
  const selectionThanksButton = element("thank-selected");
  selectionThanksButton.textContent = thanksPresentation.selectionLabel;
  const selectionThanksContainer = selectionThanksButton.closest(".button-info");
  if (selectionThanksContainer) selectionThanksContainer.hidden = !thanksPresentation.showSelection;
  if (thanksPresentation.showUnlock) {
    collectorUnlock.synchronize("", /* @__PURE__ */ new Set());
    selectedKeys = [];
    explicitlyAdjusted = false;
    const unlockButton = renderUnlockPrompt(document, container, () => {
      unlockButton.disabled = true;
      void unlockVersionContainer().catch((reason) => {
        status(reason instanceof Error ? reason.message : "Ringraziamento non riuscito.", true);
        if (unlockButton.isConnected) unlockButton.disabled = false;
      });
    });
    element("recommendation-notes").textContent = "";
    selectionThanksButton.disabled = true;
    element("filestore-count").textContent = "";
    element("terabytez-count").textContent = "";
    syncPasswordField();
    renderCreateState();
    return;
  }
  const proposal = recommendation();
  selectedKeys = reconcileSelection(
    selectedKeys,
    explicitlyAdjusted,
    variants.map((variant) => variant.key),
    proposal.keys
  );
  const selected = new Set(selectedKeys);
  collectorUnlock.synchronize(snapshot?.sourceUrl ?? "", selected);
  for (const variant of variants) {
    const card = document.createElement("article");
    card.className = "version-card";
    const label = document.createElement("label");
    label.className = "version-choice";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selected.has(variant.key);
    checkbox.addEventListener("change", () => {
      explicitlyAdjusted = true;
      selectedKeys = checkbox.checked ? [.../* @__PURE__ */ new Set([...selectedKeys, variant.key])] : selectedKeys.filter((key) => key !== variant.key);
      renderVersions();
    });
    const title = document.createElement("strong");
    title.textContent = variant.packageName;
    label.append(checkbox, title);
    const technical = renderTechnicalSummary(document, variant.technical);
    const ambiguity = renderResolutionAmbiguity(document, variant.packageName, variant.technical);
    const reason = document.createElement("p");
    reason.className = "version-reason small";
    reason.textContent = proposal.reasons[variant.key] ?? "Scelta manuale.";
    if (variant.locked) reason.textContent += " Ringrazia l\u2019articolo per sbloccare i link.";
    if (variant.linkError) reason.textContent += ` ${variant.linkError}`;
    card.append(label, technical);
    if (collectionId && variant.articleUrl) {
      const origin = document.createElement("a");
      origin.href = variant.articleUrl;
      origin.target = "_blank";
      origin.rel = "noopener noreferrer";
      origin.textContent = "Articolo sorgente \xB7 " + new URL(variant.articleUrl).hostname;
      card.append(origin);
    }
    if (ambiguity) card.append(ambiguity);
    card.append(reason);
    const availability = renderLinkAvailability(document, variant.links);
    if (availability) card.append(availability);
    collectorUnlock.render(card, snapshot?.sourceUrl ?? "", variant, selected.has(variant.key));
    container.append(card);
  }
  element("recommendation-notes").textContent = !variants.length && snapshot?.variants.length ? "Nessuna versione nelle stagioni selezionate." : proposal.notes.join(" ");
  selectionThanksButton.disabled = !snapshot?.supportsThanks && snapshot?.thanksMode !== "validate-selection" || !selectedKeys.length;
  const links = selectedVariants().flatMap((variant) => variant.links);
  element("filestore-count").textContent = `\xB7 ${links.filter((link) => new URL(link).hostname === "filestore.me").length}`;
  element("terabytez-count").textContent = `\xB7 ${links.filter((link) => new URL(link).hostname === "terabytez.org").length}`;
  syncPasswordField();
  renderCreateState();
}
async function unlockVersionContainer() {
  const placeholder = snapshot?.variants.find((variant) => variant.locked);
  if (!placeholder) throw new Error("Contenitore delle versioni non disponibile. Aggiorna la pagina.");
  status("Ringraziamento e caricamento delle versioni\u2026");
  const result = await page("thank", { variantKeys: [placeholder.key] });
  if (result.thanks.failed.length) {
    throw new Error(result.thanks.failed.map((failure) => failure.error).join("; "));
  }
  snapshot = result.context;
  selectedKeys = [];
  explicitlyAdjusted = false;
  renderVersions();
  status(`${snapshot.variants.length} versioni caricate e analizzate.`);
}
function renderCandidates() {
  const results = element("results");
  renderCandidateCards(
    results,
    candidates,
    metadata?.mode === "validated" ? metadata.id : null,
    {
      validate(candidate) {
        metadata = { mode: "validated", id: candidate.id, mediaKind: candidate.mediaKind };
        element("validation-state").textContent = `Validato: ${candidate.title} \xB7 TMDB ${candidate.id}`;
        renderCandidates();
        renderCreateState();
        void checkEmby({ mode: "tmdb", tmdbId: candidate.id, mediaKind: candidate.mediaKind });
      },
      fallback(candidate) {
        metadata = {
          mode: "fallback",
          title: candidate.title,
          year: candidate.year,
          mediaKind: candidate.mediaKind
        };
        element("validation-state").textContent = `Fallback confermato manualmente: ${candidate.title} (${candidate.year}).`;
        renderCandidates();
        renderCreateState();
        void checkEmby({
          mode: "title",
          title: candidate.title,
          ...candidate.year ? { year: Number(candidate.year) } : {},
          mediaKind: candidate.mediaKind
        });
      }
    },
    candidateRatings
  );
}
async function enrichCandidateRatings(current) {
  const result = await ratingsResultGate.run(() => loadCandidateEnrichments(
    current,
    Boolean(settings?.mdblistConfigured),
    (lookupInput) => background("mdblist.lookup", { input: lookupInput }),
    (lookupInput) => background("justwatch.lookup", { input: lookupInput }),
    Boolean(settings?.omdbConfigured),
    (imdbId) => background("omdb.awards", { imdbId })
  ));
  if (!result) return;
  candidateRatings = result;
  renderCandidates();
}
async function checkEmby(input2) {
  embyResultGate.invalidate();
  if (!settings?.embyConfigured || !settings.embyBaseUrl) {
    embyPanel.setStatus({
      state: "unavailable",
      message: "Emby non configurato in config.local.json."
    });
    return;
  }
  embyPanel.setStatus({ state: "checking" });
  try {
    const result = await embyResultGate.run(async () => {
      const url = new URL(settings.embyBaseUrl);
      const originPattern = `${url.protocol}//${url.hostname}/*`;
      const permission = chrome.permissions.request({ origins: [originPattern] });
      if (!await permission) throw new Error("Permesso di collegamento a Emby non concesso.");
      return background("emby.check", { input: input2 });
    });
    if (result) embyPanel.setStatus(result);
  } catch (reason) {
    embyPanel.setStatus({
      state: "unavailable",
      message: reason instanceof Error ? reason.message : "Controllo Emby non riuscito."
    });
  }
}
function applyTmdbResult(result) {
  ratingsResultGate.invalidate();
  candidates = result.candidates;
  candidateRatings = /* @__PURE__ */ new Map();
  metadata = null;
  renderCandidates();
  renderCreateState();
  element("search-status").textContent = candidates.length ? result.method === "imdb" ? "Corrispondenza tramite IMDb trovata \xB7 conferma manualmente il titolo." : `${candidates.length} candidati trovati \xB7 valida manualmente.` : "Nessun candidato trovato. Modifica titolo o anno e ripeti la ricerca.";
  void enrichCandidateRatings(candidates).catch(() => void 0);
}
function clearTmdbSelection() {
  embyResultGate.invalidate();
  ratingsResultGate.invalidate();
  metadata = null;
  candidates = [];
  candidateRatings = /* @__PURE__ */ new Map();
  clearTmdbView({
    results: element("results"),
    validation: element("validation-state")
  });
  embyPanel.setStatus({ state: "idle" });
  renderCreateState();
}
function renderCatalog() {
  const preset = select("workflow-preset");
  const previous = preset.value;
  preset.replaceChildren(new Option("Seleziona un preset TaskFlow", ""));
  for (const item of catalog?.presets ?? []) preset.append(new Option(`${item.name} (${item.code})`, item.code));
  preset.value = resolvePresetSelection(previous, catalog?.presets ?? []);
  const selectedPreset = catalog?.presets.find((item) => item.code === preset.value);
  input("cleanup").checked = resolvePresetCleanup(preset.value, catalog?.presets ?? []);
  element("preset-summary").textContent = selectedPreset ? `Ereditato dal server: ${selectedPreset.tasks.join(" \u2192 ")}` : "Seleziona un preset TaskFlow per usare Quick Workflow.";
  renderCreateState();
}
function syncPasswordField() {
  const resolution = resolveArchivePassword(selectedVariants(), manualPassword);
  input("rar-password").value = resolution.value;
  element("rar-password-state").textContent = resolution.conflict ? "Le versioni selezionate hanno password diverse: inserisci manualmente quella da usare." : resolution.source === "detected" ? "Password rilevata dalle versioni selezionate." : resolution.source === "manual" ? "Password impostata manualmente." : "";
  element("rar-password-state").classList.toggle("error-text", resolution.conflict);
}
function workflowPassword() {
  const resolution = resolveArchivePassword(selectedVariants(), manualPassword);
  if (resolution.conflict) throw new Error("Scegli manualmente la password RAR da usare.");
  return resolution.value;
}
function renderCreateState() {
  element("quick-workflow-retry").hidden = !quickRetry.available;
  input("quick-workflow-resume").disabled = quickRetry.busy;
  element("compare-sites-control").hidden = Boolean(collectionId);
  input("compare-sites").disabled = createMode.locked || !snapshot || !selectedVariants().length;
  if (snapshot) seasonFilter.update(collectionId ?? snapshot.siteId + ":" + snapshot.sourceUrl, snapshot.variants, createMode.locked);
  applyCreateModeView(createMode, {
    quickPanel: element("quick-panel"),
    taskflowPanel: element("taskflow-panel"),
    quickChoice: input("mode-quick"),
    taskflowChoice: input("mode-taskflow")
  });
  const autodownload = input("autodownload").checked;
  const workflowNameValid = Boolean(normalizeWorkflowName(input("workflow-name").value));
  let passwordConflict = true;
  try {
    passwordConflict = resolveArchivePassword(selectedVariants(), manualPassword).conflict;
  } catch {
    passwordConflict = true;
  }
  const validity = resolvePhaseValidity({
    metadataValid: metadata !== null,
    variants: selectedVariants(),
    hosts: selectedHosts(),
    passwordConflict,
    taskflowConfigured: Boolean(settings?.taskflowConfigured),
    workflowNameValid,
    quickPresetRequired: createMode.selected === "quick" && autodownload,
    quickPresetSelected: Boolean(select("workflow-preset").value)
  });
  applyPhaseValidity(validity, {
    phase1: element("phase-1"),
    phase2: element("phase-2"),
    phase3: element("phase-3")
  });
  syncFollowDependencies();
  const followState = renderFollowSeasonState();
  select("workflow-preset").disabled = createMode.locked || !autodownload;
  input("cleanup").disabled = createMode.locked || !autodownload;
  input("quick-workflow").disabled = createMode.locked || !snapshot || !validity.phase3 || followState.blocking || collectorUnlock.busy();
  input("load-packages").disabled = createMode.locked || !snapshot || !validity.phase3 || collectorUnlock.busy();
}
async function readSnapshot(action = "snapshot") {
  tmdbResultGate.invalidate();
  status("Lettura della scheda e delle versioni\u2026");
  const fresh = await page(action);
  const previousIdentity = snapshot ? `${snapshot.siteId}:${snapshot.sourceUrl}` : "";
  const initialCollection = collectionId && snapshot === null;
  snapshot = fresh;
  if (collectionId) {
    if (initialCollection) selectedKeys = fresh.variants.map((variant) => variant.key);
    explicitlyAdjusted = true;
    input("filestore").checked = false;
    input("filestore").disabled = true;
    input("terabytez").checked = true;
    input("terabytez").disabled = true;
  }
  clearTmdbSelection();
  if (previousIdentity && previousIdentity !== `${fresh.siteId}:${fresh.sourceUrl}`) {
    selectedKeys = [];
    explicitlyAdjusted = false;
    manualPassword = null;
    createMode = initialCreateModeState();
    quickRetry.clear();
    element("taskflow-create-slot").replaceChildren();
    element("taskflow-create-state").textContent = "";
  }
  element("source-name").textContent = fresh.siteName.toUpperCase();
  element("source").textContent = `${fresh.title}${fresh.year ? ` (${fresh.year})` : ""} \xB7 ${fresh.variants.length} versioni`;
  input("title").value = fresh.title;
  input("year").value = fresh.year;
  select("kind").value = fresh.mediaKind;
  input("media-id").value = "";
  mediaId.sync();
  if (!input("workflow-name").value) input("workflow-name").value = normalizeWorkflowName(`${fresh.title}_${fresh.year}`);
  element("thanks-hint").textContent = fresh.thanksHint ?? "Le versioni gi\xE0 sbloccate vengono saltate.";
  renderVersions();
  status(fresh.warnings?.length ? fresh.warnings.join(" ") : "Scheda aggiornata.", Boolean(fresh.warnings?.length));
  if (settings?.tmdbConfigured) element("search-status").textContent = "Ricerca TMDB tramite IMDb in corso\u2026";
  try {
    const result = await tmdbResultGate.run(() => autoSearchSnapshot(
      fresh,
      Boolean(settings?.tmdbConfigured),
      (input2) => background("tmdb.search", { input: input2 })
    ));
    if (result) applyTmdbResult(result);
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : "Ricerca TMDB non riuscita.";
    element("search-status").textContent = `Ricerca automatica non riuscita: ${message}`;
  }
}
function settingsFeedback(message, error = false) {
  element("settings-state").textContent = message;
  element("settings-state").classList.toggle("error", error);
}
function applySettingsSummary(summary) {
  fillSettingsFields({
    ...summary,
    tcsFollowBaseUrl: summary.tcsFollowBaseUrl ?? "",
    tcsFollowCollaborator: summary.tcsFollowCollaborator ?? ""
  }, settingsFields());
  const followToken = input("tcs-follow-token");
  followToken.value = "";
  followToken.placeholder = summary.tcsFollowConfigured ? "Token salvato \xB7 digita per sostituire" : "";
  settings = summary;
  input("protected-execution").checked = settings.protectedExecution;
  input("emby-url").value = settings.embyBaseUrl;
  input("emby-token").value = settings.embyToken;
  renderConfigFileLink(settings.configFileLinked);
  input("log-directory-config").value = settings.logDirectoryConfig;
  settingsFeedback(settings.configFileLinked ? "Le modifiche vengono salvate in config.local.json e sincronizzate con il browser." : "Collega config.local.json per poter salvare le modifiche.");
  renderCreateState();
}
async function loadSettingsSummary() {
  applySettingsSummary(await background("settings.get"));
  try {
    await refreshFollowCapabilities();
  } catch {
    followCapabilities = null;
  }
  renderCreateState();
}
async function loadCatalog() {
  if (settings?.taskflowConfigured) {
    try {
      catalog = await background("taskflow.catalog");
      renderCatalog();
    } catch (reason) {
      element("preset-summary").textContent = reason instanceof Error ? reason.message : "Catalogo TaskFlow non disponibile.";
    }
  }
}
async function taskFlowConfiguration() {
  const auth = await background("settings.taskflowToken");
  return {
    apiUrl: auth.baseUrl,
    getAccessToken: async () => (await background("settings.taskflowToken")).token,
    theme: "dark"
  };
}
async function initializeOverlayWidth() {
  await initializeOverlayWidthControl(location.href, {
    container: element("overlay-width-control"),
    select: select("overlay-width")
  }, () => page("overlay.status"));
}
element("global-search").addEventListener("click", () => {
  const sameTitle = snapshot && input("title").value.trim() === snapshot.title.trim() && input("year").value.trim() === snapshot.year && select("kind").value === snapshot.mediaKind;
  const params = new URLSearchParams({ title: input("title").value, year: input("year").value, mediaKind: select("kind").value, profile: select("profile").value, limitMbps: input("limit").value || "0", identifier: input("media-id").value, sourceImdbId: sameTitle ? snapshot?.imdbId ?? "" : "" });
  const exclusions = seasonFilter.getExclusions();
  if (exclusions.length) params.set("seasonExclusions", JSON.stringify(exclusions));
  void chrome.tabs.create({ url: chrome.runtime.getURL("search.html?" + params.toString()) });
});
element("compare-sites").addEventListener("click", () => {
  if (!snapshot || createMode.locked || collectionId) return;
  const button = input("compare-sites");
  button.disabled = true;
  const sameTitle = input("title").value.trim() === snapshot.title.trim() && input("year").value.trim() === snapshot.year && select("kind").value === snapshot.mediaKind;
  const validated = metadata?.mode === "validated" ? metadata : null;
  const candidate = validated ? candidates.find((candidate2) => candidate2.id === validated.id && candidate2.mediaKind === validated.mediaKind) : void 0;
  const imdbId = candidate?.imdbUrl.match(/\/title\/(tt\d+)/)?.[1] || (sameTitle ? snapshot.imdbId : "");
  const query = { title: input("title").value.trim(), year: input("year").value.trim(), mediaKind: select("kind").value, profile: select("profile").value, limitMbps: Number(input("limit").value) || 0, ...imdbId ? { imdbId } : {} };
  void background("comparison.open", { query, snapshot, keys: selectedVariants().map((variant) => variant.key), seasonExclusions: seasonFilter.getExclusions() }).catch((reason) => status(reason.message, true)).finally(renderCreateState);
});
element("refresh").addEventListener("click", () => void readSnapshot("refresh").catch((reason) => status(reason.message, true)));
select("profile").addEventListener("change", () => {
  explicitlyAdjusted = false;
  renderVersions();
});
input("limit").addEventListener("input", () => {
  explicitlyAdjusted = false;
  renderVersions();
  void bitrateLimitState.save(input("limit").value).catch((reason) => {
    console.warn("JSpider: limite bitrate non salvato.", reason);
  });
});
for (const id of ["filestore", "terabytez"]) input(id).addEventListener("input", () => {
  invalidateFollowPreparation();
  renderVersions();
});
input("workflow-name").addEventListener("input", renderCreateState);
input("autodownload").addEventListener("change", renderCreateState);
input("follow-season").addEventListener("change", () => {
  invalidateFollowPreparation();
  renderCreateState();
  if (input("follow-season").checked && followAvailability().available) {
    void refreshFollowPreparation().catch(() => void 0);
  }
});
select("workflow-preset").addEventListener("change", renderCatalog);
input("rar-password").addEventListener("input", () => {
  manualPassword = input("rar-password").value;
  syncPasswordField();
  renderCreateState();
});
for (const [id, mode] of [["mode-quick", "quick"], ["mode-taskflow", "taskflow"]]) {
  input(id).addEventListener("change", () => {
    createMode = selectCreateMode(createMode, mode);
    renderCreateState();
  });
}
select("overlay-width").addEventListener("change", () => {
  void page("overlay.resize", {
    width: Number(select("overlay-width").value)
  }).then((result) => {
    select("overlay-width").value = String(result.width);
  }).catch((reason) => status(reason instanceof Error ? reason.message : "Larghezza non aggiornata.", true));
});
for (const id of ["title", "year", "kind", "media-id"]) element(id).addEventListener("input", () => {
  mediaId.sync();
  tmdbResultGate.invalidate();
  clearTmdbSelection();
});
async function searchMetadata(mode) {
  const sameTitle = snapshot && input("title").value.trim() === snapshot.title.trim() && input("year").value.trim() === snapshot.year && select("kind").value === snapshot.mediaKind;
  const request = mediaId.read(mode, sameTitle ? snapshot?.imdbId ?? "" : "");
  if (!request.identifier && !element("search-form").reportValidity()) return;
  clearTmdbSelection();
  element("search-status").textContent = request.identifier ? "Ricerca dell\u2019ID in corso\u2026" : "Ricerca TMDB in corso\u2026";
  const result = await tmdbResultGate.run(() => background("tmdb.search", { input: request }));
  if (!result) return;
  if (request.identifier && result.candidates.length === 1) mediaId.apply(result.candidates[0]);
  applyTmdbResult(result);
}
function showMetadataError(reason) {
  const message = reason instanceof Error ? reason.message : String(reason);
  element("search-status").textContent = message;
  status(message, true);
}
element("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void searchMetadata("title").catch(showMetadataError);
});
element("imdb-search").addEventListener("click", () => {
  void searchMetadata("auto").catch(showMetadataError);
});
element("thank-selected").addEventListener("click", () => {
  void (async () => {
    if (!shouldSubmitSelectionThanks(snapshot?.thanksMode)) {
      const validationError = validateUnlockedSelection(selectedVariants());
      if (validationError) throw new Error(validationError);
      status(`${selectedKeys.length} versioni selezionate confermate.`);
      return;
    }
    status("Ringraziamento e rilettura dei link\u2026");
    const result = await page("thank", { variantKeys: selectedKeys });
    snapshot = result.context;
    selectedKeys = applyThankReplacements(selectedKeys, result.thanks.replacements ?? {}, snapshot.variants.map((variant) => variant.key));
    explicitlyAdjusted = true;
    renderVersions();
    status(`Ringraziate: ${result.thanks.thanked.length} \xB7 gi\xE0 sbloccate: ${result.thanks.already.length} \xB7 errori: ${result.thanks.failed.length}`, Boolean(result.thanks.failed.length));
  })().catch((reason) => status(reason.message, true));
});
element("link-config").addEventListener("click", () => {
  void chrome.tabs.create({ url: chrome.runtime.getURL("settings-file.html") });
});
element("settings-button").addEventListener("click", () => {
  void loadSettingsSummary().catch((reason) => settingsFeedback(reason.message, true));
});
element("settings-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const save = element("settings-save");
  if (save.disabled) return;
  save.disabled = true;
  save.textContent = "Salvataggio\u2026";
  settingsFeedback("Salvataggio in config.local.json\u2026");
  void (async () => {
    assertCompatibleSettingsFields(settings, settingsFields());
    const visibleSettings = readSettingsFields(settingsFields());
    const baseUrl = normalizeTaskFlowBaseUrl(visibleSettings.taskflowBaseUrl.trim());
    const url = new URL(baseUrl);
    const originPattern = `${url.protocol}//${url.hostname}/*`;
    const origins = visibleSettings.taskflowToken.trim() ? [originPattern] : [];
    const followToken = input("tcs-follow-token").value.trim();
    const followUrl = visibleSettings.tcsFollowBaseUrl.trim();
    const followUrlChanged = followUrl !== (settings?.tcsFollowBaseUrl ?? "").trim();
    if (followUrl && (followToken || followUrlChanged && settings?.tcsFollowConfigured)) {
      origins.push(tcsFollowOriginPattern(followUrl));
    }
    if (origins.length && !await chrome.permissions.request({ origins: [...new Set(origins)] })) {
      throw new Error("Permesso di collegamento al servizio non concesso.");
    }
    const patch = {
      ...followToken ? { tcsFollowToken: followToken } : {},
      ...visibleSettings,
      taskflowBaseUrl: baseUrl,
      protectedExecution: input("protected-execution").checked,
      embyBaseUrl: input("emby-url").value,
      embyToken: input("emby-token").value,
      _logDirectory: input("log-directory-config").value
    };
    applySettingsSummary(await background("settings.save", { settings: patch }));
    invalidateFollowPreparation();
    try {
      await refreshFollowCapabilities();
    } catch {
      followCapabilities = null;
    }
    renderCreateState();
    settingsFeedback("Impostazioni salvate in config.local.json e sincronizzate con il browser.");
    void loadCatalog().catch(() => void 0);
    void logDirectorySettings.refresh().catch(() => void 0);
  })().catch((reason) => settingsFeedback(reason instanceof Error ? reason.message : String(reason), true)).finally(() => {
    save.disabled = false;
    save.textContent = "Salva impostazioni";
  });
});
function reportSubmissionError(reason) {
  const detail = reason.analysis?.failures?.map((failure) => `${failure.inputName}: ${failure.error ?? "errore"}`).join("; ");
  status(`${reason.message}${detail ? ` ${detail}` : ""}`, true);
}
function reportQuickResult(result) {
  if (result.submissionOnly) {
    status(`Submission completata: ${result.submission.outcomes.length} pacchetti lasciati nel LinkGrabber.`);
    return;
  }
  if (!result.createdWorkflow) throw new Error("TaskFlow non ha restituito il workflow creato.");
  if (result.startError) {
    status(result.followCheckpoint ? `Workflow ${result.createdWorkflow.id} creato. Preparazione Follow incompleta: usa Riprova preparazione Follow.` : result.followOutbox ? `Workflow ${result.createdWorkflow.id} creato, ma Start non riuscito. Usa Riprova Start nell\u2019outbox Follow.` : `Workflow ${result.createdWorkflow.id} creato, ma Start non riuscito: ${result.startError.message ?? "errore"}. Aprilo nella WebUI e riprova soltanto Start, senza reinviare i package.`, true);
  } else {
    status(`Workflow ${result.createdWorkflow.id} creato e avviato \xB7 stato ${result.startedWorkflow?.status ?? "accettato"}.`);
  }
  if (result.followOutbox || result.followCheckpoint) void refreshFollowOutboxes();
}
element("quick-workflow-resume").addEventListener("click", () => {
  if (!quickRetry.available || quickRetry.busy) return;
  status("Ripresa della Submission originale in corso\u2026");
  void quickRetry.resume().then(reportQuickResult).catch(reportSubmissionError);
});
element("quick-workflow").addEventListener("click", () => {
  void (async () => {
    if (createMode.selected !== "quick" || createMode.locked) return;
    const autodownload = input("autodownload").checked;
    if (autodownload && !metadata) throw new Error("Valida un candidato TMDB o conferma il fallback.");
    const sourceUrl2 = snapshot?.sourceUrl;
    if (!sourceUrl2) throw new Error("Leggi la scheda articolo prima di Quick Workflow.");
    const variants = selectedVariants();
    const hosts = selectedHosts();
    let remoteFollow;
    if (input("follow-season").checked) {
      const prepared = await refreshFollowPreparation();
      if (!prepared) throw new Error("La provenienza TCS Follow \xE8 cambiata: riprova Quick Workflow.");
      remoteFollow = prepared;
    }
    const preset = autodownload ? requireQuickWorkflowPreset(select("workflow-preset").value) : select("workflow-preset").value;
    const workflow = autodownload ? {
      workflowName: requireWorkflowName(input("workflow-name").value),
      metadata,
      password: workflowPassword(),
      cleanupOnSuccess: input("cleanup").checked,
      preset
    } : void 0;
    createMode = lockCreateMode(createMode);
    renderCreateState();
    status(autodownload ? "Quick Workflow: Submission \u2192 Create \u2192 Start in corso. Non ripetere l\u2019invio." : "Submission al LinkGrabber in corso. Non ripetere l\u2019invio.");
    const result = await quickRetry.start({
      variants,
      hosts,
      autodownload,
      sourceUrl: sourceUrl2,
      ...collectionId ? { collectionId } : {},
      ...remoteFollow ? { remoteFollow } : {},
      ...workflow ? { workflow } : {}
    });
    reportQuickResult(result);
  })().catch((reason) => reportSubmissionError(reason));
});
element("load-packages").addEventListener("click", () => {
  void (async () => {
    if (createMode.selected !== "taskflow" || createMode.locked) return;
    if (!metadata) throw new Error("Valida un candidato TMDB o conferma il fallback.");
    const variants = selectedVariants();
    const hosts = selectedHosts();
    const workflowName = requireWorkflowName(input("workflow-name").value);
    const password = workflowPassword();
    createMode = lockCreateMode(createMode);
    renderCreateState();
    status("Caricamento package su JD in corso. Non ripetere l\u2019invio.");
    const submission = await executeWorkflow("taskflow.loadPackages", {
      variants,
      hosts,
      ...collectionId ? { collectionId } : {}
    });
    await customElements.whenDefined("taskflow-ui");
    const ui = document.createElement("taskflow-ui");
    element("taskflow-create-slot").replaceChildren(ui);
    const tmdb = metadata.mode === "validated" ? { tmdb_id: metadata.id } : { title: metadata.title, year: Number(metadata.year) };
    await openTaskFlowCreate(ui, {
      packageIds: submission.taskflowIds,
      workflowName,
      mediaKind: metadata.mediaKind,
      tmdb,
      password
    }, await taskFlowConfiguration());
    element("taskflow-create-state").textContent = `${submission.outcomes.length} package caricati su JD. Completa il workflow nella WebUI.`;
    status("Package caricati su JD. La WebUI Create \xE8 pronta.");
  })().catch((reason) => reportSubmissionError(reason));
});
void (async () => {
  input("limit").value = await bitrateLimitState.load().catch(() => "");
  await runSidebarStartup({
    loadSettings: loadSettingsSummary,
    initializeOverlayWidth,
    loadCatalog,
    refreshOptionalStatus: async () => {
      await logDirectorySettings.refresh();
      if (logDirectoryStatus.configured) await refreshFollowOutboxes().catch(() => void 0);
      renderCreateState();
    },
    readSnapshot
  });
})().catch((reason) => status(reason instanceof Error ? reason.message : "Avvio JSpider non riuscito.", true));
