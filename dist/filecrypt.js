"use strict";
(() => {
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

  // src/collectors/filecrypt/links.ts
  function readEncryptedPageLinks(document2) {
    const form = document2.querySelector("#cnl_btn")?.closest("form");
    if (!form) return null;
    const value = form.getAttribute("onsubmit") ?? "";
    const match = value.match(/\bCNLPOP\(\s*['"][a-f0-9]+['"]\s*,\s*['"]([a-f0-9]{32})['"]\s*,\s*['"]([A-Za-z0-9+/=]+)['"]/i);
    if (!match || match[2].length > config_default.maxPayloadBytes * 2) {
      throw new Error("Filecrypt: formato dei dati cifrati non riconosciuto.");
    }
    return { keyHex: match[1], data: match[2] };
  }
  async function decryptPageLinks(payload, subtle = crypto.subtle) {
    if (!/^[a-f0-9]{32}$/i.test(payload.keyHex) || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload.data) || payload.data.length > config_default.maxPayloadBytes * 2) throw new Error("Filecrypt: dati cifrati non validi.");
    const keyBytes = Uint8Array.from(payload.keyHex.match(/../g), (pair) => parseInt(pair, 16));
    const encrypted = Uint8Array.from(atob(payload.data), (character) => character.charCodeAt(0));
    if (!encrypted.length || encrypted.length % 16 || encrypted.length > config_default.maxPayloadBytes) {
      throw new Error("Filecrypt: lunghezza dei dati cifrati non valida.");
    }
    const key = await subtle.importKey("raw", keyBytes, "AES-CBC", false, ["encrypt", "decrypt"]);
    const padding = new Uint8Array(await subtle.encrypt(
      { name: "AES-CBC", iv: encrypted.slice(-16) },
      key,
      new Uint8Array(0)
    ));
    const input = new Uint8Array(encrypted.length + padding.length);
    input.set(encrypted);
    input.set(padding, encrypted.length);
    const plain = await subtle.decrypt({ name: "AES-CBC", iv: keyBytes }, key, input);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(plain).replace(/[\x00-\x1f]+$/, "");
    const values = text.split(/[\r\n\x00]+/).map((value) => value.trim()).filter(Boolean);
    if (values.length > config_default.maxLinks) throw new Error("Filecrypt: troppi link nel contenitore.");
    const links = [...new Set(values.map(normalizeArchiveUrl).filter((url) => url !== null))];
    if (!links.length) throw new Error("Filecrypt non contiene link diretti Filestore o Terabytez supportati.");
    return links;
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

  // src/collectors/filecrypt/index.ts
  var original = normalizeFilecryptUrl(location.href);
  if (original) {
    chrome.runtime.onMessage.addListener((message, _sender, respond) => {
      if (message.target !== "filecrypt" || message.action !== "read") return void 0;
      void (async () => {
        if (normalizeFilecryptUrl(location.href) !== original) throw new Error("La pagina Filecrypt \xE8 cambiata.");
        const payload = readEncryptedPageLinks(document);
        if (payload) return { state: "ready", links: await decryptPageLinks(payload) };
        if (document.querySelector('a[href*="/Link/"]') && !document.querySelector("#cform,.cutcaptcha")) {
          throw new Error("Filecrypt sbloccato, ma i dati dei link non sono riconosciuti.");
        }
        return { state: "waiting", message: "Completa la verifica nella scheda Filecrypt. JSpider recuperer\xE0 i link automaticamente." };
      })().then(
        (data) => respond({ ok: true, data }),
        (reason) => respond({ ok: false, error: { message: reason instanceof Error ? reason.message : "Lettura Filecrypt non riuscita." } })
      );
      return true;
    });
  }
})();
