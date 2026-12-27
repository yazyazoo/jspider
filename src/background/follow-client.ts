import { normalizeFollowBaseUrl, followOriginPattern } from '../domain/follow-url';
import type { TcsFollowRegistration } from '../domain/tcs-follow-registration';

const BYTE_LIMIT = 256 * 1024;

export class FollowRegistrationError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
    readonly detail?: string,
  ) {
    super(status === undefined
      ? `Follow: ${code}${detail ? ` — ${detail}` : ''}`
      : `Follow HTTP ${status}: ${code}${detail ? ` — ${detail}` : ''}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function boundedBody(response: Response): Promise<string> {
  if (Number(response.headers.get('content-length')) > BYTE_LIMIT) {
    throw new FollowRegistrationError('response_too_large', response.status);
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
      if (bytes > BYTE_LIMIT) throw new FollowRegistrationError('response_too_large', response.status);
      text += decoder.decode(value, {stream: true});
    }
  } finally { reader.releaseLock(); }
}

function responseError(status: number, body: unknown, redact: (value: string) => string): FollowRegistrationError {
  if (status === 409) return new FollowRegistrationError('registration_conflict', status);
  const code = isRecord(body) && typeof body.error === 'string'
    ? redact(body.error)
    : status >= 500 ? 'unavailable' : 'unexpected_status';
  const detail = isRecord(body) && typeof body.detail === 'string' ? redact(body.detail) : undefined;
  return new FollowRegistrationError(code, status, detail);
}

export class FollowClient {
  readonly #baseUrl: string;
  readonly #token: string;
  readonly #fetch: (request: Request) => Promise<Response>;

  constructor(baseUrl: string, token: string, fetcher = (request: Request) => fetch(request)) {
    this.#baseUrl = normalizeFollowBaseUrl(baseUrl);
    this.#token = token.trim();
    if (!this.#token) throw new FollowRegistrationError('missing_token');
    this.#fetch = fetcher;
  }

  async register(document: TcsFollowRegistration) {
    if (!isRecord(document) || document.schemaVersion !== 1
      || typeof document.rootWorkflowId !== 'string' || !document.rootWorkflowId.trim()) {
      throw new FollowRegistrationError('invalid_request');
    }
    const rootWorkflowId = document.rootWorkflowId;
    let payload: string;
    try { payload = JSON.stringify(document); }
    catch { throw new FollowRegistrationError('invalid_request'); }
    if (new TextEncoder().encode(payload).byteLength > BYTE_LIMIT) {
      throw new FollowRegistrationError('payload_too_large');
    }
    let granted: boolean;
    try { granted = await chrome.permissions.contains({origins: [followOriginPattern(this.#baseUrl)]}); }
    catch { throw new FollowRegistrationError('permission_denied'); }
    if (!granted) throw new FollowRegistrationError('permission_denied');

    try { return await this.#post(rootWorkflowId, payload); }
    catch (reason) {
      if (!(reason instanceof FollowRegistrationError) || !(
        reason.code === 'timeout' || reason.code === 'network_error'
        || [408, 500, 502, 503, 504].includes(reason.status ?? 0)
      )) throw reason;
      return this.#post(rootWorkflowId, payload);
    }
  }

  async #post(rootWorkflowId: string, payload: string) {
    const redact = (value: string) => value.replaceAll(this.#token, '[redacted]');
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
      if (response.status !== 200 && response.status !== 201) throw responseError(response.status, body, redact);
      if (!isRecord(body) || body.rootWorkflowId !== rootWorkflowId
        || body.created !== (response.status === 201) || typeof body.followEnabled !== 'boolean'
        || typeof body.status !== 'string' || !('lastError' in body)) {
        throw new FollowRegistrationError('invalid_response', response.status);
      }
      return {
        rootWorkflowId: body.rootWorkflowId as string,
        created: body.created as boolean,
        followEnabled: body.followEnabled,
        status: redact(body.status),
        lastError: isRecord(body.lastError) && typeof body.lastError.phase === 'string' && typeof body.lastError.detail === 'string'
          ? {phase: redact(body.lastError.phase), detail: redact(body.lastError.detail)} : null,
      };
    } catch (reason) {
      if (controller.signal.aborted) throw new FollowRegistrationError('timeout');
      if (reason instanceof FollowRegistrationError) throw reason;
      throw new FollowRegistrationError('network_error');
    } finally {
      clearTimeout(timeout);
      controller.abort();
    }
  }
}
