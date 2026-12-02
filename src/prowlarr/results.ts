import type { ProwlarrRelease } from './contracts';
export function filterProwlarrResults(rows: readonly ProwlarrRelease[], value: string): ProwlarrRelease[] {
    const filter = value.trim().toLocaleLowerCase();
    return rows.filter(row => row.title.toLocaleLowerCase().includes(filter));
}
function size(value: number | null): string {
    if (value === null)
        return '—';
    if (value >= 1024 ** 3)
        return (value / 1024 ** 3).toLocaleString('it-IT', { maximumFractionDigits: 2 }) + ' GiB';
    return (value / 1024 ** 2).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' MiB';
}
export function renderProwlarrResults(body: HTMLElement, rows: readonly ProwlarrRelease[], action?: (item: ProwlarrRelease, doc: Document) => HTMLElement): void {
    const doc = body.ownerDocument, fragment = doc.createDocumentFragment();
    for (const item of rows) {
        const tr = doc.createElement('tr'), title = doc.createElement('td');
        title.className = 'prowlarr-release-title';
        let url: URL | undefined;
        try {
            url = new URL(item.infoUrl);
        }
        catch { /* No tracker link available. */ }
        if (url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) {
            const a = doc.createElement('a');
            a.textContent = item.title;
            a.href = url.href;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            title.append(a);
        }
        else
            title.textContent = item.title;
        tr.append(title);
        for (const text of [item.indexer, size(item.size), item.seeders === null ? '—' : String(item.seeders), item.publishDate ? new Date(item.publishDate).toLocaleDateString('it-IT') : '—']) {
            const td = doc.createElement('td');
            td.textContent = text;
            tr.append(td);
        }
        if (action) tr.append(action(item, doc));
        fragment.append(tr);
    }
    body.replaceChildren(fragment);
}
