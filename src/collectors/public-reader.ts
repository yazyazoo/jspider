export type PublicCollectorResult = {
  state: 'ready';
  links: string[];
  entryUrl: string;
  lastUnlockedUrl: string;
};

export function registerPublicReader(
  target: string,
  label: string,
  normalizeUrl: (value: string) => string | null,
  readLinks: (document: Document) => string[],
): void {
  const original = normalizeUrl(location.href);
  if (!original) return;
  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message.target !== target || message.action !== 'read') return;
    try {
      if (normalizeUrl(location.href) !== original) throw new Error(`La pagina ${label} è cambiata.`);
      respond({ ok: true, data: { state: 'ready', links: readLinks(document) } });
    } catch (reason) {
      respond({ ok: false, error: { message: reason instanceof Error ? reason.message : `Lettura ${label} non riuscita.` } });
    }
  });
}
