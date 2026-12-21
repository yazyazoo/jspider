import { normalizeKeeplinksUrl, readKeeplinksLinks, type KeeplinksAgentResult } from './protocol';

const url = normalizeKeeplinksUrl(location.href);
if (url) {
  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message.target !== 'keeplinks' || message.action !== 'read') return undefined;
    void (async (): Promise<KeeplinksAgentResult> => {
      if (normalizeKeeplinksUrl(location.href) !== url) throw new Error('La scheda Keeplinks è cambiata.');
      const links = readKeeplinksLinks(document);
      return links.length
        ? { state: 'ready', links }
        : { state: 'waiting', message: 'Completa la verifica nella scheda Keeplinks. JSpider recupererà i link automaticamente.' };
    })().then(
      data => respond({ ok: true, data }),
      error => respond({ ok: false, error: { message: error instanceof Error ? error.message : 'Lettura Keeplinks non riuscita.' } }),
    );
    return true;
  });
}
