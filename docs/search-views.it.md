# Moduli di presentazione della Ricerca globale

L’operatore può confrontare Card e Tabella senza sostituire nessuna implementazione. GlobalOffer e selectedIds restano l’unico stato delle versioni e della selezione. Filtri, raggruppamenti e ordinamento non inviano link.

- src/search/page.ts orchestra ricerche e selezione condivisa.
- src/search/display.ts normalizza preferenze visive e filtri di risoluzione.
- src/search/results.ts richiama il renderer e conserva lo stato locale della vista per ricerca.
- src/search/views/registry.ts registra etichetta, funzione di rendering, supporto raggruppamento/ordinamento ed eventuali hook capture/restore.
- src/search/views/cards.ts mantiene i raggruppamenti a card.
- src/search/views/table.ts mostra nove colonne raggruppate; table-sort.ts ordina i dati grezzi, table-state.ts mantiene scroll/dettagli e link-count.ts condivide il conteggio host con l’ordinamento.
- src/domain/video-comparison.ts contiene bitrate video reale/equivalente e dati per la soglia totale.
- src/domain/audio.ts legge le tracce; src/ui/audio-summary.ts le presenta in entrambe le viste.

Per provare una terza modalità, aggiungi il modulo renderer e una voce nel registro. Selettore e validazione delle preferenze leggono quel registro. Riusa ResultsInput.selected/onToggle: non introdurre una seconda selezione o un flusso di importazione nel renderer. Aggiungi capture/restore se i ridisegni devono conservare uno stato locale. Le prove scartate si rimuovono soltanto dopo la scelta dell’operatore.

Il filtro visivo iniziale è 4K + 1080; le risoluzioni ignote o fuori gruppo restano visibili per verifica. Le versioni selezionate ma nascoste vengono conteggiate e importate comunque. A ogni aggiornamento dei risultati, l’ordinamento predefinito porta in cima le proposte globali, poi quelle del sito e le alternative; i gruppi sito seguono la loro migliore proposta corrente. Un ordinamento esplicito della tabella prevale. L’ordinamento audio considera la prima traccia, mentre tutte le tracce disponibili sono mostrate.

I flag **Stagioni**, condivisi con la fase 2 della sidebar, si applicano a tutte le viste: escludono versioni da confronto, selezione e importazione. I flag risoluzione continuano a controllare soltanto la visualizzazione.
