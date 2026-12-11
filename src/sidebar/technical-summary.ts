import {formatAudioTrack} from '../ui/audio-summary';
import type { TechnicalInfo } from '../domain/models';

function formatMetric(value: number | null, divisor: number, suffix: string): string {
  return value === null
    ? '—'
    : `${(value / divisor).toLocaleString('it-IT', { maximumFractionDigits: 2 })} ${suffix}`;
}

function formatBytes(value: number | null): string {
  if (value === null || !Number.isFinite(value) || value <= 0) return '—';
  const gibibyte = 1024 ** 3;
  const mebibyte = 1024 ** 2;
  const [divisor, unit] = value >= gibibyte
    ? [gibibyte, 'GiB'] as const
    : [mebibyte, 'MiB'] as const;
  return `${(value / divisor).toLocaleString('it-IT', { maximumFractionDigits: 2 })} ${unit}`;
}

function formatDuration(value: number | null): string {
  if (value === null || !Number.isFinite(value) || value <= 0) return '—';
  const minutes = Math.floor(value / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours > 0 ? `${hours} h ${remainingMinutes} min` : `${minutes} min`;
}

export function formatTechnicalSummary(technical: TechnicalInfo): string {
  const metadata = [
    technical.resolution ? `${technical.resolution}p` : 'Risoluzione —',
    technical.codec || 'Codec —',
    technical.hdr || '',
    `Durata ${formatDuration(technical.duration)}`,
  ].filter(Boolean).join(' · ');
  const fileDetails = [
    `Totale File: ${formatMetric(technical.overallBitrate, 1e6, 'Mb/s')}`,
    `File ${formatBytes(technical.totalBytes)}`,
  ].filter(Boolean).join(' · ');
  const videoDetails = [
    `Traccia Video: ${formatMetric(technical.videoBitrate, 1e6, 'Mb/s')}`,
    `Traccia video ${formatBytes(technical.videoBytes)}`,
  ].filter(Boolean).join(' · ');
  return `${metadata} ·\n${fileDetails}\n${videoDetails}`;
}

export function renderTechnicalSummary(document: Document, technical: TechnicalInfo, includeAudio = true): HTMLParagraphElement {
  const paragraph = document.createElement('p');
  paragraph.className = 'version-technical muted small';
  const lines = formatTechnicalSummary(technical).split('\n');
  lines.forEach((line, index) => {
    if (index > 0) paragraph.append(document.createTextNode('\n'));
    const strong = document.createElement('strong');
    strong.className = 'version-technical-line';
    strong.textContent = line;
    paragraph.append(strong);
  });
  if (includeAudio) {
    for(const track of technical.audio??[]){const line=document.createElement('span');line.className='audio-line';line.textContent='Audio: '+formatAudioTrack(track);paragraph.append(line);}
  }
  return paragraph;
}

export function renderAudioDetails(document: Document, technical: TechnicalInfo): HTMLDetailsElement | null {
  const tracks = technical.audio ?? [];
  if (!tracks.length) return null;
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  details.className = 'offer-audio-details';
  summary.textContent = `Audio · ${tracks.length} ${tracks.length === 1 ? 'traccia' : 'tracce'}`;
  details.append(summary);
  for (const track of tracks) {
    const line = document.createElement('span');
    line.className = 'audio-line';
    line.textContent = formatAudioTrack(track);
    details.append(line);
  }
  return details;
}

function declaredResolution(label: string): { value: number; text: string } | null {
  const named = label.match(/\b(2160|1440|1080|720|576|540|480|360)p\b/i)?.[1];
  if (named) return { value: Number(named), text: `${named}p` };
  return /\b4K\b/i.test(label) ? { value: 2160, text: '4K' } : null;
}

export function renderResolutionAmbiguity(
  document: Document,
  label: string,
  technical: TechnicalInfo,
): HTMLParagraphElement | null {
  const declared = declaredResolution(label);
  if (!declared || technical.resolution === null || declared.value === technical.resolution) return null;
  const warning = document.createElement('p');
  warning.className = 'version-ambiguity small';
  warning.textContent = `${technical.resolution}p da MediaInfo · articolo etichettato ${declared.text}.`;
  return warning;
}
