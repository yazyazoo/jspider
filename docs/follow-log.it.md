# Follow remoto

[English](follow-log.md)

JSpider esegue il primo Quick Workflow con i link selezionati. Dopo lo Start confermato invia il documento all’API privata `POST /api/follow/follows`. Su timeout o errore transitorio ripete una volta la registrazione con lo stesso ID radice e lo stesso corpo.

Il documento contiene serie e stagione TMDB, qualità e host selezionati, una sorgente e landing riusabile per qualità, i link RAR consumati dal primo run, l'ID del workflow radice e il suo orario di avvio. Sono ammesse una release 1080p oppure una release 2160p più una 1080p. La Ricerca globale mantiene ogni qualità associata al proprio articolo e alla propria versione sorgente.

Follow gestisce i run successivi e conserva lo stato autorevole nel proprio database. JSpider include `submittedEpisodes` quando i nomi degli archivi inviati consentono di identificare tutti gli episodi.

Il JSON di Quick Workflow è uno storico diagnostico. Con `409 registration_conflict`, verifica il workflow radice nella WebUI di Follow e confronta i dati della registrazione.
