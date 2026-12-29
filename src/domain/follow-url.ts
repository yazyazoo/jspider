import { normalizeTaskFlowBaseUrl } from './taskflow-url';

export const DEFAULT_FOLLOW_WEBUI_URL = 'https://follow.redprimrose.mov/';

export function normalizeFollowBaseUrl(value: string): string {
  const origin = value.trim();
  try {
    if (/^https?:\/\/[^/\\@?#\s]+\/?$/i.test(origin) && !new URL(origin).hostname.includes('*')) {
      return normalizeTaskFlowBaseUrl(origin);
    }
  } catch { /* The parser error can contain the supplied URL. */ }
  throw new Error('L’URL Follow deve essere un’origine HTTPS oppure HTTP su loopback, senza credenziali, percorso, query o frammento.');
}

export function followOriginPattern(baseUrl: string): string {
  const {protocol, hostname} = new URL(normalizeFollowBaseUrl(baseUrl));
  return `${protocol}//${hostname}/*`;
}
