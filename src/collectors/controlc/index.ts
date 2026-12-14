import { normalizeControlcUrl, readControlcLinks } from './protocol';

const original = normalizeControlcUrl(location.href);
if (original) {
  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message.target !== 'controlc' || message.action !== 'read') return undefined;
    void Promise.resolve().then(() => {
      if (normalizeControlcUrl(location.href) !== original) throw new Error('La pagina ControlC è cambiata.');
      return {state: 'ready' as const, links: readControlcLinks(document)};
    }).then(
      data => respond({ok: true, data}),
      reason => respond({ok: false, error: {message: reason instanceof Error ? reason.message : 'Lettura ControlC non riuscita.'}}),
    );
    return true;
  });
}
