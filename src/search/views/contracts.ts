import type { GlobalOffer, SiteProgress } from '../contracts';
import type { GlobalRanking } from '../selection';
import type { Presentation } from '../presentation';
import type { SearchDisplay } from '../display';
import type { TableSortField } from './table-sort';
export interface ResultsInput {
    comparisonMarks?: Readonly<Record<string,string>>;
    identity?: string | undefined;
    statusSites?: readonly SiteProgress[];
    sites: readonly SiteProgress[];
    ranking: GlobalRanking;
    selected: ReadonlySet<string>;
    presentation: Presentation;
    display?: SearchDisplay;
    importing: boolean;
    onToggle(id: string, selected: boolean): void;
    onUnlock?(id: string): void;
    unlocking?: string | null;
    unlockErrors?: Readonly<Record<string, string>>;
    onSort?(field: TableSortField): void;
}
export type ResultRenderer = (document: Document, target: HTMLElement, input: ResultsInput) => void;
