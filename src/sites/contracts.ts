import type { PageSnapshot } from '../domain/models';
import type { DocumentReader, GlobalQuery, SiteSearchResult } from '../search/contracts';

export interface SiteDefinition {
  siteId: string;
  siteName: string;
  origins: readonly string[];
  articleMatches: readonly string[];
  searchMatches: readonly string[];
  capabilities: {
    article: boolean;
    search: boolean;
  };
}

export interface ThanksFailure {
  key: string;
  error: string;
}

export interface ThanksResult {
  context: PageSnapshot;
  thanks: {
    thanked: string[];
    already: string[];
    failed: ThanksFailure[];
    replacements?: Record<string, string[]>;
  };
}

export interface ArticleAdapter {
  id: string;
  name: string;
  patterns: string[];
  matches(url: string): boolean;
  normalizeUrl(url: string): string;
  readPage(document: Document, url: string): PageSnapshot;
  loadPage?(document: Document, url: string): Promise<PageSnapshot>;
  thankSelected?(
    document: Document,
    url: string,
    variantKeys: readonly string[],
  ): Promise<ThanksResult>;
}

export interface SearchProvider {
  siteId: string;
  search(query: GlobalQuery, read: DocumentReader, onProgress?: () => void): Promise<SiteSearchResult>;
}

export interface SiteSearchConfiguration {
  path: string;
  queryParameter: string;
  pageParameter: string;
  pageSize: number;
  parameters: Readonly<Record<string, string | readonly string[]>>;
  resultSelector: string;
  emptySelector?: string;
}

export interface SiteModule {
  definition: SiteDefinition;
  article?: ArticleAdapter;
  search?: SearchProvider;
  searchConfiguration?: SiteSearchConfiguration;
}
