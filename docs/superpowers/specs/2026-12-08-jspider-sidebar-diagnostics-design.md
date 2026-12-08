# Diagnostica bridge per le pagine JSpider

## Intento

Consentire al Local Bridge di leggere in sola lettura anche la raccolta JSpider aperta in `sidebar.html?collection=...`, così da diagnosticare stati come lo sblocco Filecrypt che oggi sono visibili soltanto nella pagina interna dell'estensione.

## Perimetro

- JSpider autorizza esclusivamente le proprie pagine `search.html` e `sidebar.html`.
- Il companion `JSpider-local-bridge` inventaria e legge soltanto queste due pagine per l'ID JSpider configurato.
- La risposta contiene URL, titolo, DOM visibile sanitizzato e un piccolo riepilogo strutturato degli stati utili.
- Script e controlli sensibili vengono rimossi; password, token, API key, credenziali e valori segreti non devono comparire nella risposta.
- Il canale resta in sola lettura: nessun click, navigazione, modifica, submit o comando applicativo.

## Approcci considerati

1. **Allowlist delle due pagine JSpider (scelto).** Estende il protocollo esterno esistente e mantiene autorizzazione reciproca tramite gli ID delle due estensioni. È la modifica minima e conserva il confine di sicurezza attuale.
2. **Lettura generica di qualunque `chrome-extension://`.** Scartata perché espone pagine di altre estensioni, è incompatibile con il modello di sicurezza di Chromium e non serve alla diagnostica JSpider.
3. **Solo riepilogo strutturato senza DOM.** Più restrittivo, ma insufficiente per diagnosticare nuovi problemi UI senza modificare ogni volta il protocollo. Il DOM sanitizzato esistente viene quindi riusato con una redazione più rigorosa nella sidebar.

## Modifiche previste

### JSpider

- Generalizzare il listener diagnostico esterno per riconoscere `jspider.page.read` sulle due pagine autorizzate.
- Installare la diagnostica anche nell'entry point della sidebar.
- Produrre uno snapshot sanitizzato della sidebar con gli stati visibili di errori, pulsanti e sblocco contenitori.
- Conservare temporaneamente la compatibilità con `jspider.search.read` per il bridge già installato.
- Aggiungere test di autorizzazione, redazione dei segreti e corrispondenza esatta del `tabId`.

### JSpider-local-bridge

- Accettare nell'inventario `/search.html` e `/sidebar.html`, incluse le query string.
- Usare il nuovo comando `jspider.page.read` e validare che la risposta appartenga alla stessa pagina e allo stesso ID estensione.
- Aggiornare test, pacchetto `dist` e documentazione italiana/inglese.

## Vincoli e risultato atteso

- Nessuna dipendenza runtime del normale flusso JSpider dal Local Bridge.
- Nessuna esposizione di `config.local.json`, impostazioni, token o password.
- Nessun accesso ad altre estensioni o ad altre pagine interne JSpider.
- Dopo la ricompilazione e il reload delle due estensioni, `tabs` deve mostrare come leggibili sia Ricerca globale sia la raccolta; `read-tab` deve restituire lo stato visibile della raccolta Filecrypt.
