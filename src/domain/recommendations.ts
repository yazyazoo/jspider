import type { Recommendation, RecommendationProfile, ReleaseVariant } from './models';
import { equivalentVideoBitrate, totalBitrate, videoBitrate } from './video-comparison';
const empty = (): Recommendation => ({ keys: [], reasons: {}, notes: [], comparisons: [] });
const textRate = (rate: number) => (rate / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 2 }) + ' Mb/s';
export function recommendVersions(variants: readonly ReleaseVariant[], profile: RecommendationProfile = '4k1080', limitMbps: number | string | null = 0): Recommendation {
    const result = empty();
    if (profile === 'manual')
        return result;
    if (variants.some(variant => Number.isInteger(variant.season))) {
        for (const season of new Set(variants.map(variant => variant.season ?? null))) {
            const group = variants.filter(variant => (variant.season ?? null) === season).map(({ season: _season, ...variant }) => variant);
            const proposal = recommendVersions(group, profile, limitMbps);
            result.keys.push(...proposal.keys);
            Object.assign(result.reasons, proposal.reasons);
            result.comparisons.push(...proposal.comparisons.map(item => ({ ...item, season })));
            result.notes.push(...proposal.notes.map(note => (season === null ? '' : 'Stagione ' + season + ' · ') + note));
        }
        return result;
    }
    const unlimited = limitMbps === null || String(limitMbps).trim() === '' || Number(limitMbps) === 0;
    const resolutions = [...new Set([2160, 1080, ...variants.map(v => v.technical.resolution).filter((value): value is number => value !== null && value > 0)])].sort((a, b) => b - a);
    for (const resolution of resolutions) {
        const group = resolution === 2160 ? '4K' : resolution + 'p', selected = [2160, 1080].includes(resolution);
        const list = variants.filter(v => v.technical.resolution === resolution);
        if (!list.length) {
            if (selected)
                result.notes.push(group + ': nessuna versione disponibile.');
            continue;
        }
        const eligible = list.filter(v => {
            const total = totalBitrate(v.technical);
            if (!unlimited && (!total || total > Number(limitMbps) * 1e6)) {
                result.reasons[v.key] = total ? 'Esclusa: bitrate totale oltre il limite.' : 'Esclusa: bitrate totale non disponibile.';
                return false;
            }
            if (!videoBitrate(v.technical)) {
                result.reasons[v.key] = 'Bitrate video non disponibile: scelta manuale.';
                return false;
            }
            return true;
        }).sort((a, b) => equivalentVideoBitrate(b.technical) - equivalentVideoBitrate(a.technical) || a.key.localeCompare(b.key));
        const best = eligible[0];
        if (!best) {
            result.notes.push(group + ': nessuna candidata confrontabile entro soglia.');
            continue;
        }
        for (const variant of eligible) {
            const actual = videoBitrate(variant.technical), equivalent = equivalentVideoBitrate(variant.technical);
            result.reasons[variant.key] = (variant === best ? selected ? 'Proposta: ' : 'Candidata ' + group + ': ' : 'Alternativa: ')
                + (variant.technical.codec || 'Video') + ' ' + textRate(actual) + (equivalent !== actual ? ' · equiv. AVC ' + textRate(equivalent) : '')
                + (variant.technical.bitrateEstimated ? ' · bitrate stimato.' : '.');
        }
        result.comparisons.push({ resolution, key: best.key, uncertain: best.technical.bitrateEstimated, selected, group });
        if (selected)
            result.keys.push(best.key);
    }
    return result;
}
