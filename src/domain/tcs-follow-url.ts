import { normalizeTaskFlowBaseUrl } from './taskflow-url';

export function normalizeTcsFollowBaseUrl(value: string): string {
  const origin = value.trim();
  try {
    if (/^https?:\/\/[^/\\@?#\s]+\/?$/i.test(origin) && !new URL(origin).hostname.includes('*')) {
      return normalizeTaskFlowBaseUrl(origin);
    }
  } catch { /* The parser error can contain the supplied URL. */ }
  throw new Error('L’URL TCS Follow deve essere un’origine HTTPS oppure HTTP su loopback, senza credenziali, percorso, query o frammento.');
}

export function tcsFollowOriginPattern(baseUrl: string): string {
  const {protocol, hostname} = new URL(normalizeTcsFollowBaseUrl(baseUrl));
  return `${protocol}//${hostname}/*`;
}
