# JSpider Remote TCS Follow — Design

## Intent

`Segui stagione` diventa esclusivamente l'ingresso di JSpider al Follow remoto
di Trakt ComingSoon (TCS). JSpider esegue il primo Quick Workflow scelto
dall'operatore, conserva i due JSON associati e, soltanto dopo uno Start
TaskFlow confermato, registra la stagione tramite l'API Follow di TCS.

I run successivi appartengono al processo remoto sulla seedbox. Il vecchio
Follow locale resta nel codice per un recupero futuro, ma non viene usato né
esposto in questa fase.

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
  Emby o la clonazione dei workflow successivi;
- modificare `notify_daily` di TCS;
- permettere Follow nelle raccolte multisorgente o nella modalità TaskFlow
  manuale della sidebar.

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

## Configurazione

`config.local.json` e il pannello Impostazioni ricevono tre campi:

- `tcsFollowBaseUrl`: origine TCS senza path, query o fragment;
- `tcsFollowToken`: Bearer token dedicato `JSPIDER_FOLLOW_API_TOKEN`;
- `tcsFollowCollaborator`: collaboratore facoltativo, per esempio
  `@yazyazoo`, da inviare nel primo run.

Entrambi sono obbligatori per abilitare `Segui stagione`. Il token TaskFlow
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

- la pagina corrente è un singolo articolo, non una raccolta globale;
- la serie è stata validata con TMDB;
- tutte le versioni selezionate appartengono alla stessa stagione;
- la stagione è maggiore di `0`; gli speciali sono esclusi dalla prima
  versione remota;
- è selezionato almeno un host;
- è attivo Quick Workflow con Autodownload;
- TaskFlow e TCS Follow sono configurati;
- la cartella log è configurata e autorizzata.

La cartella log resta obbligatoria perché il file TCS è l'outbox persistente che
permette il retry senza ricostruire o reinviare il workflow.

## Comportamento del flag

Attivare il flag non chiama TCS e non modifica il database. JSpider valida la
selezione e prepara l'identità remota. Non invoca `FollowLogHistoryReader`, non
legge i vecchi log e non sottrae link.

