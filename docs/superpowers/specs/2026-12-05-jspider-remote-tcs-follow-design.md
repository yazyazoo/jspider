# JSpider Remote TCS Follow — Design

## Intent

`Segui stagione` diventa esclusivamente l'ingresso di JSpider al Follow remoto
di Trakt ComingSoon (TCS). JSpider esegue il primo Quick Workflow scelto
dall'operatore, conserva i due JSON associati e, soltanto dopo uno Start
TaskFlow confermato, registra la stagione tramite l'API Follow di TCS.

I run successivi appartengono al processo remoto sulla seedbox. Il vecchio
Follow locale resta nel codice per un recupero futuro, ma non viene usato né
esposto in questa fase.

Follow è un modulo interno alla repo e al deploy TCS: usa lo stesso processo
HTTP(S), la stessa porta e lo stesso database PostgreSQL di TCS. Non espone un
secondo servizio di rete. Il router `/follow-api/v1` e l'orchestratore restano
separati per responsabilità dal codice TCS esistente, ma vengono montati
nell'applicazione attuale. JSpider e gli altri componenti comunicano soltanto
con API; non accedono mai direttamente alle tabelle.

## Obiettivi

- usare il flag esistente `Segui stagione`, senza aggiungere un selettore
  Locale/Remoto;
- registrare in TCS soltanto workflow TaskFlow realmente avviati;
- mantenere il `creation_payload` autorevole in TaskFlow: JSpider non lo copia
  nel database TCS;
- produrre due file affiancati e riconducibili allo stesso run;
- rendere sicuro il retry della sola registrazione TCS senza reinviare link a
  JDownloader, senza ricreare e senza riavviare il workflow;
- non leggere lo storico locale per sottrarre URL quando il flag è attivo;
- non eseguire alcun fallback automatico alla modalità locale.

## Non obiettivi

- riparare o riprogettare ora il Follow locale;
- sincronizzare sul PC i run automatici eseguiti da TCS;
- implementare in JSpider il worker remoto, il browser headless, il controllo
  Emby o la creazione dei workflow successivi dal template TaskFlow root;
- cambiare il significato generale di `notify_daily` per le serie non Follow;
- permettere Follow nella modalità TaskFlow manuale della sidebar.

## Anti-obiettivi

- non considerare una registrazione TCS fallita come un fallimento dello Start
  già accettato da TaskFlow;
- non ripetere Submission, Create o Start per recuperare una risposta TCS
  mancante;
- non includere nei JSON token TCS/TaskFlow, cookie, CAPTCHA, password account
  o header HTTP;
- non usare contemporaneamente log locali e database TCS come fonti dello
  storico consumato.

## Approcci considerati

### 1. Modalità globale Locale/Remoto

Un'impostazione avrebbe scelto quale storico usare. Conserva subito entrambe le
modalità, ma introduce due fonti autorevoli e richiede una sincronizzazione dei
run seedbox nei file Windows. È rimandata alla fine del progetto.

### 2. Fallback locale automatico

JSpider sarebbe passato ai log quando TCS non risponde. È stato escluso perché
una risposta persa può nascondere una registrazione TCS riuscita e produrre
duplicati.

### 3. Solo remoto, fail closed — scelto

Il flag `Segui stagione` significa TCS remoto. Se TCS non è disponibile,
JSpider conserva l'operazione come registrazione pendente e permette soltanto
il retry idempotente della chiamata TCS. Nessun fallback locale.

La stessa modalità è disponibile nel Quick Workflow della Ricerca globale. Una
selezione 2160p/1080p può provenire da articoli o siti diversi: ogni versione
mantiene la propria provenienza e i run futuri confluiscono in una sola
Submission e in un solo workflow TaskFlow.

## Configurazione

`config.local.json` e il pannello Impostazioni ricevono tre campi:

