# Follow remoto TCS

[English](follow-log.md)

Follow è esclusivamente remoto. JSpider esegue il primo Quick Workflow con tutti i link scelti dall'operatore. Dopo la conferma dello Start da parte di TaskFlow, JSpider invia un solo documento JSON a `POST /api/follow/follows`. Non conserva stato Follow remoto e non ripete automaticamente la richiesta.

Il documento contiene serie e stagione TMDB, qualità e host selezionati, una sorgente e landing riusabile per qualità, i link RAR consumati dal primo run, l'ID del workflow radice e il suo orario di avvio. Sono ammesse una release 1080p oppure una release 2160p più una 1080p. La Ricerca globale mantiene ogni qualità associata al proprio articolo e alla propria versione sorgente.

TCS gestisce tutti i run successivi. Legge la landing salvata, sottrae l'unione dei link RAR già registrati in `follow_runs`, invia a JDownloader soltanto i link rimasti, poi chiama Create e Start di TaskFlow e registra il risultato. Disponibilità italiana, finale di stagione e completamento Emby riusano la logica TCS esistente.

Non esistono recupero da crash, checkpoint, coda durevole o retry automatici. Se Submission, Create, Start o registrazione falliscono, JSpider mostra l'errore corrente. TCS salva fase e dettaglio dell'errore e invia una sola notifica Telegram; sarà l'operatore a decidere l'intervento.

Il normale JSON di Quick Workflow resta soltanto uno storico diagnostico. Lo stato autorevole del Follow remoto è nel database TCS.
