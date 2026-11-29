export interface DleProfile {
  titleSelector: string;
  bodySelector: string;
  relatedSelector: string;
  searchResultSelector?: string;
  thanksSelector: string;
  categorySelector: string;
  moviePaths: string[];
  tvPaths: string[];
  featuredPaths: string[];
  excludedPaths: string[];
}
