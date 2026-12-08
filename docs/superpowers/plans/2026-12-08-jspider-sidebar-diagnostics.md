# JSpider Sidebar Diagnostics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rendere leggibili dal Local Bridge, in sola lettura e senza segreti, sia `search.html` sia `sidebar.html` dell'estensione JSpider.

**Architecture:** JSpider resta l'unico componente autorizzato a serializzare il proprio DOM e risponde soltanto al companion configurato e al `tabId` esatto. Il companion amplia la propria allowlist alle due pagine JSpider e inoltra un unico comando diagnostico, senza usare scripting o CDP sulle pagine interne.

**Tech Stack:** TypeScript, Chrome Extension Manifest V3, Vitest/JSDOM, Node.js ESM test runner.

**Spec:** `docs/superpowers/specs/2026-12-08-jspider-sidebar-diagnostics-design.md`

## Global Constraints

- Autorizzare esclusivamente `/search.html` e `/sidebar.html` dell'ID JSpider configurato.
- Mantenere il bridge in sola lettura: nessun click, navigazione, submit o comando applicativo.
- Non esporre `config.local.json`, password, token, API key, credenziali o altri valori sensibili.
- Il normale uso di JSpider non deve dipendere dal Local Bridge.
- Conservare la compatibilità in ingresso con `jspider.search.read` sulla sola pagina `search.html`.

## Review Focus

- Un sender diverso da `diagnosticBridgeExtensionId` deve ricevere un errore generico e nessun DOM: test in Task 1.
- Un `tabId` diverso dalla scheda corrente non deve ricevere risposta: test in Task 1.
- Campi sensibili con tipo non-password ma nome/id contenente `token`, `secret`, `credential` o `api-key` devono essere rimossi: test in Task 1.
- Pagine JSpider diverse da `/search.html` e `/sidebar.html` devono restare escluse dall'inventario e dalla lettura: test in Task 2.
- Query string della raccolta devono essere conservate, mentre gli hash devono essere rimossi: test in Task 2.

---

### Task 1: Protocollo diagnostico condiviso in JSpider

**Files:**
- Create: `src/diagnostics/page.ts`
- Create: `src/sidebar/diagnostics.ts`
- Modify: `src/search/diagnostics.ts`
- Modify: `src/sidebar/index.ts`
- Modify: `tests/global-search-diagnostics.test.ts`
- Create: `tests/sidebar-diagnostics.test.ts`

**Interfaces:**
- Produces: `sanitizeDiagnosticHtml(root: Document): string` e `installPageDiagnostics(options, api?, root?): void` in `src/diagnostics/page.ts`.
- Produces: `sidebarDiagnosticSnapshot(root: Document, url: string)` e `installSidebarDiagnostics(api?, root?): void`.
- Preserves: `diagnosticSnapshot(...)` e `installSearchDiagnostics(...)` per i chiamanti e test esistenti.

- [ ] **Step 1: Scrivere i test fallenti del protocollo condiviso**

  Aggiungere casi che richiedono `jspider.page.read`, accettano il legacy `jspider.search.read` soltanto su `/search.html`, verificano sender configurato, `tabId` esatto e rimozione di script e campi sensibili anche se non sono `type=password`.

- [ ] **Step 2: Eseguire i test mirati e verificare il fallimento**

  Run: `npm test -- tests/global-search-diagnostics.test.ts tests/sidebar-diagnostics.test.ts`

  Expected: FAIL perché i moduli e il comando condiviso non esistono ancora.

- [ ] **Step 3: Implementare il protocollo minimo e installarlo nella sidebar**

  `installPageDiagnostics` deve validare protocollo, extension ID, pathname allowlisted, sender, configurazione packaged e `tabId`, quindi produrre lo snapshot tramite callback. `sanitizeDiagnosticHtml` deve clonare il DOM, rimuovere script e controlli sensibili e sincronizzare soltanto i valori non sensibili. La sidebar espone URL, titolo, HTML sanitizzato, testi non vuoti con `role=status` e riepiloghi `.collector-unlock`.

