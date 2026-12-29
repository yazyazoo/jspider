[English](configuration.md) | Italiano

# Configurazione

JSpider usa `config.local.json` come persistenza principale. Il file
versionato `config.example.json` contiene tutte le chiavi supportate con valori
segnaposto.

Per le build dai sorgenti, conserva `config.local.json` nella radice della
repository. `npm run build` lo copia in `dist/`; il file locale copiato rimane
escluso anche se la cartella compilata è versionata. Per una Release scaricata,
crea il file direttamente accanto al `manifest.json` estratto.

Apri **Impostazioni → Collega config.local.json**, seleziona quel singolo file e
consenti la scrittura. Il file collegato diventa la fonte letta direttamente da
JSpider: per le build dai sorgenti scegli quello nella root della repository.
La copia in `dist` serve solo all’avvio prima del collegamento e viene aggiornata
dalla build. Non serve autorizzare l’intera cartella progetto.

Le impostazioni occupano tutta la larghezza e altezza del pannello JSpider. Usa le sezioni per applicazione o i collegamenti rapidi in alto; **Salva impostazioni** resta visibile in basso. **Torna a JSpider** o Esc chiude il pannello conservando la home. La sezione Seerr conserva una sola istanza corrente tramite `seerrBaseUrl` e `seerrApiKey`: sostituire entrambi i valori cambia l’istanza configurata, senza mantenere configurazioni parallele. Il salvataggio non esegue richieste verso Seerr.

La maniglia **Seer** compare soltanto nella Ricerca globale. Aprirla non avvia Siti, Prowlarr o aMule. Al primo uso premi **Autorizza Seer** per concedere al browser l’accesso alla sola origine configurata; URL e API key devono appartenere alla stessa istanza Jellyseerr/Seerr. La chiave resta nel background e viene inviata solo nell’header `X-Api-Key`.

Nella pagina di collegamento, se Chromium conserva già il file, usa **Conferma file già collegato** per riutilizzarlo senza navigare tra le cartelle. **Scegli config.local.json** resta disponibile per cambiarlo. Dopo il successo, sia per il file sia per la cartella log, una grande spunta verde conferma il collegamento e invita a chiudere la pagina e tornare a JSpider.

Quando il file è collegato, la sezione Configurazione locale mostra il LED verde **Collegato · config.local.json**. Il pulsante diventa **Cambia file**: serve solo per scegliere un altro config, non richiede un nuovo collegamento.

