import { normalizeArchiveUrl } from '../../domain/archive-links';
import { normalizeInteractiveCollectorUrl, resolveCollector } from '../../collectors/registry';
import type { MediaKind, PageSnapshot, ReleaseVariant } from '../../domain/models';
import { domText, parseTextReport } from '../../domain/text-report';
import { articleId, definition, normalizeArticleUrl, scope } from './urls';
import { hasVideoReport, videoMediaKind } from '../video-scope';

import { identityFromLabel, type Identity } from '../../domain/release-identity';
export { identityFromLabel, potentialMatch, sameIdentity } from '../../domain/release-identity';
const clean = (value: unknown) => String(value ?? '').replace(/[\t \u00a0]+/g, ' ').trim();
export interface ArticlePage { snapshot: PageSnapshot; identity: Identity }

export function plainText(node: Node | null): string {
  return domText(node).replace(/\[\/?(?:b|i|u)\]/gi, '')
    .replace(/\[\/?(?:center|code|quote|spoiler)(?:[=\s][^\]]*)?\]/gi, '\n');
}

export function parseArticle(document: Document, value: string): ArticlePage {
  const sourceUrl = normalizeArticleUrl(value);
  const article = document.querySelector('article.page');
  const body = article?.querySelector('.page__text');
  const label = clean(article?.querySelector('.page__header h1')?.textContent);
  if (!body || !label) throw new Error('Scheda non leggibile: verifica l’accesso a Oltre il Paradiso.');
  const text = plainText(body);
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
  const path = new URL(sourceUrl).pathname;
  const preferred = scope.tvPaths.some(prefix => path.startsWith(prefix)) ? 'tv'
    : scope.moviePaths.some(prefix => path.startsWith(prefix)) ? 'movie' : null;
  const knownVideo = [...scope.moviePaths, ...scope.tvPaths, ...scope.videoPaths].some(prefix => path.startsWith(prefix));
  const mediaKind = videoMediaKind(label, preferred, knownVideo, hasVideoReport(text));
  const identity = identityFromLabel(label, mediaKind, text, imdbId);
  const links = [...new Set(urls.map(normalizeArchiveUrl).filter((url): url is string => url !== null))];
  const containers = urls.filter(value => {
    try { return /(?:^|\.)filecrypt\.(?:cc|co|to)$|(?:^|\.)keeplinks\.(?:org|co)$/i.test(new URL(value).hostname); }
    catch { return false; }
  });
  const collectors = containers.map(normalizeInteractiveCollectorUrl).filter((url): url is string => url !== null);
  const unsupportedCollectors = containers.filter(url => !normalizeInteractiveCollectorUrl(url));
  const reports = [...body.querySelectorAll('.text_spoiler,pre,code')].map(plainText)
    .filter(value => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(value));
  const hasVideoSection = (value: string) => /(?:^\s*Video(?: #\d+)?\s*$|\[\s*(?:Traccia video|Video track)\s*\])/im.test(value);
  const report = reports[0] ?? (hasVideoSection(text) ? text : '');
  const technical = parseTextReport(report, label);
  if (!Number.isFinite(technical.resolution)) technical.resolution = null;
  const warnings: string[] = [];
  if (!report.trim() || (technical.videoBitrate === null && technical.width === null)) warnings.push('MediaInfo assente o incompleto per questa versione.');
  if (reports.length > 1) warnings.push('Più report nello stesso articolo: dati tecnici della prima versione come riferimento.');
  const id = articleId(sourceUrl);
  const passwordLabel = [...body.querySelectorAll('b,strong')].find(node =>
    /^(?:password(?:\s+(?:rar|archivio|archivi|estrazione))?|psw)\s*:\s*$/i.test(clean(node.textContent)));
  let labelledPassword = '';
  for (let node = passwordLabel?.nextSibling; node; node = node.nextSibling) {
    if (/^(?:BR|DIV|P)$/.test(node.nodeName)) break;
    labelledPassword += plainText(node);
  }
  const password = clean(labelledPassword) || text.match(/^\s*(?:password(?:\s+(?:rar|archivio|archivi|estrazione))?|psw)\s*:\s*([^\r\n]+)$/im)?.[1] || '';
  const variant: ReleaseVariant = {
    key: definition.siteId + ':' + id, articleId: id, articleUrl: sourceUrl, packageName: label,
    password: clean(password), links, linksLoaded: true, technical, collectors, unsupportedCollectors,
    ...(mediaKind === 'tv' ? { technicalSample: true } : {}),
    ...(mediaKind === 'tv' && identity.seasons.length === 1 ? { season: identity.seasons[0]! } : {}),
    ...(!links.length && containers.length ? {
      linkError: collectors.length
        ? 'Link protetti: sblocca ' + [...new Set(collectors.map(url => resolveCollector(url)!.label))].join('/') + ' nella versione selezionata.'
        : 'Filecrypt non supportato: servono link diretti Filestore o Terabytez.',
    } : {}),
  };
  return {
    identity,
    snapshot: {
      siteId: definition.siteId, siteName: definition.siteName, sourceUrl,
      title: identity.title, year: identity.year, mediaKind, imdbId, variants: [variant],
      supportsThanks: false, thanksMode: 'validate-selection', warnings,
      thanksHint: 'I link sono già leggibili. Questo pulsante conferma soltanto le versioni selezionate, senza scrivere sul sito.',
    },
  };
}
