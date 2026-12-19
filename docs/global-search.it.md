# Ricerca globale

## Convalida del contenuto e ricerca: due fasi

**1 · Trova e convalida il titolo.** Inserisci titolo, anno e tipo oppure un ID/link completo IMDb/TMDB. **Cerca su IMDb** usa l’ID disponibile; **Cerca su TMDB** cerca i metadati per titolo o ID. Invio avvia soltanto questa ricerca metadati. I candidati mostrano locandina, trama, rating e premi: MDBList fornisce i rating e i premi quando configurato, JustWatch completa il proprio rating e OMDb fornisce i premi solo se MDBList non li restituisce. Gli arricchimenti sono asincroni e facoltativi. Scegli **Valida questo titolo**, oppure conferma esplicitamente titolo e anno senza TMDB ID; il successivo controllo Emby è informativo e non blocca la ricerca.

**2 · Cerca sui siti, Prowlarr e aMule.** Si abilita solo dopo la convalida. Profilo, limite bitrate e stagione appartengono a questa fase; ogni motore parte soltanto dal proprio pulsante, comprese le varianti ITA. I motori condividono l’identità convalidata senza ripetere il lookup. Cambiare titolo, anno, tipo o ID annulla la convalida; modificare le opzioni della fase 2 la conserva. Una stagione o un limite non validi non cancellano la ricerca o le selezioni precedenti.

La pagina normale aperta vuota o precompilata non avvia ricerche automaticamente. **Confronta con altri siti** è un comando esplicito dalla sidebar: richiede prima il titolo convalidato e trasferisce il suo riferimento alla pagina di confronto.

## Richieste Seer

La maniglia verticale **Seer** è disponibile soltanto nella Ricerca globale. Al primo uso legge la configurazione e, se necessario, mostra **Autorizza Seer**; nessuna richiesta Jellyseerr parte prima dell’apertura. Il filtro iniziale è **Stato richiesta: Da approvare** e **Carica altre** aggiunge 20 richieste per volta.

Titolo e locandina aprono l’elemento nella propria istanza Jellyseerr. **Approva richiesta** è visibile solo quando lo stato lo consente e richiede sempre un clic esplicito. **Carica nella ricerca** sostituisce la pagina corrente con una Ricerca globale pulita, inserisce l’ID TMDB nel campo visibile, lo risolve e convalida automaticamente l’unico risultato corrispondente. Non avvia Siti, Prowlarr o aMule: scegli poi manualmente il motore desiderato. Caricare un’altra richiesta elimina risultati e selezioni della precedente.

La maniglia resta nell’angolo superiore: chiusa è sul bordo destro della pagina, aperta si aggancia al bordo sinistro del drawer. Un clic apre o chiude senza perdere richieste, filtro e paginazione già caricati; trascinandola orizzontalmente si ridimensiona il drawer e la larghezza viene ricordata.


## Siti e Prowlarr

Il titolo convalidato è condiviso dai tre motori; stagione, profilo e limite si impostano nella fase 2. **Cerca nei siti** aggiorna soltanto lo spoiler **Siti**; **Cerca su Prowlarr** avvia e aggiorna soltanto **Prowlarr**. Ogni ricerca apre il proprio spoiler. Puoi lasciarli aperti entrambi: chiuderli conserva risultati e selezioni, senza interrompere le ricerche. Titolo/anno cercati, avanzamento ed eventuali errori restano leggibili nelle intestazioni. I comandi per importare nella raccolta appartengono solo ai Siti.

Configura URL e API key nella sezione Prowlarr delle impostazioni. Al primo uso compare **Autorizza e cerca**: premilo per concedere a Chromium accesso al solo server configurato. Sono supportati server HTTPS e HTTP su localhost/127.0.0.1; per server remoti usa HTTPS. Prowlarr viene interrogato via API nella pagina estensione, senza iframe e senza dipendere dal Local Bridge. Non viene interrogato all’apertura della pagina o quando premi Cerca nei siti.

