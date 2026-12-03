import { renderCards } from './cards';
import { renderTable } from './table';
import { captureTableState, restoreTableState } from './table-state';
import type { ResultRenderer } from './contracts';
interface RendererDefinition {
    label: string;
    render: ResultRenderer;
    grouping: boolean;
    sorting: boolean;
    capture?: (target: HTMLElement, previous: unknown) => unknown;
    restore?: (target: HTMLElement, state: unknown) => void;
}
export const resultRenderers: Record<string, RendererDefinition> = {
    cards: { label: 'Card', render: renderCards, grouping: true, sorting: false },
    table: { label: 'Tabella', render: renderTable, grouping: false, sorting: true, capture: captureTableState, restore: restoreTableState },
};
