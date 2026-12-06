import config from './config.json';
import { normalizeArchiveUrl } from '../../domain/archive-links';

export type KeeplinksAction = 'prepare' | 'refresh' | 'submit';
type KeeplinksCaptcha = { state: 'captcha'; image: string; message: string };
export type KeeplinksAgentResult = { state: 'ready'; links: string[] } | KeeplinksCaptcha;
export type KeeplinksResult =
  | { state: 'ready'; links: string[]; entryUrl: string; lastUnlockedUrl: string }
  | KeeplinksCaptcha;

export function normalizeKeeplinksUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (!config.origins.includes(url.origin) || url.username || url.password || url.port
      || url.search || url.hash || !new RegExp(config.containerPath, 'i').test(url.pathname)) return null;
    return config.origins[0] + url.pathname;
  } catch { return null; }
}

export function readKeeplinksLinks(document: Document): string[] {
  const values = [...document.querySelectorAll(config.linkSelectors.join(', '))]
    .flatMap(node => node instanceof HTMLTextAreaElement ? [node.value] : [node.getAttribute('href') ?? '']);
  return [...new Set(values.flatMap(value => value.match(/https:\/\/[^\s<>"']+/g) ?? [])
    .map(normalizeArchiveUrl).filter((value): value is string => value !== null))];
}

export function protectedForm(document: Document, containerUrl: string): HTMLFormElement {
  const form = document.querySelector<HTMLFormElement>('form#frmprotect');
  if (!form || new URL(form.getAttribute('action') || containerUrl, containerUrl).href !== containerUrl
    || form.method.toLowerCase() !== 'post') {
    throw new Error('Modulo Keeplinks non riconosciuto: nessun dato inviato.');
  }
  return form;
}

export function captchaUrl(document: Document, containerUrl: string): string {
  const image = document.querySelector<HTMLImageElement>('img#captcha');
  const url = image ? new URL(image.getAttribute('src') ?? '', containerUrl) : null;
  if (!url || url.origin !== new URL(containerUrl).origin || url.pathname !== config.captchaPath) {
    throw new Error('Questa protezione Keeplinks non è supportata dalla prova.');
  }
  url.search = '?jspider=' + crypto.randomUUID();
  return url.href;
}
