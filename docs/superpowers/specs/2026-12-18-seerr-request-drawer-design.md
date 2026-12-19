# Cassetto richieste Jellyseerr

## Intento

Portare le richieste Jellyseerr dentro JSpider senza automatizzare la scelta della sorgente. L'operatore sceglie una richiesta e decide manualmente se cercarla sui siti, su Prowlarr o su aMule.

## Interfaccia

- Una maniglia `Seer` apre lo stesso cassetto nella sidebar JSpider e nella Ricerca globale.
- Il cassetto mostra le richieste Jellyseerr e usa gli stessi filtri esposti da Jellyseerr; all'apertura il filtro predefinito è `Stato richiesta: Da approvare`.
- Ogni richiesta mostra soltanto:
  - stato;
  - locandina;
  - titolo;
  - collegamento all'item Jellyseerr, aperto in una nuova scheda;
  - pulsante `Approva richiesta`, quando la richiesta è approvabile;
  - pulsante `Carica nella ricerca`.

## Comportamento

- `Approva richiesta` approva la richiesta tramite l'API Jellyseerr e aggiorna quella card. In caso di errore mostra l'errore nella card e non presume che l'approvazione sia riuscita.
- `Carica nella ricerca` usa `tmdbId` e tipo media forniti da Jellyseerr.
- Dalla sidebar JSpider apre la Ricerca globale in una nuova scheda con l'item caricato.
- Dalla Ricerca globale sostituisce l'item corrente con quello scelto.
- JSpider convalida automaticamente il TMDB ID e popola titolo, anno e tipo.
- Dopo la convalida non parte alcuna ricerca: restano disponibili i normali pulsanti `Cerca nei siti`, `Cerca su Prowlarr` e `Cerca su aMule`.

## Dati e sicurezza

- URL e API key restano nelle impostazioni esistenti e vengono usati soltanto dal background dell'estensione.
- La pagina non riceve né visualizza la API key.
- L'elenco viene caricato all'apertura del cassetto e può essere aggiornato manualmente.
- Il cassetto carica 20 richieste per volta e offre `Carica altre`, così anche il filtro `Tutte` non avvia centinaia di letture dei dettagli in una volta sola.
- Il componente grafico e il client Jellyseerr sono condivisi fra sidebar e Ricerca globale, evitando due implementazioni divergenti.

## Fuori ambito

- Nessuna ricerca automatica su siti, Prowlarr o aMule.
- Nessuna approvazione automatica.
- Nessun ordinamento intelligente, assegnazione o gestione completa di Jellyseerr.
- Nessuna convivenza fra più istanze Seerr/Jellyseerr.

## Approcci considerati

1. **Cassetto condiviso** — scelto: accessibile da entrambe le superfici e non occupa spazio quando è chiuso.
2. **Elenco fisso nella Ricerca globale** — scartato: occupa spazio e non risolve l'accesso dalla sidebar.
3. **Pagina richieste dedicata** — scartato: aggiunge navigazione e complessità non necessarie al flusso manuale.
