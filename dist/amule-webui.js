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

  // src/amule/webui-entry.ts
  function installAmuleWebUiBridge(owner, parentOrigin, nonce, ports = { ready: () => waitForAmuleInterface(owner.document), search: (query) => launchNativeAmuleSearch(owner.document, query) }) {
    const runs = /* @__PURE__ */ new Map();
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
    return () => owner.removeEventListener("message", listener);
  }
  if (window.parent !== window) {
    const nonce = new URL(location.href).searchParams.get(config_default.refreshParameter);
    if (nonce) installAmuleWebUiBridge(window, "chrome-extension://" + chrome.runtime.id, nonce);
  }
})();
