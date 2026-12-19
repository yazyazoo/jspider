[English](operator-manual.md) | Italiano

# Manuale operativo JSpider

Questo manuale accompagna l’operatore nella sidebar della singola scheda e nella pagina web della raccolta importata dalla Ricerca globale, fino all’invio dei package e alla creazione del workflow.

## Cosa può modificare JSpider

La maggior parte della sidebar prepara dati in sola lettura. Gli effetti
esterni avvengono soltanto quando l’operatore esegue esplicitamente una di
queste azioni:

| Azione | Effetto esterno |
| --- | --- |
| `Ringrazia e carica le versioni` / `Ringrazia e rileggi articolo` | Ringrazia l’articolo della card e rilegge versioni/MediaInfo; non invia package a JD/TaskFlow |
| `Importa nella raccolta` | Nessun invio esterno: prepara la raccolta locale e apre JSpider a pagina intera nella stessa scheda |
| `Approva richiesta` nel drawer Seer | Approva soltanto la richiesta Jellyseerr selezionata |
| `Carica nella ricerca` nel drawer Seer | Precompila e convalida TMDB nella Ricerca globale; non avvia alcun motore |
| `Ringrazia le versioni selezionate` | Invia il ringraziamento al sito sorgente e rilegge i link sbloccati |
| `Quick Workflow` | Invia i package a TaskFlow/JD e può creare e avviare un workflow |
| `Carica package su JD` | Invia i package a TaskFlow/JD, senza creare ancora il workflow |
| Create/Start nella WebUI TaskFlow | Crea o avvia il workflow attraverso TaskFlow |

Le ricerche TMDB e il controllo presenza Emby sono in sola lettura. JSpider non
chiama mai JD direttamente e non offre comandi di cancellazione o rollback dei
package.

[Elenco completo: nove siti supportati e domini](supported-sites.it.md).
La [guida DLE condivisa](sites-dle.it.md) riguarda soltanto ClubNews, CtrlHits, MondoWarezz e LostPlanet.
Per confrontare i candidati di tutti e nove i siti usa la [Ricerca globale](global-search.it.md).

## Prima di aprire la sidebar

1. Apri la pagina del singolo titolo su TitanHD, La Foresta Incantata, DDLItalia, Oltre il Paradiso, ClubNews, CtrlHits, MondoWarezz, LostPlanet o HDItaliaBits.
2. Verifica che TaskFlow e TMDB siano configurati. MDBList è facoltativo e
   aggiunge rating e premi. Emby è facoltativo e richiede
   `embyBaseUrl` ed `embyToken` in `config.local.json`.
3. Fai clic sull’icona dell’estensione JSpider. La sidebar compare nella pagina;
   la stessa icona la richiude.

La barra del titolo contiene:

- **Larghezza**: sceglie una delle cinque larghezze dell’overlay portabile.
- **Log JSON**: apre il registro locale dell’ultima esecuzione Quick Workflow.
- **Impostazioni**: apre un pannello che copre tutta JSpider, alla larghezza scelta, con sezioni TaskFlow, Seerr, Prowlarr, TMDB, OMDb, MDBList, Emby e log. I collegamenti in alto portano alle singole applicazioni; Salva resta visibile in basso. Torna a JSpider o Esc riapre la home con i dati raccolti.
  Collega una volta `config.local.json` per consentire a **Salva impostazioni**
  di aggiornare il file. Chromium riceve solo una copia dei valori salvati.
- **Aggiorna pagina**: rilegge la scheda corrente e le relative versioni.

Il pulsante in fondo **Apri WebUI TaskFlow** sostituisce la Home JSpider con la
WebUI amministrativa completa. Quando è aperta, il pulsante diventa **Torna a
JSpider**.

Il bordo verde arrotondato indica che gli input obbligatori della fase sono
validi. Le icone `i` nel cerchietto aprono spiegazioni contestuali. Il messaggio
fisso in basso mostra avanzamento ed errori delle operazioni.

## Dalla Ricerca globale al workflow nella pagina web

