"use strict";
(() => {
  // src/amule/config.json
  var config_default = {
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

  // src/amule/webui.ts
  function waitFor(doc, read, deadline) {
    return new Promise((resolve, reject) => {
      const timer = setInterval(check, config_default.pollMs);
      function check() {
        try {
          const value = read();
          if (value !== null) {
            clearInterval(timer);
            resolve(value);
          } else if (Date.now() >= deadline) {
            clearInterval(timer);
            reject(new Error("Esito della ricerca aMule non verificato. Controlla la WebUI prima di ripetere la ricerca."));
          }
        } catch (reason) {
          clearInterval(timer);
          reject(reason);
        }
      }
      check();
    });
  }
  async function waitForAmuleInterface(doc, timeoutMs = config_default.bridgeTimeoutMs) {
    await waitFor(doc, () => doc.querySelector(config_default.selectors.form) || doc.querySelector(config_default.selectors.login), Date.now() + timeoutMs);
  }
  async function launchNativeAmuleSearch(doc, query, timeoutMs = config_default.bridgeTimeoutMs) {
    if (!query.trim() || query.length > config_default.maxQueryLength) throw new Error("Query aMule non valida.");
    const win = doc.defaultView;
    const deadline = Date.now() + timeoutMs;
    if (win.location.hash !== "#/search") win.location.hash = "#/search";
    const form = await waitFor(doc, () => {
      if (doc.querySelector(config_default.selectors.login)) throw new Error("La WebUI aMule richiede il login. Verifica la password e i cookie del browser, poi riapri la WebUI.");
      if (doc.body.classList.contains("role-guest")) throw new Error("aMule \xE8 in sola lettura: serve la password admin.");
      const form2 = doc.querySelector(config_default.selectors.form), type2 = form2?.querySelector(config_default.selectors.type), input2 = form2?.querySelector(config_default.selectors.query);
      return form2 && input2 && type2 && [...type2.options].some((option) => option.value === config_default.searchType) ? form2 : null;
    }, deadline);
    const input = form.querySelector(config_default.selectors.query), type = form.querySelector(config_default.selectors.type);
    const previous = new Set(doc.querySelectorAll(config_default.selectors.tab));
    input.value = query;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    type.value = config_default.searchType;
    type.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((resolve) => win.setTimeout(resolve, 0));
    form.requestSubmit();
    await waitFor(doc, () => [...doc.querySelectorAll(config_default.selectors.selectedTab)].find((tab) => !previous.has(tab) && tab.title.startsWith(query + " \xB7 ")) ?? null, deadline);
  }

  // src/search/audio-md.ts
  var releaseMarker = /^(?:19\d{2}|20\d{2}|s\d{1,2}(?:e\d{1,3})*|\d{1,2}x\d{1,3}|(?:2160|1080|720|576|480)[pi]|[48]k|uhd|webdl|webrip|bluray|bdrip|brrip|hdtv|dvdrip|hdrip|ac3|eac3|aac|dts(?:hd)?|hevc|[xh]26[45]|av1)$/;
  var languageTag = /^(?:ita|italian|eng|multi|dual)$/;
  function tokens(label) {
    return label.normalize("NFKD").replace(new RegExp("\\p{M}", "gu"), "").toLowerCase().replace(/\bm\.\s*d\b/g, "md").replace(/\bweb[.\s_-]+(dl|rip)\b/g, "web$1").replace(/\be[.\s_-]+ac[.\s_-]*3\b/g, "eac3").replace(/\bac[.\s_-]+3\b/g, "ac3").match(/[\p{L}\p{N}]+/gu) ?? [];
  }
  function hasMdAudioTag(releaseName, title) {
    const words = tokens(releaseName);
    if (!words.includes("md")) return false;
    const titleWords = tokens(title);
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

  // src/amule/audio-md.ts
  var nameCells = "section.net-pane table.data.virtual tbody td.name";
  var hiddenAttribute = "data-jspider-md-audio";
  function hideAmuleMdAudio(doc, title) {
    const reveal = (row) => {
      row.style.removeProperty("visibility");
      row.removeAttribute(hiddenAttribute);
    };
    const update = () => {
      const inSearch = Boolean(doc.querySelector("form.search-form"));
      for (const cell of doc.querySelectorAll(nameCells)) {
        const row = cell.closest("tr");
        if (!row) continue;
        const names = cell.querySelector('select[name="alt_name"]');
        const selectedName = names?.options[names.selectedIndex]?.text;
        if (inSearch && hasMdAudioTag(selectedName ?? cell.textContent ?? "", title)) {
          row.style.visibility = "hidden";
          row.setAttribute(hiddenAttribute, "");
        } else if (row.hasAttribute(hiddenAttribute)) reveal(row);
      }
    };
    const observer = new MutationObserver(update);
    observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
    doc.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      doc.removeEventListener("change", update);
      doc.querySelectorAll(`[${hiddenAttribute}]`).forEach(reveal);
    };
  }

  // src/amule/webui-entry.ts
  function installAmuleWebUiBridge(owner, parentOrigin, nonce, ports = { ready: () => waitForAmuleInterface(owner.document), search: (query) => launchNativeAmuleSearch(owner.document, query) }) {
    const runs = /* @__PURE__ */ new Map();
    let clearAudioFilter;
    const reply = (value) => owner.parent.postMessage({ channel: config_default.channel, nonce, ...value }, parentOrigin);
    const ready = ports.ready();
    const announce = () => {
      void ready.then(() => reply({ type: "ready" }), () => void 0);
    };
    const listener = (event) => {
      if (event.source !== owner.parent || event.origin !== parentOrigin || event.data?.channel !== config_default.channel || event.data.nonce !== nonce) return;
      if (event.data.type === "ping") {
        announce();
        return;
      }
      if (event.data.type === "audio-md-filter") {
        const { enabled, title } = event.data;
        if (typeof enabled !== "boolean" || typeof title !== "string" || title.length > config_default.maxQueryLength) return;
        clearAudioFilter?.();
        clearAudioFilter = enabled ? hideAmuleMdAudio(owner.document, title) : void 0;
        return;
      }
      const { id, query } = event.data;
      if (event.data.type !== "search" || typeof id !== "string" || id.length > 100 || typeof query !== "string" || query.length > config_default.maxQueryLength) return;
      let run = runs.get(id);
      if (!run) {
        if (runs.size > 50) {
          reply({ type: "result", id, ok: false, error: "Riapri la WebUI aMule prima di avviare altre ricerche." });
          return;
        }
        run = ports.search(query).then(() => ({ ok: true }), (reason) => ({ ok: false, error: reason instanceof Error ? reason.message : "Ricerca aMule non verificata. Controlla la WebUI prima di ripetere." }));
        runs.set(id, run);
      }
      void run.then((result) => reply({ type: "result", id, ...result }));
    };
    owner.addEventListener("message", listener);
    announce();
    return () => {
      owner.removeEventListener("message", listener);
      clearAudioFilter?.();
    };
  }
  if (window.parent !== window) {
    const nonce = new URL(location.href).searchParams.get(config_default.refreshParameter);
    if (nonce) installAmuleWebUiBridge(window, "chrome-extension://" + chrome.runtime.id, nonce);
  }
})();
