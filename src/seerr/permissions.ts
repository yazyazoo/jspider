import { normalizeSeerrBaseUrl } from './client';

function origin(baseUrl: string): string {
  const url = new URL(normalizeSeerrBaseUrl(baseUrl));
  return `${url.protocol}//${url.hostname}/*`;
}

export function hasSeerrAccess(
  baseUrl: string,
  permissions = chrome.permissions,
): Promise<boolean> {
  return permissions.contains({ origins: [origin(baseUrl)] });
}

export function requestSeerrAccess(
  baseUrl: string,
  permissions = chrome.permissions,
): Promise<boolean> {
  return permissions.request({ origins: [origin(baseUrl)] });
}
