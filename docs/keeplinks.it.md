[English](keeplinks.md) | Italiano

# Keeplinks: prova di sblocco manuale

Il flusso manuale è stato verificato in Brave su Borgo: dopo la conferma umana
JSpider ha recuperato 17 link. I test automatici usano pagine simulate.

Le pagine finali Keeplinks con il nuovo elenco di link sono supportate insieme agli elenchi e alle caselle di testo già riconosciuti. JSpider legge i link nel riquadro del contenitore, senza eseguire gli script della pagina; i selettori sono configurati in `src/collectors/keeplinks/config.json`.

## Flusso operatore

1. Apri un articolo supportato e JSpider.
2. Seleziona una versione che contiene link Keeplinks. La preselezione dei
   candidati non apre contenitori e non carica CAPTCHA.
3. Premi **Sblocca Keeplinks** nel riquadro di quella versione.
4. JSpider apre una propria scheda di appoggio in secondo piano, mantenendo la
   sessione browser del contenitore. Se necessario invia il modulo Proceed.
5. L'immagine CAPTCHA compare nel riquadro. Trascrivi il codice e premi
   **Conferma codice**. **Rigenera** richiede un'immagine nuova e invalida il
   codice precedente.
6. Se la sessione ha già sbloccato il contenitore, vengono recuperati direttamente i link.
   Se il codice viene rifiutato, compare una nuova immagine da trascrivere.
   Errori e risposte non riconosciute non vengono trasformati in link validi.
7. Quando trova link diretti Filestore o Terabytez, JSpider li aggiunge soltanto
   a quella versione e chiude la propria scheda di appoggio. La conferma e il
   conteggio dei link restano dentro il riquadro della versione sbloccata.
8. Prosegui con la normale conferma delle versioni e Quick Workflow.

Lo sblocco non invia link a JD o TaskFlow. Deselezionare una versione interrompe
la sua sessione; una risposta tardiva non viene applicata alla selezione nuova.
Non vengono chiuse schede del contenitore aperte dall'operatore.

## Confini della prova

- Nessun OCR o tentativo di indovinare il codice.
- Nessun bridge locale o servizio Node richiesto durante l'uso.
- Supporto al CAPTCHA testuale CoolCaptcha osservato su Keeplinks.
- Origini e limiti dichiarati in `src/collectors/keeplinks/config.json`.
- Il modulo separato `src/collectors/keeplinks/` legge il contenitore; il
  background possiede le schede; la sidebar mostra il pannello manuale.
- Le pagine restituite dai POST vengono analizzate senza eseguirne gli script.
- Password di accesso al contenitore e altri tipi di CAPTCHA restano fuori da
  questa prova. Filecrypt usa il [proprio flusso separato](filecrypt.it.md).
- Cambiare pagina o ricaricare JSpider può richiedere un nuovo sblocco.
- Se il sito richiede altre verifiche, la prova segnala l'errore e non invia
  nulla al workflow.