Gli ID/link IMDb e TMDB vengono risolti e convalidati nella fase 1. Prowlarr riceve sempre il testo **titolo anno**, senza parentesi, sia per film sia per serie. **Stagione** parte vuoto, anche arrivando da un articolo: lascia vuoto per tutte le stagioni oppure inserisci **S01** o **1** per aggiungere S01 alla query. **Cerca su Prowlarr ITA**, accanto a Cerca su Prowlarr, avvia soltanto quella ricerca aggiungendo **ita** in fondo: titolo anno ita, oppure titolo anno S01 ita. Il titolo nei campi comuni resta invariato; il pulsante normale non conserva ITA. Nell’intestazione dello spoiler si vede il testo esatto inviato. La richiesta è limitata alla categoria video Movies o TV.

La tabella Prowlarr mostra nome completo, indexer, dimensione, seeders e data quando presenti. Il titolo apre la pagina del tracker in una nuova scheda quando disponibile. **Filtra risultati…** filtra immediatamente i nomi già ricevuti, senza distinguere maiuscole/minuscole: ad esempio S01 o HEVC. Il contatore indica visibili/totali. **Svuota filtro** ripristina tutta la tabella. Il filtro non viene salvato e riparte vuoto alla ricerca successiva. La tabella usa l’intestazione fissa e scorrimento interno; gli errori di rete/autenticazione sono distinti dai risultati vuoti. **Interrompi ricerca Prowlarr** annulla soltanto quel ramo.

Premi le intestazioni **Nome**, **Indexer**, **Dimensione**, **Seeders** o **Pubblicato** per ordinare in crescente; premi di nuovo la stessa intestazione per il decrescente. La freccia indica la direzione. Dimensioni e seeders usano valori numerici, le date il loro istante reale; i valori mancanti restano in fondo. Il filtro conserva l’ordinamento, senza nuove richieste. Una nuova ricerca riparte nell’ordine restituito da Prowlarr.

Ogni riga offre due icone inline compatte con tooltip e nomi accessibili: **Invia al client** invia il risultato al client scelto dalla configurazione Prowlarr; **Scarica .torrent** avvia il salvataggio del file sul PC senza inviarlo al client. I pulsanti operano solo al clic e mostrano stato/errori nella propria riga, conservati durante filtro e ordinamento. Durante l’invio e dopo il successo, Invia al client è disabilitato per evitare duplicati nella pagina aperta. Se Prowlarr segnala un risultato scaduto, ripeti la ricerca; se l’esito di rete è incerto, controlla il client prima di riprovare. Scarica .torrent è disabilitato quando manca un file scaricabile; un risultato disponibile solo come magnet non viene trasformato in un .torrent. Se il proxy dell’indexer restituisce un redirect anziché il file, usa la pagina del tracker o Invia al client. I download locali seguono le impostazioni del browser.

I torrent non vengono inviati a TaskFlow/JD e non partecipano alla classifica MediaInfo delle versioni dei siti.

Apri **Ricerca globale** nella barra di JSpider per partire dal titolo della scheda. Per una ricerca vuota, usa **clic destro sull’icona JSpider → Ricerca globale**, anche se sei su una pagina qualsiasi. Si apre una scheda dedicata: dalla barra è precompilata con titolo, anno e tipo della pagina corrente, mentre il clic destro apre il modulo vuoto. Puoi modificarli; per le serie indica la stagione per evitare di confrontare stagioni diverse.

La ricerca usa le ricerche interne dei siti e legge i MediaInfo degli articoli compatibili. Su HDItaliaBits cerca nei titoli senza imporre la frase esatta, che può escludere titoli composti; i risultati vengono poi filtrati localmente per identità. Ogni sito avanza indipendentemente: in coda, ricerca, analisi e completamento. Un sito senza risultati scompare; un sito non raggiungibile o che richiede accesso rimane visibile. Se necessario accedi al sito nello stesso profilo browser e ripeti la ricerca. Non vengono copiate password di login.

