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

  // src/collectors/controlc/config.json
  var config_default = {
    origin: "https://controlc.com",
    matches: [
      "https://controlc.com/*"
    ],
    containerPath: "^/[a-z0-9]{8}$",
    pasteSelector: ".paste-content",
    maxLinks: 500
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

  // src/collectors/controlc/protocol.ts
  function normalizeControlcUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url = new URL(value);
      if (url.origin !== config_default.origin || url.username || url.password || url.search || url.hash || !new RegExp(config_default.containerPath, "i").test(url.pathname) || url.href !== value) return null;
      return url.href;
    } catch {
      return null;
    }
  }
  function readControlcLinks(document2) {
    const paste = document2.querySelector(config_default.pasteSelector);
    if (!paste) throw new Error("Pagina ControlC non riconosciuta.");
    const walker = document2.createTreeWalker(paste, NodeFilter.SHOW_TEXT);
    const values = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) values.push(node.textContent ?? "");
    const links = [...new Set(values.flatMap((value) => value.match(/https:\/\/[^\s<>"']+/g) ?? []))].map(normalizeArchiveUrl).filter((value) => value !== null);
    if (links.length > config_default.maxLinks) throw new Error("ControlC contiene troppi link.");
    if (!links.length) throw new Error("ControlC non contiene link diretti Filestore o Terabytez supportati.");
    return links;
  }

  // src/collectors/controlc/index.ts
  registerPublicReader("controlc", "ControlC", normalizeControlcUrl, readControlcLinks);
})();
