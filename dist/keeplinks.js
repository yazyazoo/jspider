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
  function protectedForm(document2, containerUrl) {
    const form = document2.querySelector("form#frmprotect");
    if (!form || new URL(form.getAttribute("action") || containerUrl, containerUrl).href !== containerUrl || form.method.toLowerCase() !== "post") {
      throw new Error("Modulo Keeplinks non riconosciuto: nessun dato inviato.");
    }
    return form;
  }
  function captchaUrl(document2, containerUrl) {
    const image = document2.querySelector("img#captcha");
    const url2 = image ? new URL(image.getAttribute("src") ?? "", containerUrl) : null;
    if (!url2 || url2.origin !== new URL(containerUrl).origin || url2.pathname !== config_default.captchaPath) {
      throw new Error("Questa protezione Keeplinks non \xE8 supportata dalla prova.");
    }
    url2.search = "?jspider=" + crypto.randomUUID();
    return url2.href;
  }

  // src/collectors/keeplinks/agent.ts
  var KeeplinksAgent = class {
    constructor(containerUrl, document2, request = (input, init) => globalThis.fetch(input, init)) {
      this.containerUrl = containerUrl;
      this.request = request;
      if (normalizeKeeplinksUrl(containerUrl) !== containerUrl) throw new Error("Contenitore Keeplinks non valido.");
      this.current = document2;
    }
    containerUrl;
    request;
    current;
    async readResponse(response, phase) {
      if (!response.ok) throw new Error("Keeplinks \xB7 " + phase + ": HTTP " + response.status);
      const html = await response.text();
      if (new TextEncoder().encode(html).length > config_default.maxHtmlBytes) throw new Error("Risposta Keeplinks troppo grande.");
      this.current = new DOMParser().parseFromString(html, "text/html");
    }
    async verifyContainer() {
      const response = await this.request(this.containerUrl, {
        method: "GET",
        credentials: "include",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(config_default.timeoutMs)
      });
      await this.readResponse(response, "Verifica contenitore");
    }
    async post(form, code) {
      const phase = code === void 0 ? "Proceed" : "Conferma codice";
      const body = new FormData(form);
      if (code !== void 0) body.set("captcha_cool", code);
      let response;
      try {
        response = await this.request(this.containerUrl, {
          method: "POST",
          credentials: "include",
          redirect: "manual",
          body,
          signal: AbortSignal.timeout(config_default.timeoutMs)
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Richiesta non riuscita";
        try {
          await this.verifyContainer();
          if (readKeeplinksLinks(this.current).length || this.current.querySelector('input[name="captcha_cool"]')) return;
        } catch (verificationError) {
          throw new Error("Keeplinks \xB7 " + phase + ": " + message + ". Verifica GET: " + (verificationError instanceof Error ? verificationError.message : "non riuscita"));
        }
        throw new Error("Keeplinks \xB7 " + phase + ": " + message + ". Nessun nuovo invio automatico.");
      }
      if (response.type === "opaqueredirect" || response.status >= 300 && response.status < 400) {
        await this.verifyContainer();
        return;
      }
      await this.readResponse(response, phase);
    }
    async challenge(message) {
      let response;
      try {
        response = await this.request(captchaUrl(this.current, this.containerUrl), {
          credentials: "include",
          redirect: "error",
          cache: "no-store",
          signal: AbortSignal.timeout(config_default.timeoutMs)
        });
      } catch (error) {
        throw new Error("Keeplinks \xB7 Immagine CAPTCHA: " + (error instanceof Error ? error.message : "richiesta non riuscita"));
      }
      if (!response.ok) throw new Error("Immagine CAPTCHA non disponibile: HTTP " + response.status);
      const blob = await response.blob();
      if (!/^image\/(?:png|jpeg|gif|webp)$/i.test(blob.type) || blob.size > config_default.maxImageBytes) {
        throw new Error("Immagine CAPTCHA non valida.");
      }
      const image = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Immagine CAPTCHA non leggibile."));
        reader.readAsDataURL(blob);
      });
      return { state: "captcha", image, message };
    }
    async run(action, code) {
      let links = readKeeplinksLinks(this.current);
      if (links.length) return { state: "ready", links };
      let form = protectedForm(this.current, this.containerUrl);
      if (action === "prepare" && form.querySelector('input[name="showpageval"][value="1"]')) {
        await this.post(form);
        links = readKeeplinksLinks(this.current);
        if (links.length) return { state: "ready", links };
        form = protectedForm(this.current, this.containerUrl);
      }
      if (action === "submit") {
        if (!code?.trim() || code.length > 64) throw new Error("Inserisci il codice CAPTCHA.");
        if (!form.querySelector('input[name="captcha_cool"]')) {
          throw new Error("CAPTCHA scaduto: premi Sblocca per ricominciare.");
        }
        await this.post(form, code.trim());
        links = readKeeplinksLinks(this.current);
        if (links.length) return { state: "ready", links };
        return this.challenge("Codice non accettato o scaduto. Riprova con la nuova immagine.");
      }
      return this.challenge("Trascrivi il codice. La rigenerazione sostituisce quello precedente.");
    }
  };

  // src/collectors/keeplinks/index.ts
  var url = normalizeKeeplinksUrl(location.href);
  if (url) {
    const agent = new KeeplinksAgent(url, document);
    let pending = Promise.resolve();
    chrome.runtime.onMessage.addListener((message, _sender, respond) => {
      if (message.target !== "keeplinks") return void 0;
      if (message.action === "ping") {
        respond({ ok: true });
        return void 0;
      }
      if (!["prepare", "refresh", "submit"].includes(message.action)) return void 0;
      const execute = async () => {
        if (normalizeKeeplinksUrl(location.href) !== url) throw new Error("La scheda Keeplinks \xE8 cambiata.");
        return agent.run(message.action, message.code);
      };
      pending = pending.catch(() => void 0).then(execute);
      void pending.then(
        (data) => respond({ ok: true, data }),
        (error) => respond({ ok: false, error: { message: error instanceof Error ? error.message : "Sblocco Keeplinks non riuscito." } })
      );
      return true;
    });
  }
})();
