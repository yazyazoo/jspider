import type { MediaKind } from './models';

const clean = (value: unknown) => String(value ?? '').replace(/[\t \u00a0]+/g, ' ').trim();
const normalize = (value: string) => clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export interface Identity {
  title: string;
  year: string;
  mediaKind: MediaKind;
  seasons: number[];
  aliases: string[];
  imdbId: string;
}

export function identityFromLabel(raw: string, mediaKind: MediaKind, body = '', imdbId = ''): Identity {
  const title = clean(raw.split(/\s*[-–—:]?\s*stagion[ei]\b|\s*\((?:19|20)\d{2}|\s+\bS\d{1,2}(?:E\d+)?\b/i)[0]).replace(/\s*[-–—:]\s*$/, '');
  const year = raw.match(/\((19\d{2}|20\d{2})\b/)?.[1] ?? '';
  const seasonText = raw.match(/\bstagion[ei]\s+(\d+(?:\s*(?:[-–,/&+]|\be\b)\s*\d+)*)/i)?.[1]
    ?? raw.match(/\bS(\d{1,2})(?:E\d+)?\b/i)?.[1] ?? '';
  let seasons = seasonText.match(/\d+/g)?.map(Number) ?? [];
  if (seasons.length === 2 && /[-–]/.test(seasonText) && seasons[1]! > seasons[0]!
    && seasons[1]! - seasons[0]! < 100) {
    seasons = Array.from({length: seasons[1]! - seasons[0]! + 1}, (_, n) => seasons[0]! + n);
  }
  seasons = [...new Set(seasons)].sort((a, b) => a - b);
  const aliases = [title];
  const originals:string[]=[];
  const intro = body.split(/^\s*(?:General|Generale)\s*$|\[\s*(?:Info sul file|About file)\s*\]/im)[0] ?? '';
  for (const line of intro.split('\n')) {
    const alias = line.match(/^\s*Titolo(?:\s+(?:originale|italiano))?\s*:\s*(.+)$/i)?.[1];
    if (alias) aliases.push(alias);
    const original=line.match(/^\s*Titolo\s+originale\s*:\s*(.+)$/i)?.[1];
    if(original)originals.push(normalize(original));
  }
  // A bilingual heading is evidence only when one component is independently documented as the original title.
  const bilingual=title.split(/\s+[-–—]\s+/).map(clean);
  if(bilingual.length===2&&bilingual.some(part=>originals.includes(normalize(part))))aliases.push(...bilingual);
  return { title, year, mediaKind, seasons, aliases: [...new Set(aliases.map(normalize).filter(Boolean))], imdbId };
}

function sameScope(left: Identity, right: Identity): boolean {
  return Boolean(left.title && right.title && left.year && left.year === right.year
    && left.mediaKind === right.mediaKind && left.seasons.join(',') === right.seasons.join(','));
}

export function sameIdentity(left: Identity, right: Identity): boolean {
  if (!sameScope(left, right) || (left.imdbId && right.imdbId && left.imdbId !== right.imdbId)) return false;
  return Boolean(left.imdbId && left.imdbId === right.imdbId)
    || left.aliases.some(alias => right.aliases.includes(alias));
}

export function potentialMatch(left: Identity, right: Identity): boolean {
  return sameScope(left, right) && left.aliases.some(a => right.aliases.some(b =>
    a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ')));
}
