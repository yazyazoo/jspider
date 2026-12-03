import type { AudioTrack } from './models';
export function parseAudioTracks(report: string, rate: (value: string) => number | null): AudioTrack[] {
    const tracks: AudioTrack[] = [];
    const descriptors = [...report.matchAll(/^(?:Traccia\s+n\.|Track\s*(?:n\.|#)?)\s*\d+\s*:\s*audio\s*\(([^)]+)\)[^{\r\n]*(?:\{([^}]+)\})?/gim)].map(match => ({ codec: match[1]!.replace(/^A_/, ''), language: match[2] ?? '' }));
    let ordinal = 0;
    let track: AudioTrack | null = null;
    const flush = () => {
        if (track && (track.codec || track.language || track.channels || track.bitrate !== null))
            tracks.push(track);
        track = null;
    };
    for (const raw of report.split(/\r?\n/)) {
        const line = raw.trim();
        const disc = line.match(/^AUDIO\s*:\s*(.+)$/i);
        if (disc) {
            flush();
            const parts = disc[1]!.split('/').map(value => value.trim());
            tracks.push({ language: parts[0] ?? '', codec: parts[1] ?? '', channels: parts.find(value => /^\d+\.\d+$/.test(value)) ?? '', bitrate: rate(parts.find(value => /(?:kbps|Mbps|kb\/s|Mb\/s)/i.test(value)) ?? '') });
            continue;
        }
        if (/^Audio(?:\s*#?\d+)?$/i.test(line) || /^\[\s*(?:Traccia audio|Audio track)\b/i.test(line)) {
            flush();
            ordinal = Number(line.match(/(\d+)\s*\]?$/)?.[1]) || ordinal + 1;
            const descriptor = descriptors[ordinal - 1];
            track = { language: descriptor?.language ?? '', codec: descriptor?.codec ?? '', channels: '', bitrate: null };
            continue;
        }
        if (/^(?:General|Generale|Video|Text|Testo|Menu|Image|Other)(?:\s*#?\d+)?$/i.test(line) || /^\[/.test(line)) {
            flush();
            continue;
        }
        if (!track)
            continue;
        const pair = line.match(/^([^:]+):\s*(.+)$/);
        if (!pair)
            continue;
        const key = pair[1]!.trim().toLowerCase(), value = pair[2]!.trim();
        if (/^(?:language|lingua)$/.test(key))
            track.language = value;
        if (/^(?:format|formato|codec id)$/.test(key) && (!track.codec || key !== 'codec id'))
            track.codec = value.replace(/^A_/, '');
        if (/^(?:channel\(s\)|channels|canali)$/.test(key))
            track.channels = value.match(/\d+(?:\.\d+)?/)?.[0] ?? value;
        if (/^(?:bit rate|bitrate|bitrate \(bs\)|nominal bit rate)$/.test(key))
            track.bitrate = rate(value);
    }
    flush();
    return tracks;
}
