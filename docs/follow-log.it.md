# Follow remoto TCS: log e outbox

[English](follow-log.md)

Il Follow corrente è esclusivamente remoto. JSpider esegue il primo Quick Workflow con tutti i link scelti dall'operatore; dopo uno Start TaskFlow confermato registra la stagione nel modulo Follow di TCS. I run successivi vengono creati da TCS senza riaprire JSpider.

## Due file affiancati

La cartella log contiene due file con lo stesso stem:

```text
2026-12-06_serie_s01_<uuid>.json
2026-12-06_serie_s01_<uuid>.tcs.json
```

Il primo è il log Quick Workflow ordinario. Il secondo è l'outbox durevole TCS e contiene lo stesso `registrationId`, il workflow creato, le sorgenti/landing riusabili, le qualità selezionate e gli URL realmente sottoposti. Non contiene token API, cookie, sessioni browser, password dei siti o risposte CAPTCHA.

Il file `.tcs.json` viene scritto dopo Create e prima di Start. Subito prima della richiesta Start viene salvato `startAttempt: requested`; una scrittura fallita blocca Start. La registrazione TCS parte soltanto dopo Start confermato.

Prima di scrivere l'outbox JSpider salva anche un checkpoint versionato in
`chrome.storage.local`. Contiene soltanto l'identità di registrazione, il nome del
log già persistito, il workflow creato e il draft Follow validato; non contiene
token, header, cookie o sessioni. Se la preparazione dell'outbox fallisce dopo
Create, Start resta bloccato e la sidebar mostra **Riprova preparazione Follow**.
Il retry esegue sempre GET del workflow e può soltanto scrivere/recuperare
l'outbox, eseguire Start se ancora necessario e registrare TCS: Submission e
Create non vengono mai ripetuti.

## Stati e recupero

| Stato | Azione |
| --- | --- |
| `awaiting_start` | verifica il workflow e, se necessario, ripete soltanto Start |
| `start_uncertain` | GET del workflow prima di qualunque retry |
| `start_failed` | pulsante **Riprova Start** |
| `pending` | pulsante **Riprova registrazione TCS** |
| `manual_action_required` | correggere la configurazione e ripetere soltanto la registrazione |
| `conflict` | intervento manuale; nessun retry automatico |
| `registered` | catena Follow registrata |

I retry non ripetono mai Submission o Create. Ogni outbox incompleta è mostrata separatamente e l'azione usa esplicitamente il suo filename. La WebUI TaskFlow non fa parte del recupero Follow.
Anche più checkpoint incompleti vengono elencati separatamente per file e
`registrationId`; un checkpoint malformato richiede intervento manuale e non
espone il contenuto salvato. Quando l'outbox diventa autorevole o la registrazione
si completa, il checkpoint viene rimosso.

## Delta remoto

JSpider non legge più i vecchi log Follow e non sottrae link localmente. TCS conserva nel database gli URL RAR/REV di tutti i run della catena; a ogni controllo legge direttamente la landing sbloccata scelta nel primo run e sottrae l'unione degli URL già consumati. Questo copre anche releaser che riutilizzano lo stesso `package.name`.

Le qualità ammesse sono una sola release 1080p oppure una release 2160p più una 1080p. Articolo, `sourceVariantKey` e landing restano distinti per qualità, anche nella Ricerca globale.

Il log Quick Workflow può ancora contenere la sezione diagnostica `followRun` legacy, ma non è una fonte di stato per il Follow remoto.
