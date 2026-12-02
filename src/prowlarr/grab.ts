import type { ProwlarrGrabReference } from './contracts';
import config from './config.json';
type Fetcher = (request: Request) => Promise<Response>;
const uncertain = 'Esito non verificabile: controlla il client Prowlarr prima di riprovare.';
export async function grabProwlarrRelease(base: string, key: string, reference: ProwlarrGrabReference, fetcher: Fetcher, timeoutMs: number): Promise<void> {
  if (!reference.guid?.trim() || !Number.isSafeInteger(reference.indexerId) || reference.indexerId <= 0)
    throw new Error('Prowlarr: identificativo del risultato mancante. Ripeti la ricerca.');
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response: Response;
    try {
      response = await fetcher(new Request(base + config.searchPath, {
        method: 'POST', headers: { 'X-Api-Key': key.trim(), 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ guid: reference.guid, indexerId: reference.indexerId }), signal: controller.signal, redirect: 'error',
      }));
    } catch { throw new Error(uncertain); }
    if (response.status === 401 || response.status === 403) throw new Error('API key Prowlarr non valida o non autorizzata.');
    if (response.status === 404) throw new Error('Risultato Prowlarr scaduto. Ripeti la ricerca.');
    if (response.status === 409) throw new Error('Invio rifiutato da Prowlarr: verifica il client e la disponibilità del risultato.');
    if (!response.ok) throw new Error('Invio Prowlarr non riuscito (HTTP ' + response.status + '). Verifica il client configurato.');
  } finally { clearTimeout(timer); }
}
