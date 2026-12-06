import { normalizeTcsFollowBaseUrl, tcsFollowOriginPattern } from '../domain/tcs-follow-url';
import { siteDefinitions } from '../sites/catalog';

const BYTE_LIMIT = 256 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DELIVERY_TYPES = ['direct', 'keeplinks', 'filecrypt'] as const;
export type FollowDeliveryType = typeof DELIVERY_TYPES[number];
export interface FollowCapabilities {
  sites: {siteId: string; deliveryTypes: FollowDeliveryType[]}[];
}

export class TcsFollowError extends Error {
  constructor(readonly code: string, readonly status?: number) { super(code); }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function boundedBody(response: Response): Promise<string> {
  if (Number(response.headers.get('content-length')) > BYTE_LIMIT) {
    throw new TcsFollowError('response_too_large', response.status);
  }
  const reader = response.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > BYTE_LIMIT) throw new TcsFollowError('response_too_large', response.status);
      text += decoder.decode(value, {stream: true});
    }
  } finally { reader.releaseLock(); }
}

function classify(status: number, body: unknown): string {
  switch (status) {
    case 400: return 'invalid_request';
    case 401: case 403: return 'unauthorized';
    case 409: return 'registration_conflict';
    case 413: return 'payload_too_large';
    case 429: return 'rate_limited';
    case 503: return isRecord(body) && body.error === 'follow_api_not_configured'
      ? 'follow_api_not_configured' : 'unavailable';
    default: return status >= 500 ? 'unavailable' : 'unexpected_status';
  }
}

export class TcsFollowClient {
  readonly #baseUrl: string;
  readonly #token: string;
  readonly #fetch: (request: Request) => Promise<Response>;

  constructor(baseUrl: string, token: string, fetcher = (request: Request) => fetch(request)) {
    this.#baseUrl = normalizeTcsFollowBaseUrl(baseUrl);
    this.#token = token.trim();
    if (!this.#token) throw new TcsFollowError('missing_token');
    this.#fetch = fetcher;
  }

  async capabilities(): Promise<FollowCapabilities> {
    const {body} = await this.#request('/capabilities');
    if (!isRecord(body) || !Array.isArray(body.sites)) throw new TcsFollowError('invalid_response');
    const sites: FollowCapabilities['sites'] = [];
    for (const entry of body.sites) {
      if (!isRecord(entry) || typeof entry.siteId !== 'string' || !Array.isArray(entry.deliveryTypes)) {
        throw new TcsFollowError('invalid_response');
      }
      if (!siteDefinitions.some(site => site.siteId === entry.siteId)) continue;
      const deliveryTypes = DELIVERY_TYPES.filter(type => (entry.deliveryTypes as unknown[]).includes(type));
      sites.push({siteId: entry.siteId, deliveryTypes});
    }
    return {sites};
  }

  async supports(siteId: string, type: FollowDeliveryType): Promise<boolean> {
    const {sites} = await this.capabilities();
    return sites.some(site => site.siteId === siteId && site.deliveryTypes.includes(type));
  }

  async register<T extends {workflowId: string; registrationId: string}>(request: T, registrationId: string) {
    if (!UUID.test(registrationId) || request.registrationId !== registrationId) {
      throw new TcsFollowError('invalid_request');
    }
    let payload: string;
    try { payload = JSON.stringify(request); } catch { throw new TcsFollowError('invalid_request'); }
    if (new TextEncoder().encode(payload).byteLength > BYTE_LIMIT) throw new TcsFollowError('payload_too_large');
    const {status, body} = await this.#request('/follows', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'Idempotency-Key': registrationId}, body: payload,
    });
    if (!isRecord(body) || body.rootWorkflowId !== request.workflowId ||
        body.created !== (status === 201) || typeof body.followEnabled !== 'boolean'
        || (status === 201 && body.followEnabled !== true)) {
      throw new TcsFollowError('invalid_response', status);
    }
    return {rootWorkflowId: request.workflowId, created: status === 201, followEnabled: body.followEnabled};
  }

  async #request(path: string, init: RequestInit = {}): Promise<{status: number; body: unknown}> {
    let granted: boolean;
    try { granted = await chrome.permissions.contains({origins: [tcsFollowOriginPattern(this.#baseUrl)]}); }
    catch { throw new TcsFollowError('permission_denied'); }
    if (!granted) throw new TcsFollowError('permission_denied');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const headers = new Headers(init.headers);
      headers.set('Authorization', 'Bearer ' + this.#token);
      headers.set('Accept', 'application/json');
      const response = await this.#fetch(new Request(this.#baseUrl + '/follow-api/v1' + path, {
        ...init, headers, signal: controller.signal, credentials: 'omit', redirect: 'error', cache: 'no-store',
      }));
      const text = await boundedBody(response);
      let body: unknown;
      try { body = JSON.parse(text); } catch { /* Classify HTTP errors even when the response is HTML. */ }
      const {status} = response;
      if (status !== 200 && !(init.method === 'POST' && status === 201)) {
        throw new TcsFollowError(classify(status, body), status);
      }
      return {status, body};
    } catch (reason) {
      if (controller.signal.aborted) throw new TcsFollowError('timeout');
      if (reason instanceof TcsFollowError) throw reason;
      throw new TcsFollowError('network_error');
    } finally {
      clearTimeout(timeout);
      controller.abort();
    }
  }
}
