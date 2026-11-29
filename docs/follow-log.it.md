# Log Segui: episodi e configurazione

[English](follow-log.md) · [JSON completo di esempio](follow-log.example.json)

Il flusso rimane manuale. Non vengono introdotti controlli all’apertura,
scansioni programmate, richieste delle date o creazioni automatiche.

Il file conserva i campi esistenti: runId, workflowName, sourceUrl, follow,
fileName, startedAt, updatedAt ed entries. La nuova sezione followRun è
versionata con schemaVersion: 1. Gli scambi Submission/Create/Start rimangono
integrali e nello stesso ordine.

## Sezioni di followRun

| Campo | Contenuto |
| --- | --- |
| sourceSite | ID e nome del sito della scheda |
| preferences | nome workflow, preset, metadata TMDB, password RAR, cleanup, autodownload, modalità protetta, profilo e limite bitrate |
| season | numero, stato active, expectedEpisodeCount:null, nextOnAirDate:null, completedAt:null |
| versions | tutte le codifiche selezionate prima della sottrazione degli URL |
| counts | link disponibili, inclusi nella richiesta, scartati, episodi unici, coppie episodio/codifica e file non identificati |
| progress | ultima fase/esito, workflowId, processedAt e processedEpisodes |

Ogni versione conserva key, packageName, password, articleUrl, articleId,
season e technical, quando disponibili. groups contiene gli archivi separati
per host e nome: archiveName, host, season, episodes, identifiedBy e files.
Ogni episodio ha number e onAirDate:null.

Ogni file conserva URL completo, fileName, kind (rar/rev/unknown), part e
inCurrentSubmission. Questo flag significa **incluso nella richiesta del run
corrente**, non conferma di download o successo. Un file già elaborato nei run
precedenti resta nella fotografia con il flag false. La richiesta effettiva
rimane in entries, fase submission/kind request.

unresolvedFiles conserva i link che non possono essere associati con sicurezza,
con reason: invalid_url, missing_episode, ambiguous_episode o season_mismatch.
Non blocca né modifica il workflow manuale.

## Episodi e successo

Sono riconosciute sigle come S01E03, S01E03E04, S01E03-E04 e S01E03-04.
Le parti RAR e i REV vengono raggruppati nello stesso archivio. Nomi ambigui
o sigle di stagioni diverse non vengono indovinati. I limiti del parser sono
in src/domain/follow-log.config.json.

Se il file non indica l’episodio, si può usare un package esplicito SxxExx:
identifiedBy diventa package_name. Un URL opaco mantiene kind unknown.
La classificazione come episodio elaborato richiede almeno un RAR riconosciuto
incluso nel run e una risposta Start accettata; REV da soli e file di tipo
sconosciuto non generano conferme episodio.

Prima di Start accettato, processedAt è null e processedEpisodes è vuoto.
Una risposta Start riuscita valorizza il timestamp e le coppie
versionKey/season/episode. Questo significa **workflow avviato**, non download
completato. Create riuscito seguito da Start fallito conserva workflowId,
status failed e nessun episodio confermato. Le risposte originali restano
disponibili per un futuro recupero dei package senza reinvio.

counts.submittedEpisodes conta gli episodi unici; submittedEpisodeVersions
conta le coppie episodio/codifica. Lo stesso E02 in 1080p e 2160p conta uno
e due rispettivamente. I conteggi descrivono la selezione del run; l’esito è
sempre in progress e negli scambi API.

Per i log Segui i metadata degli scambi riportano anche taskflowBaseUrl e
integrationId effettivi. Token amministrativi e chiavi API non vengono aggiunti.

## Prova La famiglia Panini

1. Ricarica l’estensione e la pagina, poi valida serie e stagione.
2. Seleziona le codifiche, il preset e gli host desiderati; abilita Segui stagione.
3. Conferma le versioni e premi Quick Workflow una sola volta.
4. Dopo Start accettato, apri Log JSON: lo spoiler **Segui · episodi e impostazioni**
   mostra la stessa sezione salvata nel file storico.
5. Per i 27 URL forniti: E01 ha 9 RAR e 5 REV; E02 ha 8 RAR e 5 REV.
   Con una codifica, il riepilogo conferma due episodi elaborati.
6. Conserva il file nella cartella log. La prossima esecuzione manuale continua
   a sottrarre gli URL di tutti i run Segui con Start riuscito.

Il riconoscimento degli episodi arricchisce il log; la sottrazione resta basata
sugli URL esatti. I log normali non ricevono followRun. I log Segui precedenti
restano utilizzabili per lo storico URL senza migrazione.

L’esempio JSON contiene URL, ID e Start **simulati**, generati dalle stesse
funzioni del programma. Non rappresenta un invio reale e non va copiato nella
cartella log: runId e fileName lo identificano come EXAMPLE-NOT-EXECUTED.
