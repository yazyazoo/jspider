import type { TechnicalInfo } from './models';
export function videoBitrate(info: TechnicalInfo): number {
    return info.videoBitrate && info.videoBitrate > 0 ? info.videoBitrate
        : info.videoBytes && info.duration && info.duration > 0 ? info.videoBytes * 8 / info.duration : 0;
}
export function totalBitrate(info: TechnicalInfo): number {
    return info.overallBitrate && info.overallBitrate > 0 ? info.overallBitrate
        : info.totalBytes && info.duration && info.duration > 0 ? info.totalBytes * 8 / info.duration : 0;
}
export function equivalentVideoBitrate(info: TechnicalInfo): number {
    return videoBitrate(info) * (/^(?:HEVC|H\.?265)$/i.test(info.codec.trim()) ? 2 : 1);
}
