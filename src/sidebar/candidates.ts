import type { TmdbCandidate } from '../domain/tmdb';
import type { MediaRating, MediaRatings } from '../domain/media-ratings';

export interface CandidateHandlers {
  validate(candidate: TmdbCandidate): void;
  fallback(candidate: TmdbCandidate): void;
}

const ratingLogos: Record<MediaRating['source'], string> = {
  imdb: 'imdb.png',
  tomatoes: 'rotten-tomatoes.png',
  popcorn: 'rotten-audience.png',
  metacritic: 'metacritic.png',
  metacriticuser: 'metacritic-user.png',
  letterboxd: 'letterboxd.png',
  trakt: 'trakt.png',
  rogerebert: 'roger-ebert.png',
  myanimelist: 'myanimelist.png',
  justwatch: 'justwatch.svg',
};

function ratingLogo(source: MediaRating['source'], value: string | null): string {
  const numericValue = value === null ? Number.NaN : Number.parseFloat(value);
  if (source === 'tomatoes' && numericValue < 60) return 'rotten-tomatoes-rotten.png';
  if (source === 'popcorn' && numericValue < 60) return 'rotten-audience-rotten.png';
  return ratingLogos[source];
}

function ratingLink(
  document: Document,
  source: string,
  logoFile: string | null,
  sourceLabel: string,
  value: string | null,
  href: string,
  title: string,
): HTMLAnchorElement {
  const link = document.createElement('a');
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = `rating-badge rating-${source}`;
  link.title = title;
  link.setAttribute('aria-label', title);
  const icon = logoFile ? document.createElement('img') : document.createElement('span');
  icon.className = logoFile ? 'rating-logo' : 'rating-icon';
  if (icon instanceof HTMLImageElement) {
    icon.src = `assets/ratings/${logoFile}`;
    icon.alt = sourceLabel;
  } else {
    icon.textContent = sourceLabel;
    icon.setAttribute('aria-hidden', 'true');
  }
  link.append(icon);
  if (value) {
    const score = document.createElement('span');
    score.className = 'rating-value';
    score.textContent = value;
    link.append(score);
  }
  return link;
}

function renderRatings(
  document: Document,
  candidate: TmdbCandidate,
  enrichment: MediaRatings | undefined,
): HTMLElement | null {
  const container = document.createElement('div');
  container.className = 'candidate-ratings';
  const tmdbValue = candidate.voteAverage === null ? null : candidate.voteAverage.toFixed(1);
  const tmdbTitle = tmdbValue === null
    ? 'Apri su TMDB'
    : `TMDB: ${tmdbValue}${candidate.voteCount > 0
      ? ` · ${new Intl.NumberFormat('it-IT').format(candidate.voteCount)} voti` : ''}`;
  container.append(ratingLink(
    document, 'tmdb', 'tmdb.png', 'TMDB', tmdbValue, candidate.url, tmdbTitle,
  ));
  for (const rating of enrichment?.ratings ?? []) {
    const votes = rating.votes === null ? '' : ` · ${new Intl.NumberFormat('it-IT').format(rating.votes)} voti`;
    const title = rating.value === null
      ? `Apri ${rating.label}`
      : `${rating.label}: ${rating.value}${votes}`;
    container.append(ratingLink(
      document,
      rating.source,
      ratingLogo(rating.source, rating.value),
      rating.label,
      rating.value,
      rating.url,
      title,
    ));
  }
  if (enrichment?.awards) {
    const awards = ratingLink(
      document, 'awards', null, '🏆', enrichment.awards.text, enrichment.awards.url, enrichment.awards.text,
    );
    awards.classList.add('rating-awards');
    container.append(awards);
  }
  return container.childElementCount ? container : null;
}

export function renderCandidateCards(
  container: HTMLElement,
  candidates: readonly TmdbCandidate[],
  validatedId: number | null,
  handlers: CandidateHandlers,
  ratingsById: ReadonlyMap<number, MediaRatings> = new Map(),
): void {
  const document = container.ownerDocument;
  container.replaceChildren();
  for (const candidate of candidates) {
    const card = document.createElement('article');
    card.className = `candidate${validatedId === candidate.id ? ' validated' : ''}`;
    const poster = candidate.poster
      ? document.createElement('img')
      : document.createElement('div');
    poster.className = 'poster';
    if (poster instanceof HTMLImageElement) {
      poster.src = candidate.poster;
      poster.alt = '';
    } else {
      poster.textContent = 'Nessuna locandina';
    }
    const artwork = document.createElement('div');
    artwork.className = 'candidate-artwork';
    artwork.append(poster);
    const genres = [...new Set((candidate.genres ?? []).map(name => name.trim()).filter(Boolean))];
    if (genres.length) {
      const list = document.createElement('ul');
      list.className = 'candidate-genres';
      list.setAttribute('aria-label', 'Generi');
      for (const name of genres) {
        const label = document.createElement('li');
        label.textContent = name;
        list.append(label);
      }
      artwork.append(list);
    }
    const body = document.createElement('div');
    body.className = 'candidate-body';
    const title = document.createElement('h3');
    title.textContent = `${candidate.title}${candidate.year ? ` (${candidate.year})` : ''}`;
    const overview = document.createElement('p');
    overview.className = 'candidate-overview';
    overview.id = `candidate-overview-${candidate.mediaKind}-${candidate.id}`;
    overview.textContent = candidate.overview || 'Trama non disponibile.';
    const overviewToggle = candidate.overview.trim().length > 160
      ? document.createElement('button') : null;
    if (overviewToggle) {
      overviewToggle.type = 'button';
      overviewToggle.className = 'overview-toggle';
      overviewToggle.textContent = 'Leggi tutto';
      overviewToggle.setAttribute('aria-expanded', 'false');
      overviewToggle.setAttribute('aria-controls', overview.id);
      overviewToggle.addEventListener('click', () => {
        const expanded = overview.classList.toggle('expanded');
        overviewToggle.textContent = expanded ? 'Mostra meno' : 'Leggi tutto';
        overviewToggle.setAttribute('aria-expanded', String(expanded));
      });
    }
    const actions = document.createElement('div');
    actions.className = 'candidate-actions';
    const validate = document.createElement('button');
    validate.type = 'button';
    validate.textContent = 'Valida questo titolo';
    validate.addEventListener('click', () => handlers.validate(candidate));
    const fallback = document.createElement('button');
    fallback.type = 'button';
    fallback.className = 'secondary candidate-fallback';
    fallback.append(
      'Usa esplicitamente titolo',
      document.createElement('br'),
      ' e anno senza TMDB ID',
    );
    fallback.disabled = !/^\d{4}$/.test(candidate.year);
    fallback.addEventListener('click', () => handlers.fallback(candidate));
    actions.append(
      validate,
      fallback,
    );
    body.append(title, overview);
    if (overviewToggle) body.append(overviewToggle);
    const ratings = renderRatings(document, candidate, ratingsById.get(candidate.id));
    if (ratings) body.append(ratings);
    body.append(actions);
    card.append(artwork, body);
    container.append(card);
  }
}
