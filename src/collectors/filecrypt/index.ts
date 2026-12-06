import { readEncryptedPageLinks, decryptPageLinks } from './links';
import { normalizeFilecryptUrl, type FilecryptAgentResult } from './protocol';

const original = normalizeFilecryptUrl(location.href);
if (original) {
  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message.target !== 'filecrypt' || message.action !== 'read') return undefined;
    void (async (): Promise<FilecryptAgentResult> => {
      if (normalizeFilecryptUrl(location.href) !== original) throw new Error('La pagina Filecrypt è cambiata.');
      const payload = readEncryptedPageLinks(document);
      if (payload) return { state: 'ready', links: await decryptPageLinks(payload) };
      if (document.querySelector('a[href*="/Link/"]') && !document.querySelector('#cform,.cutcaptcha')) {
        throw new Error('Filecrypt sbloccato, ma i dati dei link non sono riconosciuti.');
      }
      return { state: 'waiting', message: 'Completa la verifica nella scheda Filecrypt. JSpider recupererà i link automaticamente.' };
    })().then(
      data => respond({ ok: true, data }),
      reason => respond({ ok: false, error: { message: reason instanceof Error ? reason.message : 'Lettura Filecrypt non riuscita.' } }),
    );
    return true;
  });
}
