# ControlC collector

JSpider deve riconoscere i link pubblici `https://controlc.com/<id>` come contenitori distinti da Keeplinks. Quando l'utente seleziona una versione e preme `Leggi ControlC`, l'estensione apre una scheda di appoggio non attiva, legge esclusivamente i link Filestore e Terabytez presenti in `.paste-content`, li aggiunge alla versione e chiude la scheda.

Il collector accetta solo URL HTTPS ControlC senza credenziali, porta, query o frammento. Non legge metadati, descrizioni o link di navigazione della pagina. Se il contenuto non contiene archivi supportati, restituisce un errore esplicito.

L'integrazione riusa il registro, il controller della sidebar e il modello di sessione già adottato dagli altri collector. Keeplinks e Filecrypt restano invariati. Questa modifica riguarda JSpider e i workflow immediati; il tipo di provenienza remota TCS `controlc` non viene introdotto in questa fase.
