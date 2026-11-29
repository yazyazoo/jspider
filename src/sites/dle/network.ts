import type { SiteDefinition } from '../contracts';
import type { DleProfile } from './profile';
import { createUrlPolicy } from './urls';
import { parseDleArticle } from './read';
import config from './config.json';

export function createDleClient(document: Document, value: string, definition: SiteDefinition, profile: DleProfile,
  reader: typeof parseDleArticle = parseDleArticle) {
  const policy = createUrlPolicy(definition, profile);
  const origin = policy.checked(value).origin;
  const parser = document.defaultView?.DOMParser ?? globalThis.DOMParser;
  async function request(value: string, init: RequestInit = {}): Promise<string> {
    const canonical = new URL(value);
    if (canonical.origin !== policy.canonicalOrigin) throw new Error('Destinazione del sito non autorizzata.');
    const target = new URL(canonical.pathname + canonical.search, origin).href;
    const fetcher = document.defaultView?.fetch?.bind(document.defaultView)
      ?? ((url: string, options: RequestInit) => globalThis.fetch(url, options));
    const response = await fetcher(target, {
      ...init, method: init.method ?? 'GET', credentials: 'same-origin', redirect: 'error',
      cache: 'no-store', signal: AbortSignal.timeout(config.timeoutMs),
    });
    if (!response.ok) throw new Error(definition.siteName + ' non disponibile (HTTP ' + response.status + ').');
    if (response.redirected || (response.url && new URL(response.url).origin !== origin)) throw new Error('Redirect del sito non autorizzato.');
    return response.text();
  }
  const readDocument = async (url: string) => new parser().parseFromString(await request(url), 'text/html');
  const read = async (url: string) => {
    const target = policy.normalize(url);
    return reader(await readDocument(target), target, definition, profile);
  };
  return { request, read, readDocument };
}
