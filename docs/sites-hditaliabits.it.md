# HDItaliaBits

[English](sites-hditaliabits.md)

Apri un articolo film o serie TV su https://hditaliabits.online/ nel browser Chromium già autenticato e clicca l’icona JSpider. Il bridge di sviluppo non serve.

HDItaliaBits e TitanHD condividono release e possono pubblicare gli stessi URL RAR. Hanno impaginazioni, scraper e identità articolo separate. HDItaliaBits non viene reindirizzato a TitanHD.

Il selettore delle codifiche raccoglie più versioni nello stesso articolo. JSpider legge ogni pannello, anche nascosto, mantenendo insieme nome release, MediaInfo e link archivi/contenitori. Se manca un report, i dati restano mancanti: non viene usato quello di un’altra codifica. Gli articoli meno recenti con una sola versione usano il lettore dei report testuali, inclusi gli archivi delle serie conservati come testo. I dati tecnici TV descrivono un episodio campione; la stagione viene letta dal titolo attuale quando univoca.

Le altre edizioni vengono cercate soltanto tra i collegamenti alle altre qualità dell’articolo. Prima di aggiungerle si verificano titolo/anno/tipo/stagione reali ed eventuali ID IMDb. Questo è il percorso della singola scheda. HDItaliaBits partecipa anche alla [Ricerca globale](global-search.it.md), usando la ricerca interna nel titolo senza imporre la frase esatta. Nessuno dei due percorsi scansiona l’intero catalogo. Le categorie video o un report con traccia video identificano il contenuto; il solo URL numerico non basta. Sono inclusi documentari, programmi TV, animazione e video musicali. Una stagione nel titolo identifica una serie anche quando il sito aggiunge una categoria film/documentari.

Conferma le versioni selezionate con il normale pulsante di ringraziamento. JSpider rilegge l’articolo, lo ringrazia una sola volta se bloccato anche selezionando più codifiche, poi rilegge la pagina. Solo la conferma aggiornata sblocca i selezionati. Un articolo già ringraziato non richiede un nuovo ringraziamento. Keeplinks/Filecrypt usano lo sblocco assistito esistente. Lettura e ringraziamento non creano workflow TaskFlow e non inviano link a JD.

Il modulo è isolato in src/sites/hditaliabits. Fornisce un lettore delle qualità all’adapter e al client DLE condivisi. Selettori e categorie sono in profile.json; origini e pattern manifest nel catalogo siti. I log Segui mantengono l’URL articolo HDItaliaBits: l’articolo TitanHD è una fonte distinta anche quando gli URL degli archivi coincidono.

Verifiche in sola lettura del 29 novembre 2026: cinque codifiche Coyote vs. Acme, tre Street Fighter e l’articolo serie precedente La famiglia Panini con 54 URL di archivi tra Filestore e Terabytez. Nessun ringraziamento/Create/Start reale; richieste e conferma sono stati testati con risposte simulate.

Verificata anche la serie Blade Runner 2099 con tre qualità nel selettore stagione. Il nome package della stagione resta distinto dal file episodio campione; gli identificatori includono la stagione per separare qualità omonime tra stagioni.

I MediaInfo identici annidati in pre/code vengono contati una sola volta. I pannelli delle serie complete mantengono le proprie stagioni senza il falso avviso di stagione mancante; report realmente diversi o dati incompleti continuano a produrre avvisi. Su Pennyworth rimangono separate nove versioni nelle stagioni 1–3, con proposte indipendenti per stagione basate sul bitrate video equivalente.