- `tcsFollowBaseUrl`: origine TCS senza path, query o fragment;
- `tcsFollowToken`: Bearer token dedicato `JSPIDER_FOLLOW_API_TOKEN`;
- `tcsFollowCollaborator`: collaboratore facoltativo, per esempio
  `@yazyazoo`, da inviare nel primo run.

I primi due sono obbligatori per abilitare `Segui stagione`. Il token TaskFlow
rimane distinto. I valori vengono gestiti dallo stesso repository delle
impostazioni già usato da JSpider e non vengono copiati nei log.

Al salvataggio JSpider normalizza l'origine come TaskFlow (HTTPS, oppure HTTP
soltanto per loopback) e chiede il permesso host opzionale di Chrome per quella
origine. Un permesso negato impedisce di salvare una configurazione remota
utilizzabile.

L'assenza o invalidità della configurazione disabilita il flag con una ragione
esplicita. Le operazioni Quick Workflow normali restano disponibili.

## Disponibilità del flag

Il flag è disponibile soltanto quando:

- il contesto è un singolo articolo oppure una raccolta della Ricerca globale;
- la serie è stata validata con TMDB;
- tutte le versioni selezionate appartengono alla stessa stagione;
- le versioni si normalizzano esattamente in `{1080p}` oppure
  `{2160p, 1080p}`, con al massimo una versione per qualità; 720p, qualità
  ignote e due release della stessa risoluzione restano fuori dal Follow remoto;
- la stagione è maggiore di `0`; gli speciali sono esclusi dalla prima
  versione remota;
- è selezionato almeno un host;
- è attivo Quick Workflow con Autodownload;
- TaskFlow e TCS Follow sono configurati;
- la cartella log è configurata e autorizzata.

Nella Ricerca globale, ogni versione selezionata deve avere identità completa:
`siteId`, articolo originale e almeno un delivery path risolto. Se una sola
versione è priva di provenienza, il flag è disabilitato con un errore riferito a
quella versione; non viene esclusa silenziosamente dalla selezione.

La cartella log resta obbligatoria perché il file TCS è l'outbox persistente che
permette il retry senza ricostruire o reinviare il workflow.

## Comportamento del flag

Attivare il flag non chiama TCS e non modifica il database. JSpider valida la
selezione e prepara l'identità remota. Non invoca `FollowLogHistoryReader`, non
legge i vecchi log e non sottrae link.

Al click su Quick Workflow vengono inviati tutti i link delle versioni e degli
host scelti dall'operatore, come in un normale primo run. Questo vale anche per
una raccolta multisorgente della Ricerca globale. La pipeline resta:

1. Submission JDownloader;
2. Create TaskFlow;
3. Start TaskFlow.

Se Submission o Create falliscono, TCS non viene chiamato. Se Create riesce ma
Start fallisce, JSpider conserva il workflow creato e offre il retry del solo
Start dalla sidebar.

## I due file associati

Il log Quick Workflow mantiene il nome corrente:

```text
<stem-follow>.json
```

L'outbox TCS usa lo stesso stem:

```text
<stem-follow>.tcs.json
```

In un file manager ordinato per nome i due documenti rimangono adiacenti. Il
secondo suffisso non soddisfa il pattern dei vecchi log Follow e quindi non
viene letto accidentalmente dallo storico locale.

Entrambi contengono lo stesso `registrationId` UUID. Il documento TCS è un
envelope locale versionato:

```json
{
  "schemaVersion": 1,
  "kind": "tcs-follow-registration",
  "registrationId": "8f29f506-e4a1-4f85-bf30-7ad68994cafa",
  "pairedLogFileName": "<stem-follow>.json",
  "state": "awaiting_start",
  "draft": {
    "workflowId": "4469927",
    "sources": [],
    "selection": {},
    "submittedLinks": [],
    "startAttempt": null
  },
  "attempts": [],
  "request": null
}
```

