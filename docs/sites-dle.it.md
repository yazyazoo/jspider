# ClubNews, CtrlHits, MondoWarezz e LostPlanet

[English](sites-dle.md)

Questa guida riguarda **quattro dei nove siti supportati**: per tutte le integrazioni consulta l’[elenco completo](supported-sites.it.md).

I quattro adapter usano il flusso già presente nella sidebar. Sono supportati
tutti i contenuti video: film, serie, documentari, docuserie, programmi TV,
animazione, concerti, teatro e sport. Libri, software, giochi e contenuti solo audio
restano esclusi. Le sezioni musicali miste richiedono una categoria video specifica
o un report con traccia video.

| Sito | Origini attuali | Corpo dell’articolo |
| --- | --- | --- |
| ClubNews | clubnews.biz, www.clubnews.biz | primo entry-content della scheda |
| CtrlHits | ctrlhits.online | wrapper thx |
| MondoWarezz | mondowarezz.cz | locandina-short/thx dell’articolo completo |
| LostPlanet | lostplanet.online | story_c della scheda completa |

Il browser deve essere già autenticato. Apri il singolo articolo e premi
l’icona JSpider. I report negli spoiler chiusi sono leggibili senza espanderli
e prima del ringraziamento. MediaInfo e AVInaptic usano il parser tecnico
esistente; per le serie i valori descrivono l’episodio campione del report.

JSpider legge i correlati del titolo corrente, quindi verifica il documento reale:
titolo e alias, anno, tipo, stagione ed eventuali ID IMDb. La sola etichetta del
link non basta. Il limite è 20 articoli con tre richieste contemporanee. Su
ClubNews, quando i correlati non contengono candidati, si usa anche una ricerca
GET nel titolo, limitata a due pagine. La richiesta usa il form avanzato con
full_search=1 e titleonly=3 (Titles), mai la ricerca predefinita Articles nel testo. Si applicano gli stessi filtri film/serie
e le stesse verifiche d’identità. Questa è la scoperta delle edizioni nella modalità singola scheda. La [Ricerca globale](global-search.it.md) è un flusso separato che confronta candidati tra tutti e nove i siti e importa raccolte multisito. Nessuno dei due flussi scansiona l’indice completo.

Le vetrine sono miste. Una categoria video riconosciuta oppure un report con traccia video costituiscono evidenza sufficiente. Libri, software e giochi restano esclusi anche se il testo contiene un report copiato; il solo anno nel titolo non basta. Su MondoWarezz l’h1
di avvertimento viene ignorato. Il numero di episodi viene dal titolo corrente,
non dallo slug eventualmente rimasto vecchio.

**Ringrazia le versioni selezionate** agisce solo sugli ID selezionati.
L’adapter rilegge l’articolo, invia il form di ringraziamento noto del sito solo
se bloccato e rilegge per confermare lo sblocco. Una conferma fallita resta un
errore. Gli articoli già sbloccati non ricevono altri ringraziamenti. Gli URL dei
contenitori passano ai moduli Keeplinks/Filecrypt esistenti, senza essere
scambiati per link archivio. Lettura e ringraziamento non inviano nulla a JD/TaskFlow.

I profili sono separati in src/sites/SITO/profile.json; module.ts collega ogni
profilo al piccolo adapter DLE condiviso. Limiti di rete ed endpoint osservato
del ringraziamento sono in src/sites/dle/config.json. Le origini autorizzate
restano nel catalogo siti e vengono riportate nel manifest compilato.
Il bridge di sviluppo non è necessario per usare l’estensione.

Le verifiche autenticate in sola lettura del 29 novembre 2026 hanno coperto un
film e una serie per sito. Nei film campione sono state trovate quattro edizioni
di Prometheus su ClubNews, sette di Fammi il piacere su CtrlHits, due di Sunny
Dancer su MondoWarezz e tre di Smetto quando voglio 2 su LostPlanet. I conteggi
dipendono dai correlati e dai risultati attuali. Durante le verifiche non sono
stati inviati ringraziamenti o workflow reali: richieste e conferma dei grazie
sono testate con risposte simulate. I post disco completo senza report video
utilizzabile mantengono vuoti i dati mancanti invece di stimarli.

Per questa versione il ringraziamento assistito richiede anche un anno leggibile nell’intestazione del sito; le schede senza anno non rientrano nelle verifiche eseguite.