Al click su Quick Workflow vengono inviati tutti i link delle versioni e degli
host scelti dall'operatore, come in un normale primo run. La pipeline resta:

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
  "attempts": [],
  "request": {}
}
```

`request` è `null` fino allo Start confermato; successivamente è esattamente il
body previsto da `POST /follow-api/v1/follows`.
`attempts` conserva soltanto timestamp, esito HTTP e codice errore stabile; non
conserva header, token o body remoti. Gli stati ammessi sono `awaiting_start`,
`start_uncertain`, `start_failed`, `pending`, `registered`, `conflict` e
`manual_action_required`.

Il log associato deve essere stato scritto con successo prima della pipeline
remota. Dopo Create e **prima** di inviare Start, JSpider crea e forza su disco
l'outbox con workflow ID, selezione e URL sottoposti. Solo allora chiama Start.
In questo modo un crash o una risposta persa lascia almeno il workflow ID e la
prova che Start è stato richiesto.

- Start riuscito: JSpider completa `request`, imposta `pending` e chiama TCS;
- errore Start certo: imposta `start_failed` e offre `Riprova Start`;
- esito di rete incerto dopo una richiesta Start inviata da JSpider: imposta
  `start_uncertain` e verifica via `GET` lo stesso workflow TaskFlow.

`Riprova Start` richiama esclusivamente Start tramite il client TaskFlow di
JSpider, usando il workflow ID dell'outbox. Non ripete Submission o Create. Un
workflow avviato manualmente dalla WebUI TaskFlow non è associabile a Follow e
non viene registrato in TCS. JSpider non propone mai la WebUI come percorso di
recupero per un run Follow.

Prima del POST TCS, sia il log sia l'outbox completa devono risultare scritti su
disco. Gli errori di scrittura nel percorso remoto sono bloccanti e non vengono
ignorati come semplice diagnostica.

## Provenienza e percorsi di consegna

JSpider estende snapshot e risultati di sblocco con percorsi non segreti per
ogni versione selezionata:

- `direct`: `entryUrl` è l'URL dell'articolo e `lastUnlockedUrl` è `null`;
- `keeplinks`: `entryUrl` è il container originale e `lastUnlockedUrl` è l'URL
  effettivo della scheda quando i link diventano leggibili;
- `filecrypt`: stessa regola, usando il container Filecrypt.

Il controller conserva questi dati dopo aver chiuso la scheda di appoggio. Non
conserva cookie, CAPTCHA, form, token o HTML. Se più versioni usano percorsi
diversi, `deliveryPaths` li contiene tutti deduplicati. `landingUrl` è valorizzato
soltanto quando le versioni condividono una singola landing sbloccata;
altrimenti resta `null` e fanno fede i singoli percorsi.

La mancanza di un percorso valido blocca il flag prima della pipeline, perché il
contratto TCS richiede `deliveryPaths` non vuoto.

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
- `siteId`, URL articolo, landing e percorsi di consegna;
- host e sole versioni scelte dall'operatore;
- workflow ID restituito dallo Start;
- tutti gli URL realmente inviati alla Submission, compresi `.rev`;
- timestamp dello Start;
- `registrationId` e nome del log associato.

Preset, task, cleanup, password UnRAR e configurazione TMDB non vengono copiati:
TCS conserva il `root_workflow_id` e leggerà il `creation_payload` da TaskFlow.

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

## Confini dei moduli

- `src/background/tcs-follow-client.ts`: URL, Bearer, POST e risposte tipizzate;
- `src/domain/tcs-follow-registration.ts`: DTO, validazione, mapping e stati
  dell'outbox;
- estensione di `src/background/log-directory.ts`: scrittura atomica, lettura e
  aggiornamento del file `.tcs.json`;
- `src/background/application.ts`: orchestration dopo Start e azione di retry;
- `src/sidebar/follow-season.ts`: disponibilità remota e presentazione;
- `src/sidebar/index.ts`: configurazione, invio contesto e comando di retry;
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
- i vecchi log Follow restano leggibili, ma non vengono consultati dal percorso
  remoto;
- nessuna migrazione automatica dei log esistenti;
- il flag remoto richiede che API e migration Follow TCS siano già deployate;
- il worker remoto TCS può essere sviluppato successivamente senza cambiare il
  contratto del primo run.

## Verifica

I test devono dimostrare almeno:

- salvataggio e caricamento dei due nuovi campi impostazioni;
- flag disabilitato senza configurazione TCS;
- richiesta del permesso Chrome per l'origine TCS;
- stagione `0` e selezioni senza delivery path rifiutate;
- percorso remoto che non invoca il reader dello storico locale;
- nessuna chiamata TCS prima di Start riuscito;
- creazione di log e outbox con stesso stem e registration ID;
- outbox durabile dopo Create e prima della richiesta Start;
- errore Start certo seguito dal retry del solo Start in JSpider;
- risposta Start persa verificata senza usare la WebUI TaskFlow;
- payload con URL effettivamente sottoposti, inclusi `.rev` e doppia versione
  2160p/1080p;
- persistenza dei delivery path direct/Keeplinks/Filecrypt e della landing
  effettiva senza dati di sessione;
- `201` e `200` finalizzano l'outbox;
- timeout/`5xx` lasciano `pending` e non ripetono Submission/Create/Start;
- `413` e `follow_api_not_configured` richiedono intervento manuale;
- retry esplicito che esegue un solo POST TCS;
- `409` e autenticazione non valida richiedono intervento manuale;
- token e header assenti da JSON ed errori;
- regressione completa di Quick Workflow normale e log esistenti.

## Sequenza di consegna

1. impostazioni e client TCS;
2. DTO e outbox `.tcs.json`;
3. sostituzione della preparazione locale con quella remota;
4. registrazione post-Start e retry dedicato;
5. test, documentazione operatore e prova contro TCS locale.
