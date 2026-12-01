import { normalizeProwlarrBaseUrl } from './client';
function origin(baseUrl: string): string {
  const url = new URL(normalizeProwlarrBaseUrl(baseUrl));
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Per questo server Prowlarr usa HTTPS. HTTP è disponibile solo su localhost o 127.0.0.1.');
  return url.protocol + '//' + url.hostname + '/*';
}
export function hasProwlarrAccess(baseUrl: string, permissions = chrome.permissions): Promise<boolean> {
  return permissions.contains({ origins: [origin(baseUrl)] });
}
export function requestProwlarrAccess(baseUrl: string, permissions = chrome.permissions): Promise<boolean> {
  return permissions.request({ origins: [origin(baseUrl)] });
}