- [ ] **Step 4: Eseguire test mirati, typecheck e build**

  Run: `npm test -- tests/global-search-diagnostics.test.ts tests/sidebar-diagnostics.test.ts`

  Run: `npm run check`

  Run: `npm run build`

  Expected: tutti PASS e `dist` contiene la diagnostica nella sidebar compilata.

- [ ] **Step 5: Commit JSpider**

  ```bash
  git add src/diagnostics/page.ts src/search/diagnostics.ts src/sidebar/diagnostics.ts src/sidebar/index.ts tests/global-search-diagnostics.test.ts tests/sidebar-diagnostics.test.ts docs/superpowers/specs/2026-12-08-jspider-sidebar-diagnostics-design.md docs/superpowers/plans/2026-12-08-jspider-sidebar-diagnostics.md
  git commit -m "feat: expose sanitized sidebar diagnostics"
  ```

### Task 2: Allowlist e inoltro nel Local Bridge

**Files:**
- Modify: `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge/src/policy.mjs`
- Modify: `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge/extension/tab-inventory.js`
- Modify: `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge/extension/background.js`
- Modify: `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge/tests/global-page.test.mjs`
- Modify: `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge/tests/tab-inventory.test.mjs`
- Modify: `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge/README.md`
- Modify: `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge/README.it.md`
- Regenerate: `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge/dist/*`

**Interfaces:**
- Consumes: `jspider.page.read` e gli snapshot autorizzati prodotti da Task 1.
- Produces: `allowedPage(...)` e `tabInventory(...)` capaci di gestire le sole pagine `/search.html` e `/sidebar.html` JSpider.

- [ ] **Step 1: Estendere i test fallenti della policy e dell'inventario**

  Verificare che entrambe le pagine siano leggibili con query preservata e hash rimosso; `settings-file.html`, `config.local.json`, ID esterni e pagine inattive non autorizzate devono restare esclusi.

- [ ] **Step 2: Eseguire i test del bridge e verificare il fallimento**

  Run: `npm test` in `C:/Users/yazya/Desktop/vscode/JSpider-local-bridge`

  Expected: FAIL sui nuovi casi `sidebar.html`.

- [ ] **Step 3: Implementare allowlist e comando unificato**

  Centralizzare il controllo dei due pathname, usarlo nel filtro tab e nell'inventario, inviare `jspider.page.read` per entrambe le pagine e rifiutare una risposta con URL normalizzato diverso dalla scheda richiesta.

- [ ] **Step 4: Aggiornare documentazione e rigenerare `dist`**

  Documentare il supporto limitato alle due pagine JSpider ed eseguire `npm run setup`; non modificare `config.local.json` né stampare token.

- [ ] **Step 5: Verificare il bridge**

  Run: `npm test`

  Expected: tutti PASS. Il bridge non è un repository Git, quindi questa attività non ha un commit separato.

### Task 3: Verifica integrata e pacchetto JSpider

**Files:**
- Regenerate: `dist/*`
- Create: pacchetto ZIP tramite lo script esistente

**Interfaces:**
- Consumes: Task 1 e Task 2 completati.
- Produces: build JSpider e companion pronti per il reload manuale in Brave.

- [ ] **Step 1: Eseguire la verifica completa JSpider**

  Run: `npm run verify`

  Expected: typecheck, test, audit legacy e build PASS.

- [ ] **Step 2: Creare il pacchetto estensione JSpider**

  Run: `npm run package:extension`

  Expected: ZIP aggiornato senza errori.

- [ ] **Step 3: Controllare lo stato Git e i file generati**

  Run: `git status --short`

  Expected: nessuna modifica sorgente non committata; eventuali artifact ignorati sono presenti nelle destinazioni previste.

- [ ] **Step 4: Reload manuale e prova funzionale**

  Ricaricare JSpider e JSpider Local Bridge in Brave, quindi verificare con `node scripts/read.mjs tabs` e `node scripts/read.mjs read-tab <TAB_ID>` che la raccolta `sidebar.html?collection=...` sia leggibile e non contenga valori sensibili.
