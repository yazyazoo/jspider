import type { TechnicalInfo } from './models';
import { parseQuantity, parseTechnicalReport } from './technical';

function byteCount(value: string | undefined): number | null {
  const text = value?.match(/^([\d][\d, .]*)\s*bytes\b/i)?.[1];
  const count = text ? Number(text.replace(/\D/g, '')) : 0;
  return Number.isSafeInteger(count) && count > 0 ? count : null;
}

function clock(value: string | undefined): number | null {
  const match = value?.match(/^(\d+):([0-5]\d):([0-5]\d(?:[.,]\d+)?)/);
  if (!match) return null;
  const seconds = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]!.replace(',', '.'));
  return seconds > 0 ? seconds : null;
}

export function parseBdInfoReport(report: string, base: TechnicalInfo): TechnicalInfo | null {
  const fields = new Map<string, string>();
  for (const line of report.split(/\r?\n/)) {
    const match = line.match(/^\s*([a-z][a-z ]*)\s*:\s*(.+)$/i);
    if (match && !fields.has(match[1]!.trim().toLowerCase())) fields.set(match[1]!.trim().toLowerCase(), match[2]!.trim());
  }
  const video = fields.get('video');
  if (!video || !/\.mpls\b/i.test(fields.get('playlist') ?? '')
    || !(fields.has('disc title') || fields.has('disc label') || fields.has('disc size'))) return null;
  const metadata = parseTechnicalReport('', video, video);
  const rate = video.split('/').map(part => part.trim()).find(part => /^[\d.,]+\s*(?:kbps|Mbps|Gbps|kb\/s|Mb\/s|Gb\/s)\b/i.test(part));
  const videoRate = rate?.replace(/^(\d{1,3}(?:,\d{3})+)(?=\s*(?:kbps|kb\/s)\b)/i, value => value.replace(/,/g, ''));
  const fps = video.match(/\/\s*(\d+(?:[.,]\d+)?)\s*fps\b/i)?.[1];
  return {
    ...base,
    codec: metadata.codec || base.codec,
    resolution: metadata.resolution ?? base.resolution,
    bitDepth: metadata.bitDepth ?? base.bitDepth,
    hdr: metadata.hdr || base.hdr,
    duration: clock(fields.get('length')),
    totalBytes: byteCount(fields.get('disc size')) ?? byteCount(fields.get('size')),
    overallBitrate: parseQuantity(fields.get('total bitrate'), 'bitrate'),
    videoBitrate: parseQuantity(videoRate, 'bitrate'),
    videoBytes: null,
    fps: fps ? Number(fps.replace(',', '.')) : null,
    sourceFamily: 'bluray',
    bitrateEstimated: false,
  };
}