La pagina separa **1 · Convalida del contenuto** da **2 · Ricerca**. Dopo la convalida si abilitano i tre motori indipendenti **Siti**, **Prowlarr** e **aMule**; Prowlarr si avvia solo col suo pulsante e dispone di filtro temporaneo sui nomi (es. S01). Chiudere uno spoiler conserva i risultati. La raccolta si importa dai soli Siti. Ogni risultato Prowlarr ha due icone inline con tooltip: **Invia al client** (configurato in Prowlarr) e **Scarica .torrent** sul PC quando disponibile, con stati ed errori nella riga. [Dettagli della ricerca Prowlarr](global-search.it.md#siti-e-prowlarr).

1. Apri **Ricerca globale** dalla barra JSpider per usare il titolo corrente, oppure usa **clic destro sull’icona → Ricerca globale** per partire da una ricerca vuota.
   In alternativa apri la maniglia **Seer**: il filtro iniziale è **Stato richiesta: Da approvare**. Puoi cambiare stato, aprire la scheda Jellyseerr, approvare manualmente una richiesta oppure usare **Carica nella ricerca**. Quest’ultimo comando inserisce e risolve automaticamente l’ID TMDB, convalida l’unico risultato e sostituisce l’eventuale ricerca precedente, ma non avvia i motori.
2. Nella fase 1 inserisci titolo/anno/tipo oppure un ID/link, usa **Cerca su IMDb** o **Cerca su TMDB** e premi **Valida questo titolo** sul candidato corretto. I candidati aggiungono rating e premi MDBList, rating JustWatch e premi OMDb solo in fallback; il controllo Emby successivo è informativo. Invio cerca solo i metadati. La fase 2 si abilita dopo la convalida: scegli stagione, profilo e soglia e avvia il motore con il suo pulsante. Nessuna ricerca parte automaticamente all’apertura. I risultati e gli stati dei siti arrivano progressivamente e, dopo ogni sito concluso, le migliori proposte correnti salgono in cima senza modificare la selezione manuale.
3. Sblocca gli articoli con dati nascosti tramite il pulsante nella loro card. Dopo ogni ringraziamento riuscito il confronto viene rifatto e i flag seguono le nuove proposte. Completa quindi la scelta finale delle versioni.
4. Premi **Importa nella raccolta**. La stessa scheda passa dalla Ricerca globale a JSpider a pagina intera con le sole versioni scelte, anche provenienti da siti diversi. Il lavoro prosegue qui, senza tornare alla sidebar precedente. La provenienza di ogni versione resta disponibile nel collegamento al relativo articolo.
5. Nella pagina della raccolta completa le fasi 1–3 descritte sotto: conferma il titolo TMDB o titolo/anno, conferma o ringrazia le versioni selezionate, scegli Filestore e/o Terabytez e verifica password RAR, **Segui stagione** e impostazioni workflow.
6. Scegli **Quick Workflow** per l’invio e Create/Start con preset, oppure **TaskFlow** per completare Create/Start nella WebUI integrata. Controlla l’esito e il **Log JSON** nella stessa pagina; usa la WebUI per seguire l’esecuzione dei task.

**Importare la raccolta non invia package a JD/TaskFlow e non avvia il workflow.** L’invio avviene soltanto con l’apposito comando della fase 3. La scheda del sito sorgente può restare aperta separatamente; per completare queste scelte multisito continua nella pagina della raccolta.

[Viste, colori, host ammessi e limiti della Ricerca globale](global-search.it.md).

## Fase 1 — Trova e valida il titolo

Sono supportati tutti i contenuti video dei siti configurati, inclusi documentari, docuserie, programmi TV, animazione, concerti, teatro e sport. Libri, software, giochi e contenuti solo audio sono esclusi. Film/Serie TV nel selettore indica il tipo di metadati TMDB, non una restrizione di genere.

I generi TMDB in italiano compaiono sotto la locandina, con etichette a capo e senza troncamenti. Se il dato non è disponibile la sezione viene omessa. I cataloghi film e serie vengono riusati in memoria per evitare richieste ripetute; la loro indisponibilità non impedisce la ricerca o la validazione.


JSpider estrae inizialmente titolo, anno, tipo di contenuto e, quando presente,
ID IMDb dalla pagina aperta. Se TMDB è configurato, avvia automaticamente la
ricerca tramite il riferimento IMDb e mostra i candidati. Nessun candidato
viene validato senza conferma dell’operatore.

### Ricerca con ID o link

Il campo **ID IMDb / TMDB**, accanto ai pulsanti, accetta un ID IMDb come `tt0078748`, un numero TMDB come `348`, oppure il link completo del contenuto, per esempio `https://www.themoviedb.org/movie/348-alien` o `https://www.imdb.com/title/tt0078748/`.

Con un ID compilato non devi inserire titolo e anno: JSpider li recupera da TMDB e aggiorna anche **Tipo**. Per un numero TMDB scegli prima Film o Serie TV, perché i due cataloghi hanno ID distinti; un link completo contiene già questa informazione. L’ID ha precedenza sul testo dei campi. Per tornare alla ricerca per titolo, svuota il campo ID. Se l’ID è errato o non trovato, compare un errore senza ripiegare sul vecchio titolo. Serve una chiave o un token TMDB configurato.

La ricerca nella sidebar prepara la scheda: **Valida questo titolo** rimane una conferma manuale e non avvia workflow.

### Comandi di ricerca

Con il campo ID compilato, entrambi i pulsanti risolvono quell’identificativo. Senza ID valgono i comportamenti seguenti.

- Correggi **Titolo**, **Anno** o **Tipo** se i valori estratti sono errati.
- **Cerca su IMDb** riprova usando l’ID IMDb della pagina e, se necessario,
  passa al titolo/anno correnti.
- **Cerca su TMDB** esegue una nuova ricerca usando i campi modificati. È il
  comando da usare dopo aver cambiato manualmente il titolo.
- I loghi rating TMDB, IMDb e delle altre fonti aprono il titolo sul sito
  corrispondente senza modificare lo stato di JSpider.

La modifica di titolo, anno o tipo cancella la validazione e il risultato Emby
precedenti.

La scheda compatta mostra sempre i collegamenti a TMDB, IMDb, Rotten Tomatoes
critica e pubblico, Metacritic, Trakt, Letterboxd, JustWatch e alle altre fonti.
Se un voto è disponibile, appare accanto al logo; altrimenti rimane il solo logo
cliccabile. MDBList fornisce i propri rating e premi quando configurato; se i
premi mancano, OMDb può completarli senza mai sovrascrivere MDBList. JustWatch
viene interrogato senza chiave e in modo non bloccante. La trama è limitata a tre righe;
**Leggi tutto** la espande e **Mostra meno** la richiude. In questo modo restano
insieme locandina, metadati e comandi. I premi appaiono solo quando presenti;
un errore MDBList, OMDb o JustWatch non blocca la validazione.

### Conferma dei metadati

Usa **Valida questo titolo** quando il candidato mostrato è corretto. JSpider
memorizza ID TMDB e tipo di contenuto per la fase 3, poi avvia il controllo Emby
in sola lettura.

Usa **Usa esplicitamente titolo e anno senza TMDB ID** soltanto quando il
candidato descrive l’opera corretta ma non vuoi inviarne l’ID TMDB. Il fallback
è disponibile solo con un anno valido di quattro cifre. La fase 3 invierà titolo
e anno al posto di `tmdb_id`; Emby cercherà per titolo/anno e considererà
ambiguo più di un risultato esatto.

### Pannello Emby

Il pannello Emby è informativo e non blocca né modifica il workflow:

- **LED rosso — Presente**: esistono uno o più file corrispondenti; vengono
  mostrati i nomi senza directory ed estensione finale;
- **LED verde — Assente**: non è stato restituito alcun contenuto;
- **ambra — Ambiguo**: titolo/anno hanno prodotto più corrispondenze esatte;
- **ambra — Non verificabile**: permesso, token, rete, HTTP o risposta non valida
  impediscono una conclusione affidabile;
- **In attesa/Verifica**: il titolo non è ancora validato oppure il controllo è
  in corso.

Per una serie TV, il pannello elenca tutte le stagioni disponibili come pulsanti
compatti disposti a capo (`S01`, `S02`, ...). L’ultima stagione normale viene
selezionata automaticamente; `S00` viene usata solo se non esistono stagioni
normali. Per la stagione selezionata vengono mostrati tutti i nomi file distinti
dell’episodio 1, senza directory ed estensione finale. Fai clic su un’altra
stagione per caricarne l’episodio 1. Se E01 non esiste, JSpider lo indica
esplicitamente e non lo sostituisce con un altro episodio.

Un errore non viene mai trasformato in “Assente”. Il primo controllo può far
comparire la richiesta di permesso del browser per il dominio HTTPS Emby.

## Fase 2 — Scegli versioni e link

La fase 2 determina quali versioni diventano package TaskFlow/JD.

Sono letti anche i report AVInaptic a colonne senza parentesi o due punti e i riepiloghi BDInfo. Per BDInfo il peso è quello dell’intero disco; durata e bitrate si riferiscono alla playlist principale. Il peso della sola traccia video rimane vuoto se il report non lo pubblica. Il ringraziamento non serve per leggere i report già visibili, ma può essere necessario per sbloccare i link.

### Profilo di proposta

- **4K + 1080p**: propone i candidati preferiti per entrambe le risoluzioni,
  quando disponibili.
- **Scelta manuale**: non propone automaticamente; decide l’operatore.

**Scarta sorgenti oltre · Mb/s totali** applica un limite al bitrate totale.
Vuoto oppure `0` significa nessun limite. Le proposte usano i metadati
disponibili e restano indicative; tutte le checkbox sono modificabili.

All’interno della stessa risoluzione e stagione, JSpider confronta il bitrate
della sola traccia video. Per stimare una qualità equivalente applica il fattore
empirico AVC/H.264 `×1` e HEVC/H.265 `×2`; il bitrate totale non entra nella
classifica e serve soltanto al limite opzionale. Non ci sono categorie o priorità REMUX/WEB-DL/codifica. Se manca il bitrate video e non è ricavabile da dimensione della traccia e durata, la scelta resta manuale.

Ogni scheda mostra risoluzione, codec/HDR, bitrate video e totale, dimensione
del file e della traccia video, oltre alla motivazione della proposta. Eventuali
link bloccati o dati incompleti vengono segnalati nella motivazione.

Ogni versione mostra il numero di link già disponibili per host, ad esempio **Link già disponibili · Filestore: 66**. Il conteggio include gli URL RAR/REV validi senza duplicati e si aggiorna dopo lo sblocco dei contenitori. Se i link sono già leggibili nell’articolo, non serve sbloccarli.

### Sblocco e scelta degli host

**Ringrazia le versioni selezionate** ringrazia soltanto le versioni spuntate,
salta quelle già sbloccate, rilegge i link e mantiene sidebar e selezione aperte.
È l’unica scrittura della sidebar sul sito sorgente.

In **Host da inviare**, seleziona almeno un host che disponga di link per ogni
versione scelta. I contatori mostrano i link attualmente disponibili. La
submission include soltanto i link degli host spuntati.

Su Oltre il Paradiso i link già leggibili si confermano con **Conferma le versioni selezionate**, senza ringraziamenti. Le altre codifiche vengono cercate soltanto per il titolo aperto e filtrate per anno e stagione. Per i contenitori usa il pulsante della versione selezionata: [Keeplinks](keeplinks.it.md) mostra il CAPTCHA testuale nel riquadro, [Filecrypt](filecrypt.it.md) apre la verifica nella pagina originale e recupera i link automaticamente. [Dettagli](sites-oltreilparadiso.it.md).

### Password RAR

JSpider combina le password rilevate nelle versioni scelte. Una sola password
viene compilata automaticamente. Se le versioni riportano password diverse, la
fase 2 resta non valida finché l’operatore non inserisce manualmente quella
corretta. Il valore finale viene passato ai dati `unrar` del workflow; JSpider
non estrae direttamente gli archivi.

## Fase 3 — Scegli il percorso di creazione

Inserisci un **Nome workflow** con lettere o numeri ASCII. JSpider normalizza
spazi e caratteri non supportati. La fase 3 diventa valida soltanto quando le
fasi 1 e 2 sono valide e TaskFlow è configurato.

Scegli un solo ramo prima della submission. Quando l’invio inizia, JSpider
blocca le due modalità per impedire di mescolare accidentalmente i percorsi.

### Quick Workflow

Prima della prima esecuzione apri **Impostazioni**, scegli la cartella log Quick
Workflow e seleziona la directory locale `log` della repository nella pagina di
autorizzazione JSpider. Ogni esecuzione viene quindi copiata progressivamente
nel proprio file JSON storico.

Quick Workflow è il percorso semplificato predefinito.

In **Impostazioni**, “Esecuzione protetta” è attiva di default. Apre una scheda
JSpider dedicata in secondo piano. Mantienila aperta
fino al completamento: attende il controllo link di JD anche per diversi minuti
e prosegue con Create e Start. Puoi chiudere la sidebar durante l’attesa. Il
risultato rimane nel log JSON e nella sidebar. Dopo il successo la scheda si
chiude automaticamente; in caso di errore, anche di Start, rimane aperta.
Se chiudi o ricarichi manualmente la scheda di
esecuzione, JSpider non reinvia automaticamente i link: verifica prima lo stato
di package e workflow nella WebUI TaskFlow.

Disattivala per usare il precedente metodo nel background, senza una scheda
aggiuntiva. Questa modalità è comoda per controlli rapidi, ma nelle attese lunghe
Chromium può interrompere l’operazione prima di Create e Start. Il tooltip della
checkbox spiega entrambe le scelte. La preferenza vale anche per “Carica package
su JD” e resta salvata nel JSON tra sessioni. Dopo aver collegato config.local.json,
“Salva impostazioni” aggiorna il file e copia i valori nello storage Chromium.

1. Seleziona un **Preset TaskFlow**. Sotto il selettore appare la sequenza task.
2. Controlla **Autodownload** e **Cleanup**.
3. Fai clic una sola volta su **Quick Workflow**.

Quando selezioni un preset, il suo valore predefinito `cleanup_on_success` ha la
precedenza e aggiorna la checkbox Cleanup. Dopo puoi modificarla esplicitamente.

Con **Autodownload attivo**, un clic esegue in ordine:

```text
Submission package → Create workflow → Start workflow
```

Il preset è obbligatorio. Se una submission non restituisce un ID package
TaskFlow persistito e confermato, JSpider non crea il workflow.

Con **Autodownload disattivato**, JSpider esegue soltanto la Submission. I
package restano nel LinkGrabber di JD, non avvengono Create o Start e il preset
non è obbligatorio.

Non fare un secondo clic mentre il messaggio indica che l’operazione è in
corso. Se Create riesce ma Start fallisce, usa la WebUI TaskFlow per ripetere
soltanto **Start**, senza reinviare i package.

#### Riprendi dopo una Submission fallita

Se la Submission viene rifiutata per tutti i package, senza ID JD o TaskFlow accettati, oppure il tentativo fallisce prima dell’invio, compare **Riprendi** nella fase 3. Correggi il problema JD o la configurazione, poi premi il pulsante: riutilizza la richiesta originale, inclusi link, host, password, preset, metadati e flag. Non rilegge l’articolo e non ripete i ringraziamenti. Al successo prosegue con Create e Start, se Autodownload è attivo.

Mantieni aperta questa sidebar o pagina raccolta: la richiesta da riprendere resta in memoria nel pannello corrente. Le modifiche successive ai campi non cambiano la richiesta conservata. Nessun tentativo viene ripetuto automaticamente; ogni ripresa ha il normale log JSON per fase. In modalità protetta sostituisce soltanto la scheda del precedente tentativo fallito.

Una Submission «non confermata» può avere comunque raggiunto JD: verifica i package prima di premere **Riprendi**. Il pulsante non compare se risultano ID già accettati, se manca una risposta valida dopo l’invio oppure se l’errore riguarda Create o Start: controlla JD e la WebUI TaskFlow prima di qualsiasi nuovo invio.

#### Log JSON Quick Workflow

Il pulsante **Log JSON** nella barra titolo conserva e mostra soltanto l’ultima
esecuzione Quick Workflow. Le sezioni espandibili vengono aggiunte in ordine:
richiesta e risposta Submission, richiesta e risposta Create, richiesta e
risposta Start. Un errore viene registrato nella fase esatta con i dettagli
strutturati restituiti.

Il log si aggiorna durante l’esecuzione, sopravvive alla chiusura della sidebar
e non viene cancellato aprendo la WebUI. **Copia tutto** copia il documento JSON
completo; **Svuota** lo elimina dallo storage locale. Il contenuto è volutamente
in chiaro e può includere link, password RAR, nomi e identificatori. Token,
chiavi API e header HTTP non vengono aggiunti al log.

Ogni documento salva `sourceUrl`, l’URL canonico dell’articolo aperto. Un log
Follow remoto può includere anche il contesto della serie, ma resta soltanto uno
storico diagnostico. JSpider non legge mai i log locali per decidere un run
Follow successivo o sottrarre i link già consumati.

Lo stato autorevole è in TCS: `follow_runs` vincola le sorgenti selezionate e
conserva l’unione di tutti gli URL RAR/REV consumati. **Svuota**, la cancellazione
dei file storici o la revoca del permesso alla cartella log non azzerano la
catena remota e non rendono nuovamente disponibile un link già consumato. Usa la
WebUI TCS per controllare, sospendere o rimuovere la catena.

[Schema del log Segui, episodi e prova operatore](follow-log.it.md) · [JSON completo di esempio](follow-log.example.json).

### TaskFlow

Questo ramo lascia la creazione sotto il controllo della WebUI TaskFlow
integrata.

1. Seleziona **TaskFlow**.
2. Fai clic una sola volta su **Carica package su JD**.
3. Attendi l’apertura della vista Create integrata.
4. Controlla preset, ordine task, parametri e cleanup nella WebUI.
5. Usa Create/Start nella WebUI quando tutto è pronto.

Il primo pulsante esegue soltanto la Submission dei package e precompila nella
vista Create i dati comuni:

- ID package TaskFlow;
- nome workflow;
- tipo di contenuto;
- ID TMDB validato oppure fallback esplicito titolo/anno;
- password RAR, se presente.

Il workflow **non viene ancora creato**. La WebUI integrata è l’autorità per
preset, ordine task, JSON dei task, cleanup e azione finale Create/Start.

## Gestione sicura degli errori

- **Errore Quick Workflow**: apri **Log JSON** prima di ripetere l’operazione e
  controlla l’ultima fase registrata e la relativa risposta.
- **Submission non confermata**: non ripetere immediatamente l’azione. Il
  package potrebbe essere già visibile in JD anche se TaskFlow non è riuscito a
  confermarlo e persisterlo. Controlla prima JD e l’elenco package TaskFlow.
- **Workflow creato, Start fallito**: apri TaskFlow e ripeti soltanto Start.
- **Elenco preset non disponibile**: controlla URL/token TaskFlow e
  connettività; Quick Workflow con Autodownload resta bloccato finché non puoi
  selezionare un preset.
- **Pulsante disabilitato**: controlla bordi verdi delle fasi, link e host
  selezionati, conflitti password RAR, nome workflow e configurazione TaskFlow.
- **Titolo o link non aggiornati**: usa **Aggiorna pagina**. Dopo modifiche al
  codice o alla configurazione, ricarica l’estensione decompressa e aggiorna la
  pagina del titolo.

JSpider non contiene volutamente un comando “cancella package da JD”. Se
l’operatore abbandona una submission, la pulizia si esegue direttamente in JD o
tramite gli strumenti amministrativi TaskFlow appropriati.

## Ricerca aMule nella pagina globale

Puoi entrare dalla sidebar con il titolo precompilato oppure dal clic destro sull’icona JSpider e compilare titolo/anno o ID IMDb/TMDB. Premi **Cerca su aMule** o **Cerca su aMule ITA**: entrambi usano Tutte le reti; ITA aggiunge ita solo per quel clic. Al primo uso autorizza il server e il collegamento al modulo originale. Lo spoiler mostra la WebUI live già autenticata con la nuova ricerca selezionata. Usa i suoi filtri, le schede e i pulsanti di download. **Apri / ricarica WebUI aMule** riapre l’interfaccia senza avviare altre ricerche. In caso di esito incerto controlla le schede già presenti prima di ripetere l’avvio.

## Filtrare le stagioni

Nella fase 2 della sidebar i flag **Stagioni** mostrano S01, S02 e così via, inizialmente tutti attivi. Disattiva una stagione per escluderne versioni, proposte e invio a entrambi i rami workflow. **Tutte** riabilita le stagioni. Le proposte automatiche si ricalcolano per le stagioni ammesse; le scelte manuali ancora ammesse vengono conservate.

Gli stessi flag sono disponibili nello spoiler **Siti** della Ricerca globale, per Card e Tabella: le stagioni escluse non partecipano al confronto e non vengono importate nella raccolta. I filtri restano durante riletture, ringraziamenti e cambi vista; si azzerano cambiando articolo o avviando una nuova ricerca. Nuove stagioni caricate progressivamente partono attive. I dati senza stagione hanno il flag **Non identificata** quando sono presenti anche stagioni identificate. Il campo **Stagione** delle query Prowlarr/aMule rimane indipendente.

### Confrontare prima di creare il workflow
Nella fase 2, **Confronta con altri siti** conserva le versioni spuntate come riferimento e cerca alternative per le stesse stagioni e risoluzioni. Autorizza solo i ringraziamenti necessari ai MediaInfo degli articoli corrispondenti, con eventuali crediti del sito. Valuta il riepilogo aggiornato, usa **Usa miglioramenti** oppure modifica i flag e premi **Importa nella raccolta**. Completa il workflow nella pagina JSpider della medesima scheda. Il confronto non avvia download o workflow. [Regole, limiti e interruzione](global-search.it.md#confrontare-le-versioni-della-sidebar).

## Follow remoto TCS

**Segui stagione** è disponibile con TCS Follow configurato e Autodownload
attivo. La cartella log locale è uno storico diagnostico facoltativo e non può
bloccare la registrazione remota. Follow funziona sia dall'articolo sia dalla
Ricerca globale; in quest'ultima ogni qualità conserva il proprio articolo, la
propria versione e la propria landing.

1. Seleziona una release 1080p oppure una coppia 2160p + 1080p. Le due qualità
   devono avere nomi package distinti.
2. Risolvi Keeplinks o Filecrypt una sola volta per versione. JSpider include
   nel documento di registrazione la landing risolta e riusabile; per i siti
   direct articolo e landing coincidono.
3. Avvia il Quick Workflow. JSpider esegue Submission, Create e Start.
4. Soltanto dopo lo Start confermato JSpider registra la catena in TCS. Da quel
   momento i run successivi sono interamente remoti: TCS rilegge le landing,
   sottrae tutti gli URL RAR/REV già consumati e crea un solo workflow combinato
   con i package delle qualità selezionate.

In caso di errore JSpider o TCS mostrano fase e dettaglio del fallimento. Nessuna
azione Follow viene ripetuta automaticamente: verifica i sistemi e intervieni
manualmente. La WebUI TCS può sospendere o riattivare
la singola catena con **Follow automatico** senza cambiare **Notifica giornalmente**;
**Rimuovi Follow** elimina invece la catena. Al season finale TCS attende che Emby
confermi tutti gli episodi in entrambe le qualità selezionate prima del purge.