`draft` conserva prima di Start tutto ciò che serve a completare o recuperare
l'operazione: workflow ID, provenienza, selezione e link sottoposti. `request` è
`null` fino allo Start confermato; successivamente è esattamente il body previsto
da `POST /follow-api/v1/follows`.
`attempts` conserva soltanto timestamp, esito HTTP e codice errore stabile; non
conserva header, token o body remoti. Gli stati ammessi sono `awaiting_start`,
`start_uncertain`, `start_failed`, `pending`, `registered`, `conflict` e
`manual_action_required`.

Il log associato deve essere stato scritto con successo prima della pipeline
remota. Dopo Create e **prima** di inviare Start, JSpider crea e forza su disco
l'outbox con workflow ID, selezione e URL sottoposti. Subito prima della chiamata
Start aggiorna e forza `draft.startAttempt` con timestamp e stato `requested`.
Solo allora invia Start. In questo modo un crash lascia la prova dell'intenzione
di Start e il workflow ID necessario alla verifica.

- Start riuscito: JSpider completa `request`, imposta `pending` e chiama TCS;
- errore Start certo: imposta `start_failed` e offre `Riprova Start`;
- esito di rete incerto dopo una richiesta Start inviata da JSpider: imposta
  `start_uncertain` e verifica via `GET` lo stesso workflow TaskFlow.

`Riprova Start` esegue sempre prima `GET /api/v1/workflows/{workflowId}`. Se il
workflow risulta già avviato, JSpider completa la registrazione TCS; se non è
avviato, richiama esclusivamente Start tramite il client TaskFlow di JSpider.
Non ripete Submission o Create. La WebUI TaskFlow non fa parte del percorso
Follow: creazione, Start, verifica e retry appartengono tutti a JSpider.

Prima del POST TCS, sia il log sia l'outbox completa devono risultare scritti su
disco. Gli errori di scrittura nel percorso remoto sono bloccanti e non vengono
ignorati come semplice diagnostica.

## Provenienza e percorsi di consegna

JSpider estende snapshot e risultati di sblocco con percorsi non segreti per
ogni versione selezionata. Per Keeplinks/Filecrypt distingue sempre:

- `articleUrl`: articolo originario che porta al raccoglitore, conservato come
  identità e riferimento per l'operatore;
- `entryUrl`: URL Keeplinks/Filecrypt che ha richiesto lo sblocco;
- `lastUnlockedUrl` del delivery path scelto: pagina finale già sbloccata dalla
  quale si leggono i link.

I percorsi sono:

- `direct`: `entryUrl` e `lastUnlockedUrl` coincidono con l'URL dell'articolo;
- `keeplinks`: `entryUrl` è il container originale e `lastUnlockedUrl` è l'URL
  effettivo della landing quando i link diventano leggibili;
- `filecrypt`: stessa regola, usando il container Filecrypt.

Il controller conserva questi dati dopo aver chiuso la scheda di appoggio. Non
conserva cookie, CAPTCHA, form, token o HTML. Per ogni versione il controller
prova i collector nell'ordine corrente e si ferma al primo Keeplinks/Filecrypt
risolto che produce i link selezionati e inviati. L'altro collector non viene
salvato né interrogato nei run successivi. `deliveryPaths[]` resta un array per
compatibilità del contratto, ma nel Follow v2 contiene esattamente un elemento
per versione. La provenienza non viene appiattita a livello dell'articolo.

La mancanza di un percorso valido blocca il flag prima della pipeline, perché il
contratto TCS richiede `deliveryPaths` non vuoto.

Le fonti vengono raggruppate per coppia canonica `siteId + articleUrl`, ma al
loro interno ogni versione mantiene `sourceVariantKey` e
`deliveryPaths[]`.
La stessa fonte può quindi servire sia 2160p sia 1080p, ciascuna con la propria
landing scelta; fonti diverse rimangono separate senza produrre workflow
distinti.

## Contratto multisorgente JSpider → TCS

Il contratto Follow passa a `schemaVersion: 2` e usa sempre `sources`, anche nel
caso di un singolo articolo:

```json
{
  "schemaVersion": 2,
  "sources": [
    {
      "sourceId": "sha256(siteId+articleUrl)",
      "siteId": "titanhd",
      "articleUrl": "https://example.invalid/article/4k",
      "versions": [
        {
          "sourceVariantKey": "titanhd:123:2160p",
          "deliveryPaths": [
            {
              "type": "direct",
              "entryUrl": "https://example.invalid/article/4k",
              "lastUnlockedUrl": "https://example.invalid/article/4k"
            }
          ]
        }
      ]
    },
    {
      "sourceId": "sha256(siteId+articleUrl)",
      "siteId": "hditaliabits",
      "articleUrl": "https://example.invalid/article/1080p",
      "versions": [
        {
          "sourceVariantKey": "hditaliabits:456:1080p",
          "deliveryPaths": [
            {
              "type": "keeplinks",
              "entryUrl": "https://example.invalid/container/1080p",
              "lastUnlockedUrl": "https://example.invalid/landing/1080p"
            }
          ]
        }
      ]
    }
  ]
}
```

`sourceId` è esattamente lo SHA-256 del JSON canonico `{siteId, articleUrl}`.
Ogni elemento di `selection.versions` conserva sia la chiave di presentazione
della Ricerca globale, la qualità normalizzata `2160p`/`1080p` e il
`sourceVariantKey` originale prodotto dall'adapter.
La coppia `sourceId + sourceVariantKey` identifica senza ambiguità i delivery
path da usare; la chiave globale non viene usata per rileggere l'articolo. TCS
calcola `chain_key` dal TMDB ID, stagione, host, versioni e array canonico delle
fonti. L'ordine ricevuto non cambia l'identità: fonti e versioni sono ordinate e
deduplicate prima dell'hash.

Il database TCS mantiene ancora una sola riga radice e le righe run successive.
La radice riceve `sources JSONB` validato; non viene creata una catena per ogni
articolo. Il contratto v1 a fonte singola non viene usato da JSpider remoto e va
aggiornato prima del deploy iniziale.

## Payload JSpider → TCS

Il client chiama:

```http
POST {tcsFollowBaseUrl}/follow-api/v1/follows
Authorization: Bearer <tcsFollowToken>
Idempotency-Key: <registrationId>
Content-Type: application/json
```

Il body segue `docs/jspider-follow-contract.md` della repo TCS e include:

- identità serie: TMDB, eventuale Trakt, titolo e stagione;
- collaboratore TCS configurato, quando presente;
- `sources[]` con `siteId`, URL articolo e percorsi di consegna con le relative
  landing riusabili e versioni associate;
- host e sole versioni scelte dall'operatore;
- workflow ID restituito dallo Start;
- tutti gli URL realmente inviati alla Submission, compresi `.rev`;
- timestamp dello Start;
- `registrationId` e nome del log associato.

Preset, task, cleanup, password UnRAR e configurazione TMDB non vengono copiati:
TCS conserva il `root_workflow_id` e leggerà il `creation_payload` da TaskFlow.

La registrazione iniziale attiva il flag Follow dedicato sulla stagione e usa
le API TCS già esposte per assegnare la serie e abilitare `notify_daily`. Il
flag Follow è distinto da `notify_daily`: il primo governa l'orchestratore, il
secondo continua a governare le notifiche TCS esistenti. I retry di
registrazione sono idempotenti e possono riscrivere gli stessi valori senza
creare una seconda catena. Creazione della radice Follow, assegnazione della
serie e abilitazione di `notify_daily` avvengono in un'unica transazione
PostgreSQL dietro l'API; nessun client esegue SQL diretto.

## Risposte e stati

- `201`: nuova registrazione; outbox `registered`;
- `200`: retry idempotente già registrato; outbox `registered`;
- `409`: outbox `conflict`, nessun retry automatico;
- `400`, `401` e `413`: outbox `manual_action_required` con codice stabile;
- `503 follow_api_not_configured`: `manual_action_required`;
- timeout, rete, `429` e altri `5xx`: outbox resta `pending`.

