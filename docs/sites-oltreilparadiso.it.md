[English](sites-oltreilparadiso.md) | Italiano

# Oltre il Paradiso

JSpider supporta tutte le singole schede video: film, serie, documentari, programmi TV, animazione, concerti, teatro e sport. Le categorie note e i report video identificano il contenuto. Libri, software, giochi e contenuti solo audio restano esclusi; le pagine indice non aprono la sidebar.

Apri l’articolo con l’account del sito già connesso e fai clic su JSpider. L’estensione legge i report MediaInfo/AVInaptic, anche con BBCode non interpretato e spoiler chiusi. Link diretti Filestore/Terabytez, password RAR e riferimenti IMDb vengono estratti soltanto dal corpo dell’articolo. Per le serie i dati tecnici si riferiscono a un episodio campione.

JSpider usa la ricerca interna solo per il titolo aperto. Prima di includere una versione controlla alias del titolo o IMDb concordanti, anno, tipo e stagioni. Legge al massimo tre pagine di risultati e venti articoli candidati, con tre letture contemporanee. Se la ricerca fallisce, la versione corrente rimane utilizzabile e compare un avviso. Se la stagione TV non è identificabile, viene proposta solo la scheda corrente. Questo descrive il percorso della singola scheda. Oltre il Paradiso ha anche un provider nel flusso separato di [Ricerca globale](global-search.it.md).

Nelle pagine verificate non serve ringraziare. **Conferma le versioni selezionate** valida localmente i link già leggibili. L’adapter esegue soltanto richieste GET.

Alcune release espongono soltanto contenitori. Per Keeplinks è disponibile una [prova di sblocco manuale con CAPTCHA nella versione selezionata](keeplinks.it.md), indipendente dal bridge locale. Filecrypt ha una [prova con verifica nella scheda originale e recupero locale dei link](filecrypt.it.md). I contenitori non vengono confusi con gli archivi e la versione non può essere inviata finché non sono disponibili link diretti di un host supportato. I dati del report restano visibili per il confronto.

Il parser riconosce anche le etichette italiane MediaInfo `Dimensione` e `Dimensione della traccia`, mantenendo separati file totale, video e audio. Nei report italiani i punti delle migliaia nelle quantità MiB/MB vengono interpretati correttamente, ad esempio `1.024MiB` = 1 GiB. Se il report DVD descrive un singolo VOB, dimensione e durata mostrate sono quelle di quel file, non dell’intero disco.

## Ricerca limitata ai video

La ricerca globale e la ricerca delle altre codifiche dalla sidebar usano la stessa configurazione in `src/sites/oltreilparadiso/search.config.json`. La richiesta attiva la ricerca avanzata nei soli titoli e invia le categorie video tramite il parametro ripetuto `catlist[]`: film e documentari, serie e docuserie, programmi TV, teatro, animazione, concerti, video musicali e sport. Libri, ebook, giochi, software e musica solo audio non occupano le pagine di risultati lette da JSpider.

Gli ID delle categorie sono quelli del modulo di ricerca del sito e includono le sottocategorie video. Rimangono presenti su ogni pagina della ricerca, con 12 risultati per pagina. I controlli successivi su titolo, anno, tipo e stagione restano attivi. Gli altri siti conservano i propri parametri.

## Cambi di dominio

Il dominio principale è `https://oltreilparadiso.dad`: la ricerca globale parte da questo indirizzo. I precedenti `.tel`, `.link` e `.fans` restano alias esplicitamente autorizzati per i link già aperti. Ricarica l’estensione e le pagine del sito dopo il cambio per applicare i nuovi permessi Chromium.

Origini esatte e pattern Chromium sono centralizzati nella voce `oltreilparadiso` di `src/sites/catalog.json`. Adapter e apertura dall’icona usano la stessa definizione; le chiavi delle versioni sono `oltreilparadiso:<id-articolo>`, indipendenti dal dominio.

Quando il sito cambia indirizzo, aggiorna quella voce, esegui `npm run verify` e ricarica l’estensione. Le richieste usano l’origine autorizzata dell’articolo aperto. Nuove origini non vengono accettate automaticamente. Il bridge separato di sviluppo ha la propria configurazione `allowedOrigins`.
