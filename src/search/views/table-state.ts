interface TableState {
    top: number;
    left: number;
    opened: string[];
}
export function captureTableState(target: HTMLElement, previous: unknown): TableState {
    const old = previous as TableState | undefined, wrap = target.querySelector<HTMLElement>('.comparison-table-wrap');
    const opened = new Set(old?.opened ?? []);
    for (const row of target.querySelectorAll<HTMLElement>('[data-offer-id]')) {
        const id = row.dataset.offerId!;
        if (row.querySelector('details')?.open)
            opened.add(id);
        else
            opened.delete(id);
    }
    return { top: wrap?.scrollTop ?? old?.top ?? 0, left: wrap?.scrollLeft ?? old?.left ?? 0, opened: [...opened] };
}
export function restoreTableState(target: HTMLElement, value: unknown): void {
    const state = value as TableState | undefined;
    if (!state)
        return;
    for (const row of target.querySelectorAll<HTMLElement>('[data-offer-id]')) {
        const details = row.querySelector('details');
        if (details)
            details.open = state.opened.includes(row.dataset.offerId!);
    }
    const wrap = target.querySelector<HTMLElement>('.comparison-table-wrap');
    if (wrap) {
        wrap.scrollTop = state.top;
        wrap.scrollLeft = state.left;
    }
}
