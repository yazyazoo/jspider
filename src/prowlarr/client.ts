import { downloadProwlarrFile, prowlarrDownloadPath } from './local-file';
import { grabProwlarrRelease } from './grab';
import type { ProwlarrGrabReference, ProwlarrQuery, ProwlarrRelease } from './contracts';
import { buildProwlarrQuery } from './query';
import config from './config.json';
type Fetcher = (request: Request) => Promise<Response>;
export function normalizeProwlarrBaseUrl(value: string): string {
    let url: URL;
    try {
        url = new URL(value.trim());
    }
    catch {
        throw new Error('URL base Prowlarr non valido.');
    }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
        throw new Error('URL base Prowlarr non valido.');
    return url.href.replace(/\/+$/, '');
}
function infoUrl(value: unknown, key: string): string {
    if (typeof value !== 'string' || value.includes(key) || value.includes(encodeURIComponent(key)))
        return '';
    try {
        const url = new URL(value);
        return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    }
    catch {
        return '';
    }
}
function releases(value: unknown, key: string, base: string): ProwlarrRelease[] {
    if (!Array.isArray(value))
        throw new Error('Prowlarr: risposta non valida.');
    return value.map(item => {
        if (!item || typeof item !== 'object' || typeof item.title !== 'string' || !item.title.trim())
            throw new Error('Prowlarr: risposta non valida.');
        const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
        const grab = typeof item.guid === 'string' && item.guid.trim() && Number.isSafeInteger(item.indexerId) && item.indexerId > 0
            ? { guid: item.guid, indexerId: item.indexerId } : undefined;
        const downloadPath = item.protocol === 'usenet' ? undefined : prowlarrDownloadPath(item.downloadUrl, base);
        return { ...(downloadPath ? { downloadPath } : {}), ...(grab ? { grab } : {}), title: item.title, indexer: typeof item.indexer === 'string' ? item.indexer : 'Indexer sconosciuto', size: number(item.size), seeders: number(item.seeders),
            publishDate: typeof item.publishDate === 'string' && Number.isFinite(Date.parse(item.publishDate)) ? item.publishDate : '', infoUrl: infoUrl(item.infoUrl, key) };
    });
}
export class ProwlarrClient {
    private readonly base: string;
    constructor(base: string, private readonly key: string, private readonly fetcher: Fetcher = request => fetch(request), private readonly timeoutMs: number = config.timeoutMs) {
        this.base = normalizeProwlarrBaseUrl(base);
        if (!key.trim() || /^(?:INSERISCI_|YOUR_|REPLACE_)/i.test(key))
            throw new Error('API key Prowlarr non configurata.');
    }
    downloadFile(path: string): Promise<Blob> {
        return downloadProwlarrFile(this.base, this.key, path, this.fetcher, this.timeoutMs);
    }
    grab(reference: ProwlarrGrabReference): Promise<void> {
        return grabProwlarrRelease(this.base, this.key, reference, this.fetcher, this.timeoutMs);
    }
    async search(input: ProwlarrQuery, signal?: AbortSignal): Promise<ProwlarrRelease[]> {
        const query = buildProwlarrQuery(input), url = new URL(this.base + config.searchPath);
        url.searchParams.set('query', query.query);
        url.searchParams.set('type', query.type);
        url.searchParams.set('categories', String(query.category));
        const timeout = new AbortController(), timer = setTimeout(() => timeout.abort(), this.timeoutMs);
        const combined = signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal;
        try {
            const response = await this.fetcher(new Request(url, { method: 'GET', headers: { 'X-Api-Key': this.key.trim(), Accept: 'application/json' }, signal: combined, redirect: 'error' }));
            if (response.status === 401 || response.status === 403)
                throw new Error('API key Prowlarr non valida o non autorizzata.');
            if (!response.ok)
                throw new Error('Ricerca Prowlarr non riuscita (HTTP ' + response.status + ').');
            let value: unknown;
            try {
                value = await response.json();
            }
            catch {
                throw new Error('Prowlarr: risposta JSON non valida.');
            }
            const found = releases(value, this.key.trim(), this.base);
            return input.italianOnly && input.mode && input.mode !== 'text'
                ? found.filter(item => /(?:^|[\s._-])ITA(?:$|[\s._-])/i.test(item.title))
                : found;
        }
        catch (reason) {
            if (signal?.aborted)
                throw new DOMException('Ricerca Prowlarr interrotta.', 'AbortError');
            if (timeout.signal.aborted)
                throw new Error('Prowlarr non ha risposto entro il tempo previsto.');
            if (reason instanceof Error && /^(?:API key Prowlarr|Ricerca Prowlarr non riuscita|Prowlarr: risposta)/.test(reason.message))
                throw reason;
            throw new Error('Server Prowlarr non raggiungibile.');
        }
        finally {
            clearTimeout(timer);
        }
    }
}
