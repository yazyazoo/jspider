"use strict";
(() => {
  // src/collectors/public-reader.ts
  function registerPublicReader(target, label, normalizeUrl, readLinks) {
    const original = normalizeUrl(location.href);
    if (!original) return;
    chrome.runtime.onMessage.addListener((message, _sender, respond) => {
      if (message.target !== target || message.action !== "read") return;
      try {
        if (normalizeUrl(location.href) !== original) throw new Error(`La pagina ${label} \xE8 cambiata.`);
        respond({ ok: true, data: { state: "ready", links: readLinks(document) } });
      } catch (reason) {
        respond({ ok: false, error: { message: reason instanceof Error ? reason.message : `Lettura ${label} non riuscita.` } });
      }
    });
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

  // src/collectors/keepshield/config.json
  var config_default = {
    origins: ["https://www.keepshield.org", "https://keepshield.org"],
    matches: ["https://www.keepshield.org/safe/*", "https://keepshield.org/safe/*"],
    containerPath: "^/safe/[a-z0-9]{8}$",
    maxLinks: 500
  };

  // src/collectors/keepshield/protocol.ts
  function normalizeKeepshieldUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url = new URL(value);
      if (!config_default.origins.includes(url.origin) || url.username || url.password || url.search || url.hash || !new RegExp(config_default.containerPath, "i").test(url.pathname) || url.href !== value) return null;
      return config_default.origins[0] + url.pathname;
    } catch {
      return null;
    }
  }
  function readKeepshieldLinks(document2) {
    const links = [...new Set([...document2.querySelectorAll("a[href]")].map((anchor) => normalizeArchiveUrl(anchor.getAttribute("href"))).filter((url) => url !== null))];
    if (links.length > config_default.maxLinks) throw new Error("KeepShield contiene troppi link.");
    if (!links.length) throw new Error("KeepShield non contiene link diretti Filestore o Terabytez supportati.");
    return links;
  }

  // src/collectors/keepshield/index.ts
  registerPublicReader("keepshield", "KeepShield", normalizeKeepshieldUrl, readKeepshieldLinks);
})();