Su CtrlHits, MondoWarezz e LostPlanet la ricerca nel titolo usa i termini senza imporre la corrispondenza esatta dell’intera frase, che può restituire zero risultati anche per articoli presenti. Le corrispondenze vengono comunque verificate localmente per titolo, anno, tipo e IMDb quando disponibile.

Gli avvisi localizzati di Oltre il Paradiso, come “la ricerca nel sito non ha prodotto risultati”, vengono classificati come ricerca vuota e non come errore di lettura.

Su Oltre il Paradiso la ricerca nativa è limitata ai titoli e alle categorie video, comprese le sottocategorie: gli ebook e gli altri contenuti esclusi non consumano il limite di risultati prima del confronto. Il filtro è condiviso con la ricerca delle altre codifiche nella sidebar.

DDLItalia mostra l’avviso di zero risultati anche fuori dal modulo di ricerca: JSpider legge quel riquadro dedicato e lo distingue da errori di accesso, blocchi temporanei e problemi di rete.

La ricerca comprende tutti i [nove siti supportati](supported-sites.it.md), con i domini esatti elencati nel catalogo.

### Ricerca con ID o link

Il campo **ID IMDb / TMDB**, accanto ai pulsanti, accetta un ID IMDb come `tt0078748`, un numero TMDB come `348`, oppure il link completo del contenuto, per esempio `https://www.themoviedb.org/movie/348-alien` o `https://www.imdb.com/title/tt0078748/`.

Con un ID compilato non devi inserire titolo e anno: JSpider li recupera da TMDB e aggiorna anche **Tipo**. Per un numero TMDB scegli prima Film o Serie TV, perché i due cataloghi hanno ID distinti; un link completo contiene già questa informazione. L’ID ha precedenza sul testo dei campi. Per tornare alla ricerca per titolo, svuota il campo ID. Se l’ID è errato o non trovato, compare un errore senza ripiegare sul vecchio titolo. Serve una chiave o un token TMDB configurato.

Nella Ricerca globale la risoluzione dell’ID precede la ricerca sui siti: viene cercato il titolo identificato e i risultati conservano il controllo IMDb quando disponibile. Le versioni vengono poi scelte e importate normalmente; la conferma TMDB resta nella fase 1 della raccolta.

Quando un risultato ha un sottotitolo separato (es. Melania Rea – Oltre il caso), il filtro preliminare consente di leggere l’articolo anche cercando il titolo base. La verifica finale richiede comunque la corrispondenza del titolo originale/alias o dell’IMDb, rispettando anno, tipo e stagione. Un sottotitolo compatibile da solo non rende selezionabile un contenuto diverso.


### Formato Card / Tabella

