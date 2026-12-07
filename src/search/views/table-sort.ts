import { terabytezLinkCount } from './link-count';
import type { GlobalOffer } from '../contracts';
import type { GlobalRanking } from '../selection';
import { equivalentVideoBitrate, totalBitrate, videoBitrate } from '../../domain/video-comparison';
export const tableSortFields = { recommendation: 'Proposte automatiche', selected: 'Selezionate', title: 'Nome versione', site: 'Sito', resolution: 'Risoluzione', codec: 'Codec video', hdr: 'HDR', bitDepth: 'Bit depth', videoBitrate: 'Bitrate video', equivalentVideoBitrate: 'Video equivalente AVC', overallBitrate: 'Bitrate totale', totalBytes: 'Dimensione file', videoBytes: 'Dimensione video', duration: 'Durata', audioLanguage: 'Lingua audio', audioCodec: 'Formato audio', audioChannels: 'Canali audio', audioBitrate: 'Bitrate audio', linkCount: 'Numero link', articlePublishedOn: 'Data articolo' } as const;
export type TableSortField = keyof typeof tableSortFields;
export interface TableSort {
    field: TableSortField;
    direction: 'ascending' | 'descending';
}
export function sortTableOffers(rows: readonly GlobalOffer[], sort: TableSort, ranking: GlobalRanking, selected: ReadonlySet<string>): GlobalOffer[] {
    const value = (row: GlobalOffer): string | number | null => {
        const t = row.variant.technical, a = t.audio?.[0];
        switch (sort.field) {
            case 'recommendation': return ranking.global.keys.includes(row.id) ? 0 : ranking.bySite[row.siteId]?.keys.includes(row.id) ? 1 : 2;
            case 'selected': return selected.has(row.id) ? 0 : 1;
            case 'title': return row.variant.packageName;
            case 'site': return row.siteName;
            case 'videoBitrate': return videoBitrate(t) || null;
            case 'equivalentVideoBitrate': return equivalentVideoBitrate(t) || null;
            case 'overallBitrate': return totalBitrate(t) || null;
            case 'audioLanguage': return a?.language || null;
            case 'audioCodec': return a?.codec || null;
            case 'audioChannels': return a?.channels ? Number(a.channels) : null;
            case 'audioBitrate': return a?.bitrate ?? null;
            case 'linkCount': return terabytezLinkCount(row);
            case 'articlePublishedOn': return row.snapshot.articlePublishedOn ?? null;
            default: return t[sort.field] ?? null;
        }
    };
    return [...rows].sort((a, b) => {
        const x = value(a), y = value(b);
        if (x === null || x === '')
            return y === null || y === '' ? a.id.localeCompare(b.id) : 1;
        if (y === null || y === '')
            return -1;
        const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'it', { numeric: true });
        return (sort.direction === 'ascending' ? order : -order) || a.id.localeCompare(b.id);
    });
}
