import type { ProwlarrRelease } from './contracts';
export type ProwlarrSortColumn = 'title' | 'indexer' | 'size' | 'seeders' | 'publishDate';
export interface ProwlarrSortOrder { column: ProwlarrSortColumn; direction: 'ascending' | 'descending' }
const collator = new Intl.Collator('it', { numeric: true, sensitivity: 'base' });
function value(row: ProwlarrRelease, column: ProwlarrSortColumn): string | number | null {
  if (column === 'publishDate') {
    const timestamp = Date.parse(row.publishDate);
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  const result = row[column];
  return result === '' ? null : result;
}
export function sortProwlarrResults(rows: readonly ProwlarrRelease[], order: ProwlarrSortOrder | null): ProwlarrRelease[] {
  const sorted = [...rows];
  if (!order) return sorted;
  const direction = order.direction === 'ascending' ? 1 : -1;
  return sorted.sort((a, b) => {
    const left = value(a, order.column), right = value(b, order.column);
    // Unknown values stay at the bottom in either direction; equal values retain API order.
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    return direction * (typeof left === 'number' && typeof right === 'number'
      ? left - right : collator.compare(String(left), String(right)));
  });
}
export function initializeProwlarrSorting(root: ParentNode, onChange: () => void): {
  readonly order: ProwlarrSortOrder | null; reset(): void; dispose(): void;
} {
  let order: ProwlarrSortOrder | null = null;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-prowlarr-sort]')];
  function update(): void {
    for (const button of buttons) {
      const active = order?.column === button.dataset.prowlarrSort;
      button.closest('th')?.setAttribute('aria-sort', active ? order!.direction : 'none');
      const indicator = button.querySelector<HTMLElement>('[data-sort-indicator]');
      if (indicator) indicator.textContent = active ? order!.direction === 'ascending' ? '↑' : '↓' : '↕';
      const next = active && order!.direction === 'ascending' ? 'decrescente' : 'crescente';
      button.setAttribute('aria-label', 'Ordina per ' + button.querySelector('.sort-label')?.textContent + ' in ordine ' + next);
    }
  }
  const click = (event: Event) => {
    const column = (event.currentTarget as HTMLButtonElement).dataset.prowlarrSort as ProwlarrSortColumn;
    order = { column, direction: order?.column === column && order.direction === 'ascending' ? 'descending' : 'ascending' };
    update(); onChange();
  };
  for (const button of buttons) button.addEventListener('click', click);
  update();
  return {
    get order() { return order; },
    reset() { order = null; update(); },
    dispose() { for (const button of buttons) button.removeEventListener('click', click); },
  };
}
