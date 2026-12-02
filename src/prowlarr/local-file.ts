import config from './config.json';
type Fetcher = (request: Request) => Promise<Response>;
/** Keep only Prowlarr's download proxy, authenticated by header rather than URL. */
export function prowlarrDownloadPath(value: unknown, base: string): string | undefined {
  if (typeof value !== 'string' || !value) return;
  try {
    const server = new URL(base), url = new URL(value, base + '/');
    const prefix = server.pathname.replace(/\/+$/, '') + '/';
    if (url.origin !== server.origin || url.username || url.password || !url.pathname.startsWith(prefix)
      || !/^[1-9]\d*\/download$/.test(url.pathname.slice(prefix.length))) return;
    for (const name of [...url.searchParams.keys()]) if (name.toLowerCase() === 'apikey') url.searchParams.delete(name);
    return url.pathname + url.search;
  } catch { return; }
}
export async function downloadProwlarrFile(base: string, key: string, path: string, fetcher: Fetcher, timeoutMs: number): Promise<Blob> {
  const safe = prowlarrDownloadPath(path, base);
  if (!safe) throw new Error('File torrent non disponibile per questo risultato.');
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(new Request(new URL(safe, base), {
      method: 'GET', headers: { 'X-Api-Key': key.trim() }, signal: controller.signal, redirect: 'error',
    }));
    if (response.status === 401 || response.status === 403) throw new Error('API key Prowlarr non valida o non autorizzata.');
    if (!response.ok) throw new Error('Download Prowlarr non riuscito (HTTP ' + response.status + ').');
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length < 2 || bytes[0] !== 100 || bytes[bytes.length - 1] !== 101) throw new Error('Prowlarr non ha restituito un file torrent valido.');
    return new Blob([bytes], { type: 'application/x-bittorrent' });
  } catch (cause) {
    if (cause instanceof Error && /^(?:API key Prowlarr|Download Prowlarr|Prowlarr non ha restituito)/.test(cause.message)) throw cause;
    throw new Error(controller.signal.aborted ? 'Download Prowlarr scaduto. Puoi riprovare.' : 'File torrent non recuperabile. Verifica Prowlarr o ripeti la ricerca.');
  } finally { clearTimeout(timer); }
}
export function saveProwlarrFile(blob: Blob, title: string, doc: Document): void {
  const url = URL.createObjectURL(blob), anchor = doc.createElement('a');
  anchor.href = url;
  anchor.download = title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/\.torrent$/i, '').slice(0, 180).replace(/[. ]+$/, '') + '.torrent';
  anchor.hidden = true; doc.body.append(anchor);
  try { anchor.click(); } finally { anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), config.objectUrlLifetimeMs); }
}
