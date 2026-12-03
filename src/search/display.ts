import type { GlobalOffer } from './contracts';
import { resultRenderers } from './views/registry';
import { tableSortFields } from './views/table-sort';
import type { TableSort } from './views/table-sort';
import config from './display.config.json';
export type RendererId = string;
export type ResolutionFilter = '4k' | '1080' | '720' | 'sd';
export interface SearchDisplay {
    renderer: RendererId;
    resolutions: ResolutionFilter[];
    sort: TableSort;
}
export function normalizeDisplay(value: unknown): SearchDisplay {
    const data = value && typeof value === 'object' ? value as Partial<SearchDisplay> : {};
    return { renderer: typeof data.renderer === 'string' && Object.hasOwn(resultRenderers, data.renderer) ? data.renderer : config.defaultRenderer,
        resolutions: Array.isArray(data.resolutions) ? [...new Set(data.resolutions.filter(item => config.resolutions.includes(item)))] : config.defaultResolutions as ResolutionFilter[],
        sort: data.sort && Object.hasOwn(tableSortFields, data.sort.field) && ['ascending', 'descending'].includes(data.sort.direction) ? data.sort : { field: 'recommendation', direction: 'ascending' } };
}
export function filterDisplayOffers(offers: readonly GlobalOffer[], display: SearchDisplay): GlobalOffer[] {
    return offers.filter(offer => {
        const resolution = offer.variant.technical.resolution;
        const group = !resolution ? null : resolution >= 2160 ? '4k' : resolution === 1080 ? '1080' : resolution === 720 ? '720' : resolution <= 576 ? 'sd' : null;
        return group === null || display.resolutions.includes(group);
    });
}