Prima dell'invio JSpider serializza il body e applica lo stesso limite di
`256 KiB`; un payload eccedente non viene inviato e richiede intervento
manuale. Una risposta `200/201` è accettata soltanto se contiene il
`rootWorkflowId` atteso.

Una risposta non conclusiva non attiva il Follow locale e non ripete la
pipeline TaskFlow.

## Recupero dopo errore TCS

La sidebar mostra l'azione coerente con ogni outbox non conclusa:

- `awaiting_start`: verifica il workflow e, se non è già partito, esegue il
  solo Start;
- `start_failed`: `Riprova Start`;
- `start_uncertain`: verifica automatica dell'esito della richiesta Start già
  inviata da JSpider;
- `pending`: `Riprova registrazione TCS`;
- `manual_action_required`: retry della sola registrazione dopo la correzione
  della configurazione, quando il payload resta valido;
- `conflict`: nessun retry; intervento manuale.

`Riprova registrazione TCS`:

1. rilegge l'outbox dal disco;
2. verifica schema, articolo e workflow ID;
3. ripete soltanto il POST con lo stesso `Idempotency-Key` e lo stesso body;
4. aggiorna stato e tentativi del file.

Il pulsante Quick Workflow resta bloccato finché esiste per la stessa catena una
outbox diversa da `registered`. Se sono presenti più outbox non concluse, la
sidebar le elenca separatamente e non ne seleziona una in modo implicito. Gli
errori mostrati non contengono URL o segreti.

## Run remoti multisorgente

Quando TCS rileva un nuovo episodio italiano, il worker accede con lo stesso
account del sito usato nel primo run, recuperando le credenziali dal provider
segreti predisposto sulla seedbox. Per ogni versione apre direttamente il
`lastUnlockedUrl` dell'unico delivery path scelto nel primo run. Cookie e
sessioni del browser Windows non vengono trasferiti. Non torna normalmente
all'`articleUrl` e non ripete Keeplinks/Filecrypt o CAPTCHA.
L'articolo originario resta disponibile soltanto come riferimento diagnostico e
per l'intervento umano.

Se una landing non è più valida, reindirizza al raccoglitore o richiede un nuovo
CAPTCHA, il worker non tenta uno sblocco automatico e non usa l'articolo come
fallback: imposta `manual_action_required` e invia l'avviso previsto. Una nuova
landing verrà acquisita attraverso un'azione esplicita dell'operatore in una
fase successiva del progetto.

Il worker cerca esclusivamente le versioni associate nelle rispettive landing.
Unisce i link prodotti dalle landing scelte, li deduplica, poi unisce le fonti
e sottrae l'unione dei `rar_links` di tutti i run precedenti.

La riusabilità della landing è un requisito di compatibilità, non
un'ipotesi. Prima di abilitare Follow remoto per un adapter si esegue una prova
da seedbox: login headless con lo stesso account, apertura del solo
`lastUnlockedUrl`, nessun cookie Windows e nessun passaggio dal CAPTCHA. Se la
prova fallisce, quell'adapter/sito resta non idoneo al Follow remoto finché non
viene implementato un meccanismo remoto di sblocco. JSpider continua a
supportarlo nel Quick Workflow normale, ma non permette di registrarlo come
fonte Follow. Non esiste un fallback automatico all'articolo o al CAPTCHA.

Per una selezione iniziale 2160p + 1080p il lotto è pronto soltanto quando sono
disponibili entrambe le versioni del nuovo episodio. Se una fonte o una versione
manca, non viene creato un workflow parziale: il worker mantiene l'attesa e
ritenta secondo la pianificazione TCS (`+5h` iniziali, poi `+6h`, avviso dopo
`5d`). Se il primo run contiene soltanto 1080p, i run futuri non aggiungono 4K.

Quando tutte le versioni attese sono presenti, TCS esegue una sola Submission
JDownloader con tutti i package, rilegge il `creation_payload` del workflow
radice, sostituisce soltanto `packages`, crea e avvia un solo nuovo workflow.

