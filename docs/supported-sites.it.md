[English](supported-sites.md) | Italiano

# Siti supportati

JSpider supporta **9 siti**. Tutti e nove hanno uno scraper della singola scheda e un provider per la [Ricerca globale](global-search.it.md).

| Sito | Domini configurati |
| --- | --- |
| TitanHD | [titanhd.space](https://titanhd.space) |
| La Foresta Incantata | [laforestaincantata.me](https://laforestaincantata.me) |
| DDLItalia | [www.ddlitalia.biz](https://www.ddlitalia.biz) |
| Oltre il Paradiso | [oltreilparadiso.eu](https://oltreilparadiso.eu), [oltreilparadiso.foo](https://oltreilparadiso.foo), [oltreilparadiso.dad](https://oltreilparadiso.dad), [oltreilparadiso.tel](https://oltreilparadiso.tel), [oltreilparadiso.link](https://oltreilparadiso.link), [oltreilparadiso.fans](https://oltreilparadiso.fans) |
| ClubNews | [clubnews.biz](https://clubnews.biz), [www.clubnews.biz](https://www.clubnews.biz) |
| CtrlHits | [ctrlhits.online](https://ctrlhits.online) |
| MondoWarezz | [mondowarezz.cz](https://mondowarezz.cz) |
| LostPlanet | [lostplanet.online](https://lostplanet.online) |
| HDItaliaBits | [hditaliabits.online](https://hditaliabits.online) |

Origini e capacità configurate provengono da [src/sites/catalog.json](../src/sites/catalog.json). L’elenco descrive il supporto dell’estensione; non garantisce che il sito sia raggiungibile o che la sessione browser sia autenticata.

## Cosa è supportato

- La modalità singola scheda legge il titolo aperto e le edizioni collegate compatibili, confronta i MediaInfo e offre i normali controlli del workflow.
- La Ricerca globale usa il search interno di ciascun sito. Confronta i candidati tra siti e importa le versioni Filestore/Terabytez selezionate in JSpider nella stessa scheda browser; host e workflow si scelgono dopo l’importazione.
- Le categorie video includono film, serie TV, documentari, docuserie, programmi TV, animazione, concerti, teatro e sport. Restano esclusi libri, software, giochi e contenuti solo audio.
- Il ringraziamento è esplicito. Versioni e MediaInfo nascosti possono essere caricati dalla card della ricerca globale; le verifiche Keeplinks/Filecrypt restano assistite.
- Per le serie, durata e dimensioni riportate descrivono normalmente l’episodio campione del report. Le stagioni identificate vengono confrontate separatamente; quei valori non sono i totali della stagione.

Accedi ai siti nel profilo browser che usa JSpider. Il Local Bridge è uno strumento di sviluppo e non serve per l’uso normale.

## Guide per sito e flusso

- [Manuale operativo](operator-manual.it.md): validazione del titolo, scelta versioni e creazione workflow condivise, inclusi TitanHD, Foresta e DDLItalia.
- [Oltre il Paradiso](sites-oltreilparadiso.it.md): lettura della scheda, altre edizioni e cambi di dominio.
- [ClubNews, CtrlHits, MondoWarezz e LostPlanet](sites-dle.it.md): i quattro profili che condividono il flusso DLE. Quella pagina non è l’elenco completo dei siti supportati.
- [HDItaliaBits](sites-hditaliabits.it.md): pannelli qualità/stagioni, MediaInfo campione e rapporto con TitanHD.
- [Ricerca globale](global-search.it.md): tutti e nove i provider, confronto candidati, ringraziamenti espliciti e importazione nella stessa scheda.

Quando cambia un dominio, aggiorna il catalogo e gli eventuali profili o controlli URL del sito che usano esplicitamente quell’origine, quindi ricompila l’estensione come descritto in [Sviluppo](development.it.md).

CtrlHits legge il corpo completo dell’articolo principale, inclusi MediaInfo e contenitori fuori dal riquadro ringraziamenti. Commenti e articoli correlati restano esclusi dai link della versione.
