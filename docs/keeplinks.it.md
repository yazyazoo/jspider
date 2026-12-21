[English](keeplinks.md) | Italiano

# Keeplinks: verifica manuale nella pagina originale

JSpider non replica più il CAPTCHA nella sidebar e non invia moduli Keeplinks. La verifica resta nella pagina originale del contenitore.

## Flusso operatore

1. Seleziona una versione con Keeplinks nella sidebar o nella Ricerca globale.
2. Premi **Sblocca Keeplinks**. JSpider apre una propria scheda visibile Keeplinks.
3. Completa nella scheda la verifica richiesta dal sito.
4. JSpider controlla la pagina sbloccata e recupera soltanto URL Filestore e Terabytez supportati.
5. Quando trova i link, chiude soltanto la scheda che ha aperto e torna alla sidebar o alla Ricerca globale di partenza.
6. I link vengono associati solo alla versione che ha avviato lo sblocco. Nessun dato viene inviato a JD o TaskFlow.

**Apri verifica Keeplinks** riporta in primo piano la scheda se serve. Deselezionare la versione annulla l'attesa e chiude la scheda posseduta da JSpider. Le schede aperte manualmente dall'operatore non vengono riutilizzate né chiuse.

## Limiti

- CAPTCHA e challenge rimangono interamente nella pagina Keeplinks originale.
- Nessun OCR, copia del widget, tentativo automatico o FlareSolverr in questo percorso.
- Il parser legge gli elenchi e le caselle di testo già sbloccati usando i selettori in `src/collectors/keeplinks/config.json`.
- Schede chiuse, pagine cambiate, timeout e risposte non riconosciute producono un errore esplicito.
- Il flusso usa la sessione corrente del browser e non richiede il bridge locale.
- Keeplinks non è ammesso per **Segui stagione**: i cookie dello sblocco possono scadere prima dei run successivi.
