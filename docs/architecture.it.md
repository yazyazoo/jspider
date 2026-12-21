[English](architecture.md) | Italiano

# Architettura

JSpider è una singola estensione Manifest V3. Tutto il JavaScript eseguibile è
incluso localmente; durante l’esecuzione non vengono caricati script remoti.

```text
Pagina supportata
  → content script e scraper del sito
  → sidebar JSpider
  → service worker in background
      → TMDB
      → MDBList (rating e premi in sola lettura)
      → Emby (sola lettura)
      → API TaskFlow
          → integrazione JDownloader configurata
```

## Livello pagina e scraper

`src/sites/catalog.json` è la fonte dichiarativa per ID, origini esatte,
pattern delle pagine e capacità disponibili. Ognuno dei [nove siti supportati](supported-sites.it.md) vive nella
propria cartella ed esporta un `SiteModule`:

```text
src/sites/
  catalog.json
  contracts.ts
  registry.ts
  titanhd/
    module.ts
    article.ts
  laforestaincantata/
    module.ts
    urls.ts
    article.ts
    lficrypt.ts
  ddlitalia/
    module.ts
    article.ts
  oltreilparadiso/
    module.ts
    urls.ts
    read.ts
    discovery.ts
    article.ts
  dle/
    article.ts
    read.ts
    network.ts
  clubnews/
    module.ts
    profile.json
  ctrlhits/
    module.ts
    profile.json
  mondowarezz/
    module.ts
    profile.json
  lostplanet/
    module.ts
    profile.json
  hditaliabits/
    module.ts
    read.ts
    profile.json
```

Il content script conosce soltanto il registro comune e il contratto
`ArticleAdapter`. L’adapter legge titolo corrente, riferimento IMDb, metadati
tecnici, versioni, link agli archivi e funzioni di ringraziamento/sblocco. Il
registro rifiuta corrispondenze assenti o ambigue invece di scegliere in base
all’ordine. Il controllo dell’origine esatta rimane anche dentro ogni adapter.

Il registro espone anche i provider della Ricerca globale. `src/search/` separa ricerca configurabile, trasporto autenticato nel browser, orchestrazione delle sessioni, confronto/selezione e importazione nella raccolta. I provider riusano `ArticleAdapter.readPage` senza richiamare la scoperta ricorsiva delle versioni. Le origini restano quelle del catalogo e i parametri delle ricerche interne sono in `providers.config.json`. La ricerca è in sola lettura; il ringraziamento è un'azione distinta sui soli articoli selezionati. Il content script gestisce inoltre l’overlay portabile Chromium. [Uso e limiti](global-search.it.md).

La raccolta della Ricerca globale viene salvata in storage di sessione e caricata da JSpider a pagina intera nella stessa scheda di ricerca. Conserva i link Filestore e Terabytez e rinvia alla raccolta la scelta degli host, di Follow e del workflow. L’importazione non riapre l’overlay nella pagina sorgente e non avvia Submission/Create/Start: l’operatore completa le normali fasi nella pagina della raccolta. La presentazione viene riordinata a ogni aggiornamento dal ranking corrente, senza introdurre un secondo stato di selezione.

DDLItalia ha un adapter autonomo: scopre le altre versioni dai titoli e dalle immagini degli articoli collegati, senza interrogare l’indice globale. Verifica titolo, anno, tipo, stagione e gli eventuali ID IMDb prima di aggregare; legge al massimo 20 collegati con tre richieste contemporanee. Conferma il ringraziamento rileggendo l’articolo. Il parser testuale MediaInfo/AVInaptic è condiviso con Foresta in `src/domain/text-report.ts`; selettori ed endpoint rimangono nei rispettivi adapter. I contenitori riconosciuti sono passati ai moduli separati in `src/collectors/`: Keeplinks e Filecrypt mantengono CAPTCHA e verifiche nella pagina originale, mentre il controller condiviso restituisce i link alla sidebar o alla Ricerca globale. I contenitori non sono trattati come URL di archivi.

Oltre il Paradiso separa URL autorizzati, parsing della scheda e scoperta delle codifiche del titolo aperto. La scoperta interna resta disponibile nell’adapter articolo; il provider globale riusa il parsing degli articoli con un trasporto separato. [Dettagli e cambi di dominio](sites-oltreilparadiso.it.md).

Foresta usa soltanto il dominio attuale `laforestaincantata.me`. Le origini sono definite nel catalogo; riconoscimento della scheda e apertura dall’icona condividono `laforestaincantata/urls.ts`. Letture, risoluzione LFiCrypt e ringraziamenti usano l’origine dell’articolo aperto.

