import type { SiteSearchConfiguration } from './contracts';

export function configuredSearchUrl(config: SiteSearchConfiguration, origin: string,
  title: string, year: string, page: number): string {
  const url = new URL(config.path, origin);
  for (const [name, value] of Object.entries(config.parameters)) {
    for (const entry of typeof value === 'string' ? [value] : value) url.searchParams.append(name, entry);
  }
  const trimmed = title.trim();
  url.searchParams.set(config.queryParameter, trimmed.length < 3 ? (trimmed + ' ' + year).trim() : trimmed);
  url.searchParams.set(config.pageParameter, String(page));
  if (config.pageParameter === 'search_start' && config.parameters.full_search === '1') {
    url.searchParams.set('result_from', String((page - 1) * config.pageSize + 1));
  }
  return url.href;
}