Ogni run completato aggiunge alla stessa catena il nuovo workflow ID TaskFlow e
i `rar_links` realmente sottoposti. Questi link sono lo storico da sottrarre nei
run successivi, compreso il caso di package name riutilizzati dal releaser.

La stagione non introduce un secondo calcolo di completamento. La logica oggi
contenuta nel notifier Telegram TCS — episodio col numero più alto della
stagione, disponibilità italiana e risultato `N/N [completed]` — viene estratta
in un evaluator di dominio condiviso, senza cambiarne il comportamento. Il
notifier Telegram e l'orchestratore Follow chiamano lo stesso evaluator. Il
tag Trakt `season_finale`, quando presente, conferma il risultato; quando manca,
la regola esistente `numero episodio italiano == totale episodi attesi` resta il
fallback.

Dopo che l'evaluator condiviso dichiara il season finale, l'orchestratore
verifica tramite Emby che tutti gli episodi attesi siano comparsi in **tutte**
le versioni seguite. Se il primo run contiene 2160p e 1080p, ogni episodio deve
quindi esistere in Emby in entrambe le qualità; se contiene soltanto 1080p,
basta quella versione.

Il matching Emby usa il provider ID TMDB della serie, numero stagione e numero
episodio, non il titolo testuale. Per ogni episodio considera tutte le
`MediaSources` e classifica la qualità dalla risoluzione del video: 2160p con
altezza almeno 2000 pixel, 1080p con altezza da 1000 a 1999 pixel. TCS riceve
origine Emby e API token da configurazione/segreti del deploy
(`FOLLOW_EMBY_BASE_URL`, `FOLLOW_EMBY_API_TOKEN`); questi valori non entrano nel
database Follow né nei log JSpider.

Solo dopo la verifica completa una singola transazione PostgreSQL disattiva il
flag Follow e purga dal database Follow la radice, i run e i `rar_links` della
stagione. `notify_daily` è a livello serie: viene disattivato nella stessa
transazione soltanto se non esistono altre catene Follow attive per la stessa
serie. Lo storico dei workflow continua a esistere in TaskFlow; Emby fa fede
per i media già acquisiti. Una stagione successiva richiederà un nuovo primo
run JSpider perché avrà un nuovo articolo/landing.

## Confini dei moduli

- `src/background/tcs-follow-client.ts`: URL, Bearer, POST e risposte tipizzate;
- `src/domain/tcs-follow-registration.ts`: DTO, validazione, mapping e stati
  dell'outbox;
- estensione di `src/background/log-directory.ts`: scrittura atomica, lettura e
  aggiornamento del file `.tcs.json`;
- `src/background/application.ts`: orchestration dopo Start e azione di retry;
- `src/sidebar/follow-season.ts`: disponibilità remota e presentazione;
- `src/sidebar/index.ts`: configurazione, invio contesto e comando di retry;
- Ricerca globale: espone il flag remoto nel proprio Quick Workflow e passa la
  provenienza per versione senza appiattirla in una singola fonte;
- impostazioni e documentazione: nuovi campi TCS.

Il vecchio reader locale e le funzioni di sottrazione non vengono cancellati;
non sono chiamati dal percorso remoto.

## Error handling e sicurezza

- timeout breve e abortabile per le chiamate TCS;
- nessun retry mutante automatico; il retry è esplicito e idempotente;
- errori UI e log contengono soltanto codici sicuri;
- token e header non entrano negli eventi Quick Workflow;
- URL e link RAR restano nei due file, coerentemente con i log Follow attuali;
- scritture outbox atomiche tramite file temporaneo/sostituzione, secondo le
  capacità della File System Access API già usata dal progetto;
- una risposta persa è recuperata dallo stesso `registrationId`.

## Compatibilità

- Quick Workflow senza flag non cambia;
- la Ricerca globale può attivare Follow soltanto quando ogni versione
  selezionata ha provenienza, delivery path completi e adapter dichiarato
  compatibile con la riapertura remota;