## Livello sidebar

`src/sidebar/` mostra le tre fasi:

1. ricerca TMDB e validazione esplicita, seguite dal controllo informativo Emby;
2. proposta delle versioni, selezione manuale, host, ringraziamenti e password RAR;
3. Quick Workflow oppure Create TaskFlow integrato, in modalità esclusive.

La sidebar non si collega mai direttamente a JD e non conserva il token Emby.
Le chiamate API sensibili vengono inoltrate al service worker dell’estensione.
Le schede della sidebar e della Ricerca globale mostrano sempre i collegamenti alle fonti e aggiungono in modo asincrono
i rating e i premi MDBList disponibili e il rating JustWatch senza bloccare la validazione. OMDb interviene soltanto come fallback dei premi; entrambe le superfici riusano lo stesso caricatore.

## Livelli background e dominio

`src/background/` gestisce impostazioni e client HTTP. TaskFlow usa lo stesso
token Bearer amministrativo della WebUI. TMDB accetta un token di lettura o una
chiave v3. Emby invia il token solamente come `X-Emby-Token` ed esegue richieste
GET. MDBList viene interrogato per ID TMDB e tipo di contenuto. JustWatch usa
una ricerca GraphQL senza chiave, privilegia la corrispondenza IMDb e ripiega su
titolo, anno e tipo esatti. Dati mancanti o ricerche fallite rimuovono soltanto
il valore: il collegamento di ricerca resta disponibile.
Per una serie TV riconosciuta esattamente, il client Emby recupera il catalogo
delle stagioni, carica l’episodio 1 dell’ultima stagione normale ed espone alla
sidebar ricerche lazy in sola lettura per le altre stagioni. La sidebar conserva
in memoria solo le stagioni aperte per il titolo validato e ignora risposte
asincrone obsolete.

`src/domain/` contiene validazione pura, proposta delle versioni, analisi
ordinata delle submission, costruzione dei payload workflow e risoluzione della
presenza Emby. Gli identificatori package TaskFlow rimangono stringhe opache.

OMDb viene interrogato tramite IMDb ID soltanto quando MDBList non ha restituito
i premi. Non fornisce rating a JSpider, non sovrascrive mai MDBList e ogni errore
rimane non bloccante.

## Confine TaskFlow e JD

L’unico percorso supportato è:

```text
JSpider → API pubblica TaskFlow → integrazione JDownloader di TaskFlow → JD
```

JSpider non contiene volutamente SDK MyJDownloader, autenticazione o sessioni
MyJD, chiamate dirette alle API JD, intercettazione Click'n'Load, creazione o
lettura dei commenti JD, né fallback di compatibilità. Il normale Click'n'Load
appartiene all’estensione ufficiale MyJDownloader.

## Distribuzione

Sorgenti, test, documentazione e script di build vivono in questa repository.
`dist/` viene generata e versionata, così un clone è subito caricabile. La
configurazione locale rimane esclusa. Gli ZIP delle GitHub Release contengono
solamente l’estensione runtime e l’esempio di configurazione con segnaposto.

Il `manifest.json` sorgente contiene le impostazioni generali dell’estensione e
delle API. Durante la build, `scripts/site-manifest.mjs` valida il catalogo e
genera in `dist/manifest.json` i permessi host, i match dei content script e i
match delle risorse accessibili relativi ai siti. Pattern non validi, duplicati
o appartenenti a origini diverse bloccano la build.

I profili ClubNews, CtrlHits, MondoWarezz e LostPlanet condividono src/sites/dle per parsing, scoperta codifiche dello stesso titolo e ringraziamento dei selezionati. Selettori e categorie restano nei rispettivi profili JSON. Il confronto puro titolo/anno/stagione è in src/domain/release-identity.ts ed è condiviso con Oltre il Paradiso. [Flusso e verifiche](sites-dle.it.md).

Anche l’apertura dall’icona usa resolveArticleModule: registro, content script e azione browser condividono ora lo stesso riconoscimento dei siti.

HDItaliaBits fornisce un lettore dei pannelli qualità all’adapter DLE condiviso. Ogni pannello viene letto in una copia DOM inerte e isolata, mantenendo i propri report e link. I ringraziamenti sono raggruppati per articolo e confermati per ogni qualità selezionata. [HDItaliaBits](sites-hditaliabits.it.md).
