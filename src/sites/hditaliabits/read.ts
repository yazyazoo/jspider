import type { SiteDefinition } from '../contracts';
import type { DleProfile } from '../dle/profile';
import { parseDleArticle, type DlePage } from '../dle/read';

// The site's picker binds reports and links by quality, including hidden panels.
// Read isolated DOM copies so the shared DLE parser never combines their archives.
export function parseHdiArticle(document: Document, value: string, definition: SiteDefinition, profile: DleProfile): DlePage {
  const primary = parseDleArticle(document, value, definition, profile);
  const picker = document.querySelector(profile.bodySelector)?.querySelector('.dl-picker');
  if (!picker) return primary;
  const articleId = primary.snapshot.variants[0]!.articleId!;
  if (picker.getAttribute('data-dl-page') !== articleId) throw new Error('Selettore versioni di un altro articolo.');
  const panels = [...picker.querySelectorAll('.dl-picker__detail[data-dl-quality]')];
  if (!panels.length) throw new Error('Versioni HDItaliaBits non leggibili.');
  const seen = new Set<string>();
  const warnings: string[] = [];
  const variants = panels.map(panel => {
    const quality = panel.getAttribute('data-dl-quality')?.trim() ?? '';
    const seasonPanel = panel.closest('.dl-picker__season[data-dl-season]');
    const rawSeason = seasonPanel?.getAttribute('data-dl-season');
    const season = primary.snapshot.mediaKind === 'tv' && rawSeason != null ? Number(rawSeason) : undefined;
    if (season !== undefined && (!/^[0-9]+$/.test(rawSeason!) || !Number.isSafeInteger(season))) {
      throw new Error('Stagione HDItaliaBits non valida.');
    }
    const suffix = (season === undefined ? '' : 's' + season + ':') + quality;
    if (!quality || seen.has(suffix)) throw new Error('Identificatore versione HDItaliaBits ambiguo.');
    seen.add(suffix);
    const button = [...(seasonPanel ?? picker).querySelectorAll('.dl-picker__version[data-dl-quality]')]
      .find(node => node.getAttribute('data-dl-quality') === quality);
    const packageName = panel.getAttribute('data-dl-package')?.trim() || button?.getAttribute('title')?.trim();
    const label = [button?.getAttribute('title')?.trim(), packageName].filter(Boolean).join(' ');
    if (!label) throw new Error('Nome versione HDItaliaBits mancante.');
    const copy = document.cloneNode(true) as Document;
    copy.querySelector(profile.titleSelector)!.textContent = label;
    copy.querySelector(profile.bodySelector)!.replaceChildren(panel.cloneNode(true));
    const parsed = parseDleArticle(copy, value, definition, profile);
    warnings.push(...(parsed.snapshot.warnings ?? []).map(warning => label + ': ' + warning));
    return { ...parsed.snapshot.variants[0]!, packageName: packageName!,
      key: definition.siteId + ':' + articleId + ':' + suffix,
      ...(season === undefined ? {} : { season }) };
  });
  return { identity: primary.identity, snapshot: { ...primary.snapshot, variants, warnings: [...new Set(warnings)] } };
}
