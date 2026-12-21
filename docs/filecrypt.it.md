[English](filecrypt.md) | Italiano

# Filecrypt: verifica manuale e recupero locale dei link

La prova usa la sessione del browser e non richiede il bridge locale in produzione.

1. Nella sidebar o nella Ricerca globale, premi **Sblocca Filecrypt** nel riquadro della versione.
2. JSpider apre una propria scheda Filecrypt. Completa lì la verifica
   Cloudflare/CutCaptcha richiesta dal sito.
3. JSpider legge la pagina sbloccata e decifra localmente gli URL che contiene.
   Non preme Scarica, Click'n'Load o DLC, non intercetta l'estensione ufficiale
   e non invia richieste a JDownloader.
4. Quando recupera i link Filestore/Terabytez, chiude soltanto la propria scheda
   di appoggio. Se era attiva, torna alla sidebar o alla Ricerca globale che ha avviato lo sblocco.
5. Conferma e conteggio rimangono dentro la versione sbloccata. Lo sblocco non
   avvia alcuna operazione JD o TaskFlow. Prosegui con Quick Workflow quando
   tutte le versioni selezionate hanno i link degli host desiderati.

La selezione automatica dei candidati non apre contenitori. Deselezionare una
versione interrompe l'attesa e chiude la sua scheda di verifica; le schede aperte
dall'operatore non vengono riutilizzate né chiuse.

## Struttura e limiti

- Widget e verifica restano sulla pagina originale Filecrypt; nessuna copia
  del checkbox nella sidebar e nessun OCR.
- La sidebar controlla soltanto lo stato della propria scheda di appoggio:
  non ripete richieste al server per tentare di superare il CAPTCHA.
- Il parser riconosce i dati statici già pubblicati nella pagina sbloccata,
  senza eseguirne gli handler JavaScript. La decifratura usa WebCrypto.
- Nessun SDK, login, sessione JD, chiamata diretta a JD o servizio DLC.
  Il normale Click'n'Load rimane all'estensione ufficiale.
- Origini, limiti e tempi sono in `src/collectors/filecrypt/config.json`.
- `src/collectors/filecrypt/` gestisce lettura e dati; il background possiede
  le schede; la sidebar presenta attesa ed esito per versione.
- Risposte non riconosciute, schede chiuse o timeout sono errori espliciti.
  Non vengono trasformati in link pronti.
- Filecrypt non è ammesso per **Segui stagione**: i cookie della verifica possono scadere prima dei run successivi.
- Il flusso completo è stato verificato in Brave su Lezioni di piano: dopo la
  verifica manuale JSpider ha mostrato 8 URL Filestore (7 RAR e 1 REV) dentro
  la versione sbloccata, senza invii a JD o TaskFlow.
