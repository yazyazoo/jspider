import {
  SEERR_REQUEST_FILTERS,
  type SeerrRequestFilter,
  type SeerrRequestItem,
  type SeerrRequestPage,
} from './contracts';

type Fetcher = (request: Request) => Promise<Response>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function positiveInteger(value: unknown): number | null {
  return Number.isSafeInteger(value) && Number(value) > 0 ? Number(value) : null;
}

export function normalizeSeerrBaseUrl(value: string): string {
  let url: URL;
  try { url = new URL(value.trim()); }
  catch { throw new Error('URL base Jellyseerr non valido.'); }
  const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !localHttp) || url.username || url.password
    || url.search || url.hash || !['', '/'].includes(url.pathname)) {
    throw new Error('URL base Jellyseerr non valido.');
  }
  return url.origin;
}

function mediaStatus(request: Record<string, unknown>, media: Record<string, unknown>): number {
  const value = request.is4k === true ? media.status4k : media.status;
  return Number.isSafeInteger(value) ? Number(value) : 0;
}

function statusLabel(request: Record<string, unknown>, media: Record<string, unknown>): string {
  const requestStatus = Number(request.status);
  const currentMediaStatus = mediaStatus(request, media);
  if (requestStatus === 1) return 'Da approvare';
  if (requestStatus === 3) return 'Rifiutata';
  if (requestStatus === 5) return 'Fallita';
  if (currentMediaStatus === 6) return 'Eliminata';
  if (currentMediaStatus === 5) return 'Disponibile';
  if (requestStatus === 4) return 'Completata';
  if (requestStatus === 2 && [2, 3, 4].includes(currentMediaStatus)) return 'In elaborazione';
  if (requestStatus === 2) return 'Approvata';
  return 'Non disponibile';
}

function posterUrl(value: unknown): string {
  return typeof value === 'string' && /^\/[A-Za-z0-9._-]+$/.test(value)
    ? `https://image.tmdb.org/t/p/w342${value}` : '';
}

export class SeerrClient {
  readonly #baseUrl: string;
  readonly #apiKey: string;

  constructor(
    baseUrl: string,
    apiKey: string,
    private readonly fetcher: Fetcher = request => fetch(request),
    private readonly timeoutMs = 20_000,
  ) {
    this.#baseUrl = normalizeSeerrBaseUrl(baseUrl);
    this.#apiKey = apiKey.trim();
    if (!this.#apiKey || /^(?:INSERISCI_|YOUR_|REPLACE_)/i.test(this.#apiKey)) {
      throw new Error('API key Jellyseerr non configurata.');
    }
  }

  async #response(path: string, init: RequestInit = {}): Promise<Response> {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), this.timeoutMs);
    try {
      const response = await this.fetcher(new Request(this.#baseUrl + path, {
        ...init,
        headers: { Accept: 'application/json', 'X-Api-Key': this.#apiKey, ...init.headers },
        redirect: 'error',
        signal: timeout.signal,
      }));
      if (response.status === 401 || response.status === 403) {
        throw new Error('API key Jellyseerr non valida o non autorizzata.');
      }
      if (!response.ok) throw new Error(`Jellyseerr: richiesta non riuscita (HTTP ${response.status}).`);
      return response;
    } catch (reason) {
      if (timeout.signal.aborted) throw new Error('Jellyseerr non ha risposto entro il tempo previsto.');
      if (reason instanceof Error && /^(?:API key Jellyseerr|Jellyseerr: richiesta)/.test(reason.message)) throw reason;
      throw new Error('Server Jellyseerr non raggiungibile.');
    } finally {
      clearTimeout(timer);
    }
  }

  async #json(path: string): Promise<unknown> {
    const response = await this.#response(path);
    try { return await response.json(); }
    catch { throw new Error('Jellyseerr: risposta JSON non valida.'); }
  }

  async #item(value: unknown): Promise<SeerrRequestItem> {
    if (!isRecord(value) || !isRecord(value.media)) throw new Error('Jellyseerr: risposta richieste non valida.');
    const requestId = positiveInteger(value.id);
    const tmdbId = positiveInteger(value.media.tmdbId);
    const mediaKind = value.type === 'movie' || value.type === 'tv' ? value.type : null;
    if (requestId === null || tmdbId === null || mediaKind === null || !Number.isSafeInteger(value.status)) {
      throw new Error('Jellyseerr: risposta richieste non valida.');
    }
    const details = await this.#json(`/api/v1/${mediaKind}/${tmdbId}`);
    if (!isRecord(details) || details.id !== tmdbId) throw new Error('Jellyseerr: dettagli media non validi.');
    const title = mediaKind === 'movie' ? details.title : details.name;
    const date = mediaKind === 'movie' ? details.releaseDate : details.firstAirDate;
    if (typeof title !== 'string' || !title.trim() || (date !== undefined && typeof date !== 'string')) {
      throw new Error('Jellyseerr: dettagli media non validi.');
    }
    return {
      requestId,
      tmdbId,
      mediaKind,
      title: title.trim(),
      year: typeof date === 'string' && /^\d{4}/.test(date) ? date.slice(0, 4) : '',
      posterUrl: posterUrl(details.posterPath),
      status: statusLabel(value, value.media),
      canApprove: value.status === 1,
      itemUrl: `${this.#baseUrl}/${mediaKind}/${tmdbId}`,
    };
  }

  async list(filter: SeerrRequestFilter, skip: number, take = 20): Promise<SeerrRequestPage> {
    if (!SEERR_REQUEST_FILTERS.includes(filter) || !Number.isSafeInteger(skip) || skip < 0
      || !Number.isSafeInteger(take) || take <= 0 || take > 100) {
      throw new Error('Parametri richieste Jellyseerr non validi.');
    }
    const url = new URL(this.#baseUrl + '/api/v1/request');
    for (const [key, value] of Object.entries({
      take, skip, filter, mediaType: 'all', sort: 'added', sortDirection: 'desc',
    })) url.searchParams.set(key, String(value));
    const page = await this.#json(url.pathname + url.search);
    if (!isRecord(page) || !isRecord(page.pageInfo) || !Array.isArray(page.results)
      || !Number.isSafeInteger(page.pageInfo.results) || Number(page.pageInfo.results) < 0) {
      throw new Error('Jellyseerr: risposta richieste non valida.');
    }
    return {
      items: await Promise.all(page.results.map(value => this.#item(value))),
      total: Number(page.pageInfo.results),
      offset: skip,
      limit: take,
    };
  }

  async approve(requestId: number): Promise<void> {
    if (!Number.isSafeInteger(requestId) || requestId <= 0) throw new Error('ID richiesta Jellyseerr non valido.');
    await this.#response(`/api/v1/request/${requestId}/approve`, { method: 'POST' });
  }
}
