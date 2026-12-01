import { normalizeArchiveUrl } from '../../domain/archive-links';
import { normalizeInteractiveCollectorUrl, resolveCollector } from '../../collectors/registry';
import type { PageSnapshot, ReleaseVariant } from '../../domain/models';
import { domText, parseTextReport } from '../../domain/text-report';
import { identityFromLabel, type Identity } from '../../domain/release-identity';
import type { SiteDefinition } from '../contracts';
import type { DleProfile } from './profile';
import { createUrlPolicy } from './urls';
import { hasVideoReport } from '../video-scope';

export interface DlePage { snapshot: PageSnapshot; identity: Identity }
const clean = (value: unknown) => String(value ?? '').replace(/[\t \u00a0]+/g, ' ').trim();

export function parseDleArticle(document: Document, value: string, definition: SiteDefinition, profile: DleProfile): DlePage {
  const policy = createUrlPolicy(definition, profile);
  let sourceUrl = policy.normalize(value);
  const id = policy.id(sourceUrl);
  const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href')
    ?? document.querySelector('meta[property="og:url"]')?.getAttribute('content');
  if (canonical) {
    let target: string | undefined;
    try { target = policy.normalize(new URL(canonical, value).href, true); } catch { /* Ignore external metadata. */ }
    if (target) {
      if (policy.id(target) !== id) throw new Error('L’articolo restituito non corrisponde alla scheda richiesta.');
      sourceUrl = target;
    }
  }
  const label = clean(document.querySelector(profile.titleSelector)?.textContent);
  const body = document.querySelector(profile.bodySelector);
  if (!body || !label) throw new Error('Articolo ' + definition.siteName + ' non leggibile: verifica pagina e accesso.');
  const text = domText(body);
  const mediaKind = policy.mediaKind(document, sourceUrl, label, hasVideoReport(text));
  const urlValues = [text, ...[...body.querySelectorAll('a[href],textarea,input[value]')]
    .map(element => element.getAttribute('href') ?? ('value' in element ? String(element.value) : ''))];
  const urls = [...new Set(urlValues.flatMap(value => value.match(/https?:\/\/[^\s<>"']+/gi) ?? [])
    .map(value => value.replace(/[),.;]+$/, '')))];
  const imdbId = urls.flatMap(value => {
    try {
      const url = new URL(value);
      return /^(?:www\.)?imdb\.com$/i.test(url.hostname)
        ? url.pathname.match(/^\/title\/(tt\d+)(?:\/|$)/)?.[1] ?? [] : [];
    } catch { return []; }
  })[0] ?? '';
  const identity = identityFromLabel(label, mediaKind, text, imdbId);
  const reports = [...new Set([...body.querySelectorAll('.text_spoiler,pre,code')].filter(node => node.id !== 'thanks')
    .map(node => domText(node).trim()).filter(value => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(value)))];
  const report = reports[0] ?? '';
  const technical = parseTextReport(report, label);
  const warnings = report ? [] : ['MediaInfo assente o incompleto per questa versione.'];
  if (reports.length > 1) warnings.push('Più report nello stesso articolo: dati tecnici del primo come riferimento.');
  const locked = Boolean(document.querySelector(profile.thanksSelector))
    || /(?:testo nascosto.{0,80}ringrazi|per vedere i links.{0,80}ringrazi|necessario ringraziare)/i.test(text);
  const links = [...new Set(urls.map(normalizeArchiveUrl).filter((url): url is string => url !== null))];
  const collectors = [...new Set(urls.map(normalizeInteractiveCollectorUrl).filter((url): url is string => url !== null))];
  const unsupportedCollectors = urls.filter(value => {
    try { return /(?:^|\.)(?:filecrypt\.(?:cc|co|to)|keeplinks\.[a-z]+|lficrypt\.[a-z]+)$/i.test(new URL(value).hostname)
      && !normalizeInteractiveCollectorUrl(value); } catch { return false; }
  });
  const password = clean(text.match(/^\s*(?:password(?:\s+(?:rar|archivio|archivi|estrazione))?|psw)\s*:\s*([^\r\n]+)$/im)?.[1] ?? '');
  const variant: ReleaseVariant = {
    key: definition.siteId + ':' + id, articleId: id, articleUrl: sourceUrl, packageName: label,
    password, links, linksLoaded: !locked, locked, technical, collectors, unsupportedCollectors,
    ...(mediaKind === 'tv' ? { technicalSample: true } : {}),
    ...(mediaKind === 'tv' && identity.seasons.length === 1 ? { season: identity.seasons[0]! } : {}),
    ...(!locked && !links.length && (collectors.length || unsupportedCollectors.length) ? {
      linkError: collectors.length
        ? 'Link protetti: sblocca ' + [...new Set(collectors.map(url => resolveCollector(url)!.label))].join('/') + ' nella versione selezionata.'
        : 'Contenitore non supportato: servono link diretti Filestore o Terabytez.',
    } : {}),
  };
  return { identity, snapshot: {
    siteId: definition.siteId, siteName: definition.siteName, sourceUrl,
    title: identity.title, year: identity.year, mediaKind, imdbId, variants: [variant],
    supportsThanks: true, thanksMode: 'selection', warnings,
  } };
}
