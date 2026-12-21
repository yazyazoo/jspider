import {comparisonBadge} from '../comparison/presentation';
import type { GlobalOffer, SiteProgress } from '../contracts';
import { renderAudioDetails, renderResolutionAmbiguity, renderTechnicalSummary } from '../../sidebar/technical-summary';
import { isOfferSelectable, type GlobalRanking } from '../selection';
import { linkDeliveryLabels, offerTier, resultGroups, type Presentation } from '../presentation';
import { formatArticlePublishedOn } from '../article-publication';

const labels: Record<SiteProgress['status'], string> = {
  queued: 'In coda', searching: 'Ricerca in corso', analyzing: 'Analisi versioni',
  complete: 'Completato', empty: 'Nessun risultato', error: 'Ricerca non riuscita', 'authentication-required': 'Accesso richiesto',
};
function badge(document: Document, text: string, className = '') {
  const node = document.createElement('span');
  node.className = 'badge ' + className;
  node.textContent = text;
  return node;
}
function articleLink(document: Document, offer: GlobalOffer) {
  const link = document.createElement('a');
  try {
    const url = new URL(offer.articleUrl);
    if (!['https:', 'http:'].includes(url.protocol)) throw new Error();
    link.href = url.href;
  } catch { link.removeAttribute('href'); }
  link.target = '_blank'; link.rel = 'noopener noreferrer';
  link.textContent = offer.siteName + ' · Apri articolo ↗';
  link.dataset.focusKey = 'source:' + offer.id;
  return link;
}
import type { ResultsInput } from './contracts';
export function renderOffer(document: Document, offer: GlobalOffer, input: ResultsInput) {
  const tier = offerTier(offer, input.ranking);
  const row = document.createElement('li');
  row.className = 'offer-row' + (tier === 'global' ? ' recommended-global' : tier === 'site' ? ' recommended-site' : '')
    + (offer.metadataLocked ? ' metadata-locked' : !isOfferSelectable(offer) ? ' unavailable' : '');
  row.classList.toggle('selected', input.selected.has(offer.id));
  row.dataset.offerId = offer.id;
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox'; checkbox.className = 'offer-checkbox';
  checkbox.checked = input.selected.has(offer.id); checkbox.disabled = !isOfferSelectable(offer) || input.importing;
  checkbox.id = 'offer-' + encodeURIComponent(offer.id); checkbox.dataset.focusKey = 'check:' + offer.id;
  checkbox.addEventListener('change', () => input.onToggle(offer.id, checkbox.checked));
  const body = document.createElement('div'); body.className = 'offer-body';
  const name = document.createElement('label'); name.className = 'offer-name'; name.htmlFor = checkbox.id;
  name.textContent = offer.variant.packageName || offer.snapshot.title || 'Versione senza titolo';
  const meta = document.createElement('div'); meta.className = 'offer-meta';
  const identity = document.createElement('span'); identity.className = 'muted';
  identity.textContent = [offer.snapshot.title, offer.snapshot.year, offer.variant.season !== undefined ? 'Stagione ' + offer.variant.season : ''].filter(Boolean).join(' · ');
  const publication = document.createElement('span'); publication.className = 'muted';
  publication.textContent = 'Pubblicato: ' + formatArticlePublishedOn(offer.snapshot.articlePublishedOn);
  meta.append(articleLink(document, offer), identity, publication);
  const badges = document.createElement('div'); badges.className = 'badges';
  const comparison=comparisonBadge(document,input.comparisonMarks?.[offer.id]);if(comparison)badges.append(comparison);
  if (tier === 'global') badges.append(badge(document, '★ Consigliata globale', 'global'));
  if (input.ranking.bySite[offer.siteId]?.keys.includes(offer.id)) badges.append(badge(document, 'Consigliata del sito', 'site'));
  for (const label of linkDeliveryLabels(offer.variant)) badges.append(badge(document, label, 'delivery'));
  badges.append(badge(document, offer.host === 'locked' ? 'Host da verificare · provvisoria' : offer.host === 'available' ? 'Archivi diretti disponibili' : 'Archivi supportati assenti', offer.host === 'locked' ? 'provisional' : ''));
  if (offer.identityUncertain) badges.append(badge(document, 'Identità da verificare', 'provisional'));
  if (input.ranking.duplicateOf[offer.id]) badges.append(badge(document, 'Stessi archivi di un’altra fonte'));
  body.append(name, meta, badges);
  if (!offer.metadataLocked) {
    body.append(renderTechnicalSummary(document, offer.variant.technical, false));
    const audio = renderAudioDetails(document, offer.variant.technical);
    if (audio) body.append(audio);
  }
  const ambiguity = renderResolutionAmbiguity(document, offer.variant.packageName, offer.variant.technical);
  if (ambiguity && !offer.metadataLocked) body.append(ambiguity);
  const reason = input.ranking.global.reasons[offer.id] || input.ranking.bySite[offer.siteId]?.reasons[offer.id];
  if (!offer.metadataLocked && (reason || offer.host === 'locked' || offer.identityUncertain || offer.variant.linkError)) {
    const note = document.createElement('p'); note.className = 'offer-reason';
    note.textContent = [reason, offer.identityUncertain ? 'Titolo, anno o stagione da verificare.' : '',
      offer.host === 'locked' ? 'Disponibilità effettiva da verificare con i controlli della versione.' : '', offer.variant.linkError].filter(Boolean).join(' ');
    body.append(note);
  }
  if (offer.metadataLocked) {
    name.removeAttribute('for');
    const note = document.createElement('p'); note.className = 'offer-reason';
    note.textContent = 'Versioni e MediaInfo nascosti dal sito. Ringrazia questo articolo per leggerli e aggiornare le proposte.';
    body.append(note);
  }
  if (offer.canThank && input.onUnlock) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'unlock-article';
    button.textContent = input.unlocking === offer.id ? 'Ringraziamento e lettura in corso…'
      : offer.metadataLocked ? 'Ringrazia e carica le versioni' : 'Ringrazia e rileggi articolo';
    button.title = offer.thanksHint || 'Il ringraziamento usa il tuo account sul sito e può consumare crediti. Viene sbloccata solo la versione richiesta; alcuni siti sbloccano l’intero articolo.';
    button.disabled = input.importing || Boolean(input.unlocking);
    button.dataset.focusKey = 'unlock:' + offer.id;
    button.addEventListener('click', () => input.onUnlock?.(offer.id));
    body.append(button);
  }
  const unlockError = input.unlockErrors?.[offer.id];
  if (unlockError) {
    const note = document.createElement('p'); note.className = 'unlock-error'; note.setAttribute('role', 'alert');
    note.textContent = unlockError; body.append(note);
  }
  input.renderCollectors?.(body, offer);
  if (!offer.metadataLocked) row.append(checkbox);
  row.append(body);
  return row;
}
export function renderCards(document: Document, target: HTMLElement, input: ResultsInput): void {
  const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.focusKey : undefined;
  target.dataset.view = input.presentation.view;
  target.dataset.columns = String(input.presentation.view === 'resolution' ? 2 : input.presentation.columns);
  const fragment = document.createDocumentFragment();
  const visible = input.sites.filter(site => !(site.offers.length === 0 && ['empty', 'complete'].includes(site.status) && !site.truncated && !site.message));
  for (const group of resultGroups(visible, input.ranking, input.presentation.view)) {
    const card = document.createElement('section');
    card.className = input.presentation.view === 'site' ? 'site-card' : 'quality-group';
    card.dataset.group = group.id;
    if (group.status) card.dataset.status = group.status;
    const heading = document.createElement('div'); heading.className = 'site-header';
    const name = document.createElement('h3'); name.textContent = group.name;
    const status = document.createElement('span'); status.className = 'site-status';
    const count = group.offers.filter(offer => !offer.metadataLocked).length;
    const waiting = group.offers.length - count;
    status.textContent = [group.status ? labels[group.status] : '',
      count ? count + (count === 1 ? ' versione' : ' versioni') : '',
      waiting ? waiting + (waiting === 1 ? ' articolo da leggere' : ' articoli da leggere') : ''].filter(Boolean).join(' · ');
    heading.append(name, status); card.append(heading);
    if (group.message || group.truncated) {
      const note = document.createElement('p'); note.className = 'site-message small';
      note.textContent = [group.message, group.truncated ? 'Risultati parziali: raggiunto il limite di ricerca.' : ''].filter(Boolean).join(' ');
      card.append(note);
    }
    const offers = document.createElement('ul'); offers.className = 'offer-list';
    for (const offer of group.offers) offers.append(renderOffer(document, offer, input));
    card.append(offers); fragment.append(card);
  }
  if (input.presentation.view !== 'site') {
    const emptySites = (input.statusSites??input.sites).filter(site => site.status === 'empty' || (site.status === 'complete' && !site.offers.length));
    const otherStatuses = (input.statusSites??input.sites).filter(site => !emptySites.includes(site)
      && (site.status !== 'complete' || site.message || site.truncated));
    for (const [id, title, sites] of [
      ['status', 'Stato delle ricerche', otherStatuses],
      ['empty', 'Nessun risultato', emptySites],
    ] as const) {
      if (!sites.length) continue;
      const group = document.createElement('section'); group.className = 'search-status-group'; group.dataset.group = id;
      const heading = document.createElement('h3'); heading.textContent = title;
      const statuses = document.createElement('ul'); statuses.className = 'source-statuses'; statuses.setAttribute('aria-label', title);
      for (const site of sites) {
        const node = document.createElement('li'); node.dataset.status = site.status;
        node.textContent = site.siteName + ' · ' + labels[site.status] + (site.message ? ' · ' + site.message : '')
          + (site.truncated ? ' · Risultati parziali: raggiunto il limite di ricerca.' : '');
        statuses.append(node);
      }
      group.append(heading, statuses); fragment.append(group);
    }
  }
  target.replaceChildren(fragment);
  if (focus) [...target.querySelectorAll<HTMLElement>('[data-focus-key]')].find(node => node.dataset.focusKey === focus)?.focus({ preventScroll: true });
}
