"use strict";
(() => {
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
    pollMs: 1500,
    sessionTimeoutMs: 3e5,
    readyTimeoutMs: 15e3,
    linkSelectors: [
      ".livelbl a[href]",
      "textarea.link_textarea",
      ".lcf .lcf-lb .lcf-l a[href]"
    ]
  };

  // src/domain/archive-links.ts
  var ARCHIVE_HOSTS = ["filestore.me", "terabytez.org"];
  function normalizeArchiveUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url2 = new URL(value);
      const knownHost = ARCHIVE_HOSTS.includes(url2.hostname);
      const directArchive = /\.(?:rar|rev)$/i.test(url2.pathname);
      const bareFileId = /^\/[a-z0-9]{12}\/?$/i.test(url2.pathname) && !url2.search && !url2.hash;
      if (url2.protocol !== "https:" || !knownHost || url2.port || url2.username || url2.password) {
        return null;
      }
      return directArchive || bareFileId ? url2.href : null;
    } catch {
      return null;
    }
  }

  // src/collectors/keeplinks/protocol.ts
  function normalizeKeeplinksUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url2 = new URL(value);
      if (!config_default.origins.includes(url2.origin) || url2.username || url2.password || url2.port || url2.search || url2.hash || !new RegExp(config_default.containerPath, "i").test(url2.pathname)) return null;
      return config_default.origins[0] + url2.pathname;
    } catch {
      return null;
    }
  }
  function readKeeplinksLinks(document2) {
    const values = [...document2.querySelectorAll(config_default.linkSelectors.join(", "))].flatMap((node) => node instanceof HTMLTextAreaElement ? [node.value] : [node.getAttribute("href") ?? ""]);
    return [...new Set(values.flatMap((value) => value.match(/https:\/\/[^\s<>"']+/g) ?? []).map(normalizeArchiveUrl).filter((value) => value !== null))];
  }

  // src/collectors/keeplinks/index.ts
  var url = normalizeKeeplinksUrl(location.href);
  if (url) {
    chrome.runtime.onMessage.addListener((message, _sender, respond) => {
      if (message.target !== "keeplinks" || message.action !== "read") return void 0;
      void (async () => {
        if (normalizeKeeplinksUrl(location.href) !== url) throw new Error("La scheda Keeplinks \xE8 cambiata.");
        const links = readKeeplinksLinks(document);
        return links.length ? { state: "ready", links } : { state: "waiting", message: "Completa la verifica nella scheda Keeplinks. JSpider recuperer\xE0 i link automaticamente." };
      })().then(
        (data) => respond({ ok: true, data }),
        (error) => respond({ ok: false, error: { message: error instanceof Error ? error.message : "Lettura Keeplinks non riuscita." } })
      );
      return true;
    });
  }
})();