- i vecchi log Follow restano leggibili, ma non vengono consultati dal percorso
  remoto;
- nessuna migrazione automatica dei log esistenti;
- il flag remoto richiede che API e migration Follow TCS siano già deployate;
- il worker remoto TCS può essere sviluppato successivamente senza cambiare il
  contratto del primo run.

## Verifica

I test devono dimostrare almeno:

- salvataggio e caricamento dei tre nuovi campi impostazioni;
- flag disabilitato senza configurazione TCS;
- richiesta del permesso Chrome per l'origine TCS;
- stagione `0` e selezioni senza delivery path rifiutate;
- qualità diverse da 1080p/2160p e doppie versioni della stessa qualità
  rifiutate dal Follow remoto;
- percorso remoto che non invoca il reader dello storico locale;
- `awaiting_start`, `start_failed` e `start_uncertain` recuperati sempre con
  GET-before-Start senza nuova Submission o Create;
- Quick Workflow multisorgente con due articoli che produce una sola
  registrazione Follow;
- nessuna chiamata TCS prima di Start riuscito;
- creazione di log e outbox con stesso stem e registration ID;
- outbox durabile dopo Create e prima della richiesta Start;
- intenzione Start forzata su disco prima del POST e recovery GET-before-Start;
- errore Start certo seguito dal retry del solo Start in JSpider;
- risposta Start persa verificata senza usare la WebUI TaskFlow;
- payload con URL effettivamente sottoposti, inclusi `.rev` e doppia versione
  2160p/1080p;
- persistenza dei delivery path direct/Keeplinks/Filecrypt e della landing
  effettiva senza dati di sessione;
- worker che usa la landing sbloccata senza rileggere l'articolo né ripetere il
  CAPTCHA;
- versione con Keeplinks e Filecrypt che conserva e riusa soltanto il primo
  collector risolto;
- adapter non compatibile con la riapertura seedbox escluso dal flag remoto;
- landing scaduta che produce `manual_action_required` senza fallback;
- mapping stabile di ogni versione al proprio `sourceId`;
- una versione con più collector ignora tutti quelli successivi al primo
  risolto;
- `201` e `200` finalizzano l'outbox;
- timeout/`5xx` lasciano `pending` e non ripetono Submission/Create/Start;
- `413` e `follow_api_not_configured` richiedono intervento manuale;
- retry esplicito che esegue un solo POST TCS;
- `409` e autenticazione non valida richiedono intervento manuale;
- token e header assenti da JSON ed errori;
- worker TCS che aspetta tutte le versioni selezionate e crea un solo workflow;
- registrazione iniziale atomica tra radice Follow, assegnazione e
  `notify_daily`;
- season finale 2160p + 1080p che non chiude finché ogni episodio non possiede
  entrambe le MediaSources richieste in Emby;
- notifier Telegram e Follow che usano lo stesso evaluator di completamento e
  producono lo stesso risultato `N/N completed`, compreso il fallback senza tag
  Trakt `season_finale`;
- catena solo 1080p che richiede soltanto quella qualità;
- chiusura di una stagione che mantiene `notify_daily` se la stessa serie ha
  un'altra catena Follow attiva;
- transazione terminale che non lascia flag, notifiche e righe Follow in stato
  parziale in caso di rollback;
- regressione completa di Quick Workflow normale e log esistenti.

## Sequenza di consegna

1. prova di compatibilità per ogni adapter: sblocco iniziale, login headless con
   lo stesso account e riapertura diretta della landing senza cookie Windows;
2. contratto API e persistenza multisorgente TCS;
3. impostazioni e client TCS in JSpider;
4. DTO, provenienza per versione e outbox `.tcs.json`;
5. sostituzione della preparazione locale con quella remota nella pagina
   articolo e nella Ricerca globale;
6. registrazione post-Start e retry dedicato;
7. worker TCS multisorgente, test, documentazione e prova locale end-to-end.