**Formato** sceglie renderer indipendenti: Card conserva i raggruppamenti esistenti, Tabella aggiunge 9 colonne compatte (flag, versione/sito, video, bitrate video, totale, file/durata, audio, link/azioni e, all'estrema destra, data articolo). La selezione è unica: cambiare formato, ordinamento o filtri non cambia i flag. La cornice gialla segue la selezione; badge/stella indicano separatamente la proposta automatica.

I filtri combinabili **4K, 1080, 720, SD** partono con 4K e 1080 attivi. Le risoluzioni ignote o fuori da questi gruppi restano visibili per non nascondere articoli da leggere. Il contatore indica eventuali selezioni nascoste: l’importazione conserva anche quelle. I filtri sono solo visivi, non cambiano profilo o confronto.

Card e Tabella mostrano la data di pubblicazione dell'articolo quando il sito la espone con metadati affidabili; altrimenti mostrano **Non disponibile**. La data è solo informativa e non filtra ancora i risultati. In Tabella la colonna **Data articolo** è ordinabile come le altre e i valori mancanti restano in fondo.

In Tabella premi le intestazioni per ordinare crescente/decrescente; **Ordina per** espone anche i singoli dati raggruppati (codec, HDR, bit depth, durata, dimensione video e audio). L’ordinamento audio considera la prima traccia, mentre tutte le tracce disponibili restano visibili nella cella. **Dettagli** espande i dati tecnici e la motivazione senza aprire un’altra pagina. I valori mancanti restano in fondo all’ordinamento.

Audio viene letto da MediaInfo inglese/italiano, AVInaptic e riepiloghi BDInfo: lingua, formato, canali e bitrate per ogni traccia disponibile. Nessun dato viene inventato quando manca. I link diretti Filestore o Terabytez hanno precedenza sui contenitori alternativi, evitando sblocchi Filecrypt inutili.

## Viste e colonne
Seleziona **Per sito** per mantenere una card per fonte, oppure **Per qualità** per raggruppare prima le migliori globali, poi le migliori dei singoli siti e le alternative; gli stati delle ricerche e i siti senza risultati sono in fondo. Dopo la conclusione di ogni sito la pagina ricalcola l’ordine: i siti e le versioni con le migliori scelte correnti salgono in cima, senza cambiare i flag modificati manualmente. La vista **4K e 1080p affiancati** usa due colonne fisse: 4K a sinistra e 1080p a destra, ordinate prima per migliori globali, poi migliori del sito e alternative. Le altre risoluzioni sono accodate in basso, seguite dagli articoli da leggere e dagli stati. Su schermi stretti le colonne vanno in verticale. Il selettore colonne è disabilitato in questa vista, ma la scelta precedente viene ripristinata tornando alle altre. Gli stessi flag vengono mantenuti passando tra le viste; ogni versione compare una sola volta.

Il selettore **Colonne** consente 1, 2, 3 o 4 colonne. La pagina usa tutta la larghezza disponibile; su finestre strette il numero si riduce per mantenere leggibili i nomi. Vista e numero scelto vengono ricordati localmente. I gruppi con poche versioni occupano l’intera larghezza invece di lasciare colonne vuote.

## Candidati
- Verde scuro con badge **★ Migliore**: proposta globale 4K/1080p. La cornice gialla indica separatamente che la versione è selezionata.
- Verde chiaro: proposta migliore del singolo sito.
- Grigio: alternativa.
- **Identità da verificare**: dati insufficienti per una selezione automatica; selezione manuale consentita.
- **Host da verificare**: link ancora nascosti o dentro contenitori; disponibilità da verificare dopo lo sblocco.

Ogni versione mostra il tipo di collegamento rilevato: **Link diretti**, **Keeplinks**, **Filecrypt** o **LFiCrypt**, anche combinati. Se gli URL sono ancora nascosti, il tipo viene indicato come da verificare.

L’assenza dell’ID IMDb nell’articolo non rende incerta una corrispondenza esatta di titolo, anno e tipo. Un ID IMDb presente ma discordante viene sempre scartato.

L’anno di ricerca è facoltativo: se gli articoli identificano un unico film con anno noto, le proposte automatiche funzionano anche lasciandolo vuoto. Se invece emergono film omonimi con anni o ID IMDb diversi, viene richiesto di precisare anno o IMDb prima di preselezionare versioni. I titoli numerati, per esempio Alien e Alien³, restano distinti.

Il confronto usa il solo bitrate della traccia video nella stessa risoluzione/stagione, con HEVC ×2 rispetto ad AVC. Il bitrate totale serve soltanto per la soglia. Non ci sono categorie sorgente/REMUX/codifica o relative priorità. Puoi cambiare i flag. Dopo la prima modifica manuale, i risultati tardivi non cambiano la selezione. Puoi ripristinare le proposte automatiche con il pulsante dedicato.

La ricerca ammette gli host archivio già supportati, **Filestore** e **Terabytez**. I link protetti non vengono trattati come disponibilità certa. La scelta finale di uno o di entrambi gli host avviene dopo **Importa nella raccolta**.

## Articoli con dati nascosti
La ricerca iniziale non ringrazia automaticamente. Se un articolo nasconde versioni o MediaInfo, la card mostra **Ringrazia e carica le versioni** al posto di una versione fittizia. Fino allo sblocco non è selezionabile né confrontato; nella vista per qualità compare in **Articoli da leggere**.

Il pulsante usa il ringraziamento del sito con l’account corrente (eventuali crediti o dobloni sono indicati nel suggerimento), rilegge lo stesso articolo e sostituisce il contenitore con le versioni reali. Dopo ogni ringraziamento riuscito il confronto e i colori vengono aggiornati su tutte le versioni disponibili. Finché non modifichi i flag, la selezione segue le nuove proposte; dopo una scelta manuale i flag restano quelli scelti e le nuove versioni non li sostituiscono. Usa **Usa proposte globali** per riallinearli al confronto aggiornato. Se una versione scelta scompare, viene rimossa dalla selezione senza sostituirla automaticamente. Un ringraziamento fallito conserva la selezione precedente. Gli errori restano nella card e consentono un nuovo tentativo. Se i MediaInfo sono già leggibili ma i link sono nascosti, puoi usare **Ringrazia e rileggi articolo**. Viene richiesta solo la versione cliccata: sui siti che sbloccano l’intero articolo possono comparire più versioni.

Non vengono inviati link a JD o TaskFlow. Filecrypt e Keeplinks con CAPTCHA restano nei controlli della raccolta. Dopo lo sblocco vengono conservati tutti i link Filestore e Terabytez della versione; host non supportati restano esclusi.

## Importazione in JSpider
Premi **Importa nella raccolta**. Le ricerche ancora pendenti vengono interrotte. JSpider si apre nella stessa scheda con le sole versioni scelte, anche provenienti da siti diversi. Ogni versione mostra il collegamento al suo articolo. Conferma il titolo TMDB, poi conferma/ringrazia le versioni selezionate. Soltanto gli articoli scelti vengono ringraziati; gli eventuali CAPTCHA restano manuali nei controlli esistenti. Gli articoli che nascondono le versioni vanno prima sbloccati nella ricerca globale; si importano le versioni effettive.

Dopo l’importazione scegli **Filestore**, **Terabytez** o entrambi. JSpider blocca l’invio se una versione non dispone di nessuno degli host scelti; selezionandoli entrambi è sufficiente che ogni versione sia disponibile su almeno uno dei due. Se le password RAR differiscono, il normale controllo password richiede una scelta esplicita: il backend attuale riceve una sola password per workflow.

Il successivo Quick Workflow resta manuale e segue Submission → Create → Start. I log per fase rimangono disponibili; il campo `sources` conserva la provenienza di ciascun package della raccolta. I mirror con archivi identici vengono deduplicati; sovrapposizioni parziali richiedono una scelta esplicita.

**Segui stagione** è disponibile anche sulle raccolte globali: ogni qualità conserva il proprio articolo, la versione sorgente e la landing risolta. Si configura nella raccolta dopo l’importazione, non nella pagina di ricerca.

### Finalizzare il workflow nella stessa scheda

1. La Ricerca globale viene sostituita da JSpider a pagina intera nella medesima scheda browser. La scheda resta aperta e non viene effettuato un ritorno alla sidebar del sito di partenza.
2. **Fase 1:** conferma il titolo TMDB proposto oppure usa esplicitamente titolo e anno. Il controllo Emby rimane informativo.
3. **Fase 2:** verifica le versioni importate e confermale/ringraziale. I link protetti rimasti si sbloccano nei rispettivi controlli; ogni versione mantiene il proprio articolo sorgente. Controlla la password RAR, soprattutto se le fonti ne usano di diverse.
4. **Fase 3:** controlla preset, Autodownload e Cleanup, poi usa **Quick Workflow**; in alternativa scegli il ramo **TaskFlow** e completa Create/Start nella WebUI integrata.
5. Verifica esito e **Log JSON** nella pagina corrente. Per lo stato successivo dei task usa la WebUI TaskFlow.

L’importazione prepara la raccolta locale: non invia link a JD/TaskFlow e non crea o avvia workflow. Il workflow parte soltanto con i comandi espliciti della fase 3. [Manuale operativo completo](operator-manual.it.md).

## Diagnostica locale facoltativa
Per consentire al Local Bridge di leggere questa pagina, imposta `diagnosticBridgeExtensionId` in `config.local.json` con l’ID della companion locale e `jspiderExtensionId` nel config del bridge con l’ID JSpider. Le due voci sono disabilitate negli example. Il canale risponde solo a una richiesta di lettura della pagina globale già aperta: restituisce HTML visibile e riepilogo degli stati dei siti, senza impostazioni, token o comandi di azione. Il normale funzionamento di JSpider non dipende dal bridge.

## Confini
Nessun invio a JD/TaskFlow durante la ricerca. Nessun uso del Local Bridge in produzione. JSpider riusa una scheda autenticata e rispondente del sito senza navigarla. Se il contenuto dell’estensione nella scheda è obsoleto o non risponde, usa una nuova scheda temporanea. Attende la risposta del documento, senza dipendere dalla fine del caricamento delle risorse pubblicitarie. Quando serve apre al massimo una scheda temporanea in secondo piano per sito attivo e la chiude al termine. Le ricerche sono limitate da `src/search/config.json`: un limite raggiunto viene segnalato. I risultati sono temporanei e vanno ricercati di nuovo dopo il riavvio del browser. Se il processo del browser interrompe una ricerca, lo stato diventa interrotto e non viene segnalato come assenza di risultati.

## aMule: interfaccia originale

La pagina può aprirsi precompilata dalla sidebar oppure vuota dal clic destro sull’icona JSpider. I pulsanti **Cerca su aMule** e **Cerca su aMule ITA** usano gli stessi campi: titolo, anno ed eventuale stagione esplicita. Un ID IMDb/TMDB viene prima risolto nel titolo; ITA aggiunge soltanto il termine ita per quella richiesta. Entrambi avviano **Tutte le reti**. Il limite bitrate delle versioni dei siti non si applica ad aMule.

Lo spoiler **aMule** incorpora la WebUI originale live del server configurato. Aprendolo o usando **Apri / ricarica WebUI aMule** puoi consultarla anche senza un titolo. Le ricerche successive restano nelle schede native di aMule; risultati, filtri, ordinamenti e download si gestiscono lì. Chiudere lo spoiler non chiude l’interfaccia.

Al primo uso premi **Autorizza aMule**: JSpider chiede l’accesso al server configurato e il permesso opzionale scripting per collegare il pulsante al modulo originale. Il collegamento compila titolo e modalità, avvia una sola ricerca e lascia selezionata la nuova scheda nativa. Non modifica i file della WebUI sul server e non usa il bridge locale. URL/password provengono dalle impostazioni. Nessuna credenziale compare negli URL.

Se l’avvio non è verificabile, controlla il riquadro aMule prima di ripetere: JSpider non reinvia automaticamente. Se una futura WebUI cambia i controlli del modulo, viene mostrato un errore invece di avviare altre operazioni. I download richiedono un’azione esplicita nell’interfaccia originale e non sono inviati a JD o TaskFlow.

## Stagioni nei risultati dei siti

I flag **Stagioni** filtrano le versioni ammesse al confronto e all’importazione, in ogni vista. Tutte le stagioni rilevate partono selezionate; **Tutte** le riabilita. Le stagioni escluse vengono rimosse dalla selezione, anche se erano state scelte manualmente. Le scelte manuali rimaste ammesse vengono conservate. Le nuove stagioni emerse dopo un ringraziamento partono attive, mentre quelle già escluse rimangono escluse. Una nuova ricerca azzera il filtro. I flag delle risoluzioni conservano la loro funzione di sola visualizzazione. Non sono necessarie nuove impostazioni o chiavi nel config.

## Confrontare le versioni della sidebar

Nella fase 2 usa **Confronta con altri siti**: porta nella Ricerca globale le versioni effettivamente spuntate, entro le stagioni abilitate, con il limite bitrate corrente. La scelta iniziale rimane selezionata anche dopo l'arrivo di nuovi risultati. Il riferimento rimane disponibile se la ricerca sul sito di partenza fallisce. Non compare un secondo pulsante di confronto nelle raccolte globali.

Questo comando autorizza i ringraziamenti necessari per leggere i MediaInfo nascosti degli articoli corrispondenti. JSpider verifica di nuovo titolo, tipo e anno oppure IMDb prima di ringraziare. I contenitori con stagione ancora nascosta possono essere letti; le stagioni estranee non vengono confrontate. Gli articoli con identità incerta richiedono un intervento manuale. I ringraziamenti sono seriali e possono consumare crediti del sito. La ricerca normale **Cerca nei siti** conserva il comportamento in sola lettura.

Il riepilogo confronta ogni coppia stagione/risoluzione con le versioni attuali: **Attuale**, **Migliore dell’attuale**, **Equivalente**, **Stessi archivi**, **Non confrontabile** o **Fuori confronto**. Il criterio usa il bitrate della traccia video, con HEVC ×2 come stima empirica rispetto ad AVC; il bitrate totale serve soltanto per la soglia. A parità o con gli stessi archivi di un mirror non viene proposto un cambio. Un sito fallito, una ricerca troncata o dati tecnici mancanti rendono il confronto parziale: non equivalgono a "nessuna alternativa migliore".

Dopo ogni rilettura il riepilogo si aggiorna. **Usa miglioramenti** sostituisce le versioni attuali solo nei gruppi con un miglioramento; **Ripristina attuali** recupera i flag iniziali. Puoi cambiare i flag direttamente in card o tabella. **Importa nella raccolta** importa esattamente la selezione finale nella stessa scheda, dove prosegui manualmente il workflow. I riferimenti Filestore e Terabytez restano importabili; l’host finale si sceglie nella raccolta.

**Ferma letture automatiche** impedisce i ringraziamenti successivi; quello già iniziato può terminare. Chiudere la pagina ferma la coda successiva. Nella stessa sessione temporanea, ricaricare la pagina non ripete tentativi già eseguiti o con esito incerto. Un errore rimane nell'articolo, con eventuale nuovo tentativo manuale. Una nuova ricerca normale non eredita l'autorizzazione. Non vengono inviati link a JD o TaskFlow; CAPTCHA, importazione e avvio workflow restano ai comandi espliciti dell'operatore.

Il riferimento deve avere risoluzione e bitrate video leggibili: se la scheda mostra ancora un contenitore nascosto, carica prima le sue versioni e poi scegli quelle da confrontare.

Aprendo la globale dalla sidebar, sia con **Ricerca globale** sia con **Confronta con altri siti**, vengono mantenuti anche i flag delle stagioni: una stagione esclusa resta esclusa quando arrivano risultati o dopo un ringraziamento. Una nuova ricerca esplicita riparte con tutte le stagioni attive.

Il confronto riconosce i titoli bilingui (es. titolo italiano e originale separati da trattino) solo quando una componente è confermata dal campo **Titolo originale** nell’articolo. L’evidenza viene conservata nella rilettura. Per le serie, un anno di stagione diverso dall’anno di debutto non nasconde il risultato: senza IMDb coincidente resta **Identità da verificare**, escluso dalle proposte e dai ringraziamenti automatici. Gli IMDb discordanti e gli anni errati dei film restano esclusi.

Se il MediaInfo della versione scelta è leggibile ma non riporta il bitrate video medio, **Confronta con altri siti** apre comunque la ricerca. Il riferimento rimane selezionato e il confronto è indicato come parziale: per queste versioni scegli manualmente, senza proposte automatiche di miglioramento. Il bitrate massimo e quello totale non sostituiscono il bitrate video medio. Le versioni ancora nascoste o prive di MediaInfo devono invece essere caricate prima del confronto.
