[English](README.md) | Italiano

# JSpider

JSpider è un’estensione Chromium Manifest V3 che legge le pagine supportate,
confronta le versioni disponibili, valida i metadati tramite TMDB, mostra i link
alle fonti, rating e premi tramite MDBList, usa OMDb per i soli premi mancanti
e mostra il rating JustWatch senza chiave,
segnala se
un titolo è già presente in Emby e crea workflow attraverso le API pubbliche
TaskFlow.

```text
JSpider → API TaskFlow → integrazione JDownloader di TaskFlow → JD
```

JSpider non contiene SDK MyJDownloader, login, sessioni, protocolli basati sui
commenti JD, chiamate dirette a JD o intercettazione Click'n'Load. Il normale
Click'n'Load rimane responsabilità dell’estensione ufficiale MyJDownloader.

## Installare una release

1. Scarica [jspider-v0.1.0.zip](https://github.com/yazyazoo/jspider/releases/download/v0.1.0/jspider-v0.1.0.zip)
   dalle [GitHub Releases](https://github.com/yazyazoo/jspider/releases).
2. Estrai l’archivio in una cartella permanente.
3. Copia `config.example.json` come `config.local.json` e inserisci endpoint e
   credenziali richiesti.
4. Apri la pagina delle estensioni in un browser Chromium, abilita la modalità
   sviluppatore e scegli **Carica estensione non pacchettizzata**.
5. Seleziona la cartella estratta che contiene `manifest.json`.

Gli archivi Release non contengono mai `config.local.json` o credenziali
private.

In alternativa, clona la repository e carica la cartella già compilata
[dist/](https://github.com/yazyazoo/jspider/tree/main/dist). Prima dell’uso
crea `dist/config.local.json` dall’esempio incluso; il file locale rimane
escluso da Git.

## Siti supportati

JSpider supporta **9 siti** nella modalità singola scheda e nella Ricerca globale:

| Sito | Domini configurati |
| --- | --- |
| TitanHD | [titanhd.space](https://titanhd.space) |
| La Foresta Incantata | [laforestaincantata.me](https://laforestaincantata.me) |
| DDLItalia | [www.ddlitalia.biz](https://www.ddlitalia.biz) |
| Oltre il Paradiso | [oltreilparadiso.fans](https://oltreilparadiso.fans) |
| ClubNews | [clubnews.biz](https://clubnews.biz), [www.clubnews.biz](https://www.clubnews.biz) |
| CtrlHits | [ctrlhits.online](https://ctrlhits.online) |
| MondoWarezz | [mondowarezz.cz](https://mondowarezz.cz) |
| LostPlanet | [lostplanet.online](https://lostplanet.online) |
| HDItaliaBits | [hditaliabits.online](https://hditaliabits.online) |

[Elenco completo e guide dei siti](docs/supported-sites.it.md) · [Ricerca globale](docs/global-search.it.md).

La Ricerca globale apre una scheda dedicata. Dopo **Importa nella raccolta**, JSpider mostra le versioni selezionate a pagina intera nella stessa scheda: qui si completano validazione, conferma e Quick Workflow/TaskFlow, senza tornare alla sidebar precedente. L’importazione da sola non invia package né avvia workflow.


La sezione Siti offre formati **Card / Tabella** modulari, filtri 4K/1080/720/SD e audio per traccia; i flag sono condivisi tra le viste. Il confronto usa bitrate video HEVC ×2/AVC ×1, totale solo come limite e nessuna categoria di qualità.

La Ricerca globale comprende anche uno spoiler **Prowlarr** indipendente. Configura URL base e API key dai campi dell’example. Cerca con titolo/anno o ID IMDb/TMDB risolto, usa **Cerca su Prowlarr ITA** per aggiungere ita e inserisci eventualmente S01 o 1 per la stagione, che parte vuota. I risultati hanno filtro temporaneo e ordinamento crescente/decrescente su tutte le colonne. Chiudere uno spoiler conserva il suo stato. Ogni risultato Prowlarr offre **Invia al client** configurato sul server e **Scarica .torrent** sul PC, quando disponibile. Le due azioni partono solo al clic. [Guida alla ricerca Prowlarr](docs/global-search.it.md#siti-e-prowlarr).

## Sviluppo

Requisiti: Node.js 22+ e un browser Chromium 120+.

```powershell
npm ci
npm run verify
```

La build aggiorna la cartella versionata `JSpider/dist`. Carica `JSpider/dist`
come estensione non pacchettizzata; non caricare la radice della repository.
Quando esiste `config.local.json` nella radice, la build locale lo copia in
`dist/`, ma quella configurazione locale rimane esclusa da Git.

I siti supportati sono isolati in `src/sites/<site-id>/`. Origini esatte e
pattern delle pagine vengono dichiarati una sola volta in
`src/sites/catalog.json`; la build valida il catalogo e genera le parti del
manifest distribuito specifiche dei siti. La [Ricerca globale](docs/global-search.it.md) usa le ricerche interne dei siti e apre una pagina dedicata per confrontare e importare le versioni selezionate.

JSpider incorpora una revisione verificata della WebUI TaskFlow per mantenere
compatibile con Manifest V3 il ramo TaskFlow Create precompilato. Le
impostazioni possono controllare se esiste un componente pubblico più recente.
Per aggiornarlo fai doppio clic su `Aggiorna-WebUI.cmd` in Windows oppure su
`Aggiorna-WebUI.command` in macOS: il terminale mostra l’avanzamento complessivo
di download, validazione, test e build.

Per creare lo stesso ZIP privo di segreti usato dalle Release:

```powershell
npm run package:extension
```

L’archivio viene scritto in `release/` con `manifest.json` alla radice.

## Documentazione

- [Tutti i siti supportati e i domini configurati](docs/supported-sites.it.md)
- [Ricerca globale](docs/global-search.it.md)
- [Configurazione](docs/configuration.it.md)
- [Installazione e distribuzione](docs/installation.it.md)
- [Sviluppo](docs/development.it.md)
- [Architettura](docs/architecture.it.md)
- [Manuale operativo](docs/operator-manual.it.md)
- [Oltre il Paradiso e cambi di dominio](docs/sites-oltreilparadiso.it.md)
- [Prova Keeplinks con CAPTCHA manuale](docs/keeplinks.it.md)
- [Prova Filecrypt con verifica manuale](docs/filecrypt.it.md)

## Flusso principale

La sidebar nella pagina condivide validazione del titolo e selezione delle
versioni fra due modalità di creazione esclusive:

- **Quick Workflow** invia i package e usa un preset TaskFlow per Create e
  Start. Con Autodownload disattivato, l’invio si ferma nel LinkGrabber.
- **TaskFlow** invia i package e apre la vista Create TaskFlow integrata con i
  metadati comuni precompilati; quella vista rimane l’autorità per preset, task,
  parametri, cleanup, Create e Start.

Il pannello Emby nella fase 1 è informativo e in sola lettura. L’indicatore
rosso segnala file presenti, il verde indica contenuto assente; stati ambigui o
non verificabili restano distinti e non influenzano la creazione del workflow.
Per le serie TV, pulsanti compatti delle stagioni disposti a capo aprono
automaticamente l’ultima stagione normale e mostrano i nomi file dell’episodio 1
della stagione selezionata.

## Licenza

JSpider è distribuito con licenza GPL-3.0-or-later. Consulta `NOTICE` per la
provenienza. La WebUI TaskFlow inclusa mantiene la propria licenza MIT in
`vendor/taskflow-ui`.

La Ricerca globale incorpora anche la **WebUI originale aMule**: **Cerca su aMule** e **Cerca su aMule ITA** avviano Tutte le reti usando i campi condivisi. URL/password si configurano nelle impostazioni. Risultati e download restano nell’interfaccia originale. [Guida aMule](docs/global-search.it.md#amule-interfaccia-originale).

Nella fase 2 e nei risultati Siti della ricerca globale puoi filtrare **S01, S02…**: tutte le stagioni partono attive; quelle escluse non partecipano al confronto e non vengono inviate/importate. [Manuale](docs/operator-manual.it.md#filtrare-le-stagioni).

**Confronta con altri siti** nella fase 2 conserva le versioni spuntate e propone miglioramenti per la stessa stagione/risoluzione. Può ringraziare gli articoli corrispondenti per leggere MediaInfo nascosti; selezione e workflow restano manuali. [Guida al confronto](docs/global-search.it.md#confrontare-le-versioni-della-sidebar).
