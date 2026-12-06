import { normalizeTcsFollowBaseUrl, tcsFollowOriginPattern } from '../domain/tcs-follow-url';
import type { TcsFollowRegistration } from '../domain/tcs-follow-registration';

const BYTE_LIMIT = 256 * 1024;

export class TcsFollowError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
    readonly detail?: string,
  ) {
    super(status === undefined
      ? `TCS Follow: ${code}${detail ? ` — ${detail}` : ''}`
      : `TCS Follow HTTP ${status}: ${code}${detail ? ` — ${detail}` : ''}`);
  }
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

function responseError(status: number, body: unknown): TcsFollowError {
  const code = isRecord(body) && typeof body.error === 'string'
    ? body.error
    : status >= 500 ? 'unavailable' : 'unexpected_status';
  const detail = isRecord(body) && typeof body.detail === 'string' ? body.detail : undefined;
  return new TcsFollowError(code, status, detail);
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

  async register(document: TcsFollowRegistration) {
    if (!isRecord(document) || document.schemaVersion !== 1
      || typeof document.rootWorkflowId !== 'string' || !document.rootWorkflowId.trim()) {
      throw new TcsFollowError('invalid_request');
    }
    let payload: string;
    try { payload = JSON.stringify(document); }
    catch { throw new TcsFollowError('invalid_request'); }
    if (new TextEncoder().encode(payload).byteLength > BYTE_LIMIT) {
      throw new TcsFollowError('payload_too_large');
    }
    let granted: boolean;
    try { granted = await chrome.permissions.contains({origins: [tcsFollowOriginPattern(this.#baseUrl)]}); }
    catch { throw new TcsFollowError('permission_denied'); }
    if (!granted) throw new TcsFollowError('permission_denied');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await this.#fetch(new Request(this.#baseUrl + '/api/follow/follows', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + this.#token,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: payload,
        signal: controller.signal,
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
      }));
      const text = await boundedBody(response);
      let body: unknown;
      try { body = JSON.parse(text); } catch { /* The status still remains actionable. */ }
      if (response.status !== 200 && response.status !== 201) throw responseError(response.status, body);
      if (!isRecord(body) || body.rootWorkflowId !== document.rootWorkflowId
        || body.created !== (response.status === 201) || typeof body.followEnabled !== 'boolean'
        || typeof body.status !== 'string' || !('lastError' in body)) {
        throw new TcsFollowError('invalid_response', response.status);
      }
      return {
        rootWorkflowId: body.rootWorkflowId as string,
        created: body.created as boolean,
        followEnabled: body.followEnabled,
        status: body.status,
        lastError: body.lastError as {phase: string; detail: string} | null,
      };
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