Per la ricerca API Prowlarr nella pagina Ricerca globale servono solo `prowlarrBaseUrl` e `prowlarrApiKey`, già presenti nell’example. Per **Invia al client**, configura un client download abilitato in Prowlarr; **Scarica .torrent** sul PC non lo richiede. Non servono nuove chiavi o campi nell’example. La API key viaggia nell’header `X-Api-Key`. Sono supportati server HTTPS e HTTP su localhost/127.0.0.1. Testo modificabile, scelta ID, ITA, stagione, filtro e ordinamento sono temporanei: non aggiungono preferenze al config. [Guida Prowlarr](global-search.it.md#siti-e-prowlarr).

## Campi

| Chiave | Scopo |
| --- | --- |
| `taskflowBaseUrl` | Origine TaskFlow, senza `/api/v1` |
| `protectedExecution` | Booleano (default `true`), modificabile dal JSON e dalla checkbox “Esecuzione protetta” |
| `taskflowToken` | Token Bearer amministrativo usato dalla WebUI e dal client API TaskFlow |
| `tmdbCredential` | Token di lettura TMDB oppure API key v3 |
| `omdbApiKey` | API key OMDb usata esclusivamente come fallback dei premi mancanti in MDBList |
| `mdblistApiKey` | API key MDBList usata per leggere rating e premi |
| `prowlarrBaseUrl` | URL base del server Prowlarr, con eventuale sottopercorso e senza `/api/v1` |
| `prowlarrApiKey` | API key Prowlarr, modificabile dalla sezione dedicata nelle impostazioni |
| `seerrBaseUrl` | URL base dell’unica istanza Seerr configurata per le richieste della Ricerca globale |
| `seerrApiKey` | API key dell’istanza Seerr configurata |
| `amuleBaseUrl` | URL della WebUI aMule, modificabile nella sezione aMule |
| `amulePassword` | Password aMule in chiaro; gli spazi nella password vengono conservati |
| `embyBaseUrl` | Origine HTTPS del server Emby |
| `embyToken` | Token API Emby inviato solamente nell’header `X-Emby-Token` |
| `followBaseUrl` | Origine per la WebUI e l’API Follow, ad esempio `https://follow.redprimrose.mov` |
| `followToken` | Token Bearer per la registrazione. Corrisponde a `JSPIDER_FOLLOW_API_TOKEN` nell’env di Follow |
| `followCollaborator` | Collaboratore facoltativo assegnato alla serie durante la prima registrazione |
| `_logDirectory` | Percorso completo della cartella `log`, mostrato in chiaro e usato come oracolo durante l’autorizzazione Chromium |

**Apri WebUI Follow** mostra Follow dentro la sidebar o la Ricerca globale.
**Torna a JSpider** ripristina la schermata precedente. Per aprire Follow in una scheda
usa il menu del clic destro sull’icona di JSpider o la sezione Follow delle Impostazioni.
Per il login usa `FOLLOW_WEB_USERNAME` e `FOLLOW_WEB_PASSWORD` del servizio Follow.
Se il riquadro mostra «Authentication required», accedi prima in una scheda e poi riapri il riquadro.

I campi delle impostazioni, inclusi Emby, percorso log ed esecuzione protetta,
leggono il JSON. **Salva impostazioni** aggiorna prima il file collegato e poi
la copia in `chrome.storage.local`. Lo storage Chromium non è mai una fonte dei
valori. Le chiavi non modificate o non ancora riconosciute nel JSON sono conservate.
Le modifiche esterne al file sono rilette aprendo le impostazioni e durante le
operazioni API. I valori restano visibili in chiaro durante questa fase di test.

Senza collegamento al file è possibile leggere il config incluso nell’estensione,
ma il salvataggio viene bloccato con un messaggio esplicito. Se la scrittura fallisce,
non viene mostrato un falso successo e Chromium non riceve i valori non salvati.
Un JSON malformato viene segnalato; non viene sostituito con vecchi valori Chromium.
Il browser può richiedere una nuova autorizzazione dopo una revoca o reinstallazione.

La registrazione parte dal service worker di Brave. Usa `https://follow.redprimrose.mov`
anche dalla seedbox. Su questo hostname il Bearer è esposto per il solo
`POST /api/follow/follows`. Per verificare un conflitto, usa la WebUI operatore.

Il salvataggio richiede il permesso host Follow quando viene fornito un nuovo token oppure quando cambia
l'URL di una configurazione Follow già valida. Un salvataggio non correlato non
richiede di nuovo il permesso per l'origine già configurata. Per abilitare
**Segui stagione** serve Autodownload; la cartella log locale è uno storico
diagnostico facoltativo e non può bloccare la registrazione remota. Dopo uno
Start TaskFlow confermato JSpider registra il primo run in Follow. In caso di timeout o errore
transitorio ripete una volta la registrazione con lo stesso documento. Follow gestisce i run successivi.

La ricerca Emby è in sola lettura, usa l’ID TMDB validato quando disponibile e
passa a titolo/anno solo dopo la scelta esplicita del fallback.

## Gestione dei segreti

- `config.local.json`, `.env*`, chiavi, certificati e `release/` sono esclusi
  da Git. La cartella compilata `dist/` è versionata, ma ogni
  `dist/config.local.json` resta escluso grazie alla regola sul nome del file.
- Il packaging esclude esplicitamente `config.local.json` anche quando una build
  locale lo ha copiato in `dist/`.
- I token TaskFlow ed Emby non vengono inseriti negli URL delle richieste né
  mostrati nel pannello di stato Emby. MDBList richiede la propria chiave nella
  query; JSpider la oscura nei messaggi di errore HTTP e di rete.
- Usa endpoint HTTPS per TaskFlow, Follow ed Emby, così le credenziali sono cifrate
  durante il transito.

Non sostituire mai i segnaposto di `config.example.json` con credenziali reali.

## Cartella log Quick Workflow

Configura `_logDirectory` nel JSON o dal campo nelle impostazioni e salva, poi usa
**Impostazioni → Autorizza cartella log**. Nella pagina aperta dall’estensione
seleziona direttamente la cartella `log` mostrata, non la root del progetto.
JSpider conserva l’autorizzazione Chromium e associa l’handle al percorso del
config. Il file JSON resta l’oracolo e ha precedenza su eventuali percorsi
obsoleti rimasti nello storage del browser.

Lo stato **CONFIG E CHROMIUM ALLINEATI** conferma che il percorso completo nel
JSON e quello autorizzato dal browser coincidono. Gli stati **CONFIG MANCANTE**,
**CHROMIUM NON AUTORIZZATO** e **NON ALLINEATI** indicano esattamente quale parte
deve essere corretta.

Se Chromium conserva già un handle `log` precedente, usa **Conferma cartella
già autorizzata**: associa il percorso completo visibile all’handle esistente
senza riaprire il selettore.

Ogni Quick Workflow crea un file JSON leggibile con data e ora locale all’inizio
del nome, seguite dal nome workflow. Ordinando la cartella per nome si ottiene
quindi l’ordine cronologico. JSpider aggiorna lo stesso file dopo ogni richiesta, risposta o
errore: la cartella diventa quindi anche lo storico dei workflow. Se Chromium
dimentica il permesso, seleziona nuovamente la cartella. Svuotare l’ultimo log
dalla sidebar non elimina i file storici.

## Impostazioni aMule

La sezione **aMule** contiene URL e password della WebUI. Il salvataggio aggiorna prima `config.local.json`, poi la copia nello storage Chromium (anche Brave). Le modifiche esterne al file vengono lette alla riapertura delle impostazioni. La Ricerca globale usa questi valori per autenticare e incorporare la WebUI originale. Il permesso opzionale scripting e l’accesso al server vengono richiesti al primo uso. [Guida aMule](global-search.it.md#amule-interfaccia-originale).

Se dopo una build i nuovi campi mostrano `undefined`, la pagina sta comunicando con un background precedente. Ricarica **JSpider** da `brave://extensions` (o dalla pagina Estensioni del browser), poi aggiorna la pagina del sito e riapri JSpider. Il form rifiuta risposte incomplete senza sovrascrivere i valori digitati e blocca il salvataggio finché i componenti non sono allineati.
