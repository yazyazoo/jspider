import { describe, expect, it } from 'vitest';
import { parseQuantity, parseTechnicalReport } from '../../src/domain/technical';
import { recommendVersions } from '../../src/domain/recommendations';
import type { ReleaseVariant } from '../../src/domain/models';

const report = (codec = 'HEVC', rate = '5 000 kb/s', depth = 10) => `General
File size : 8.5 GiB
Duration : 1 h 40 min
Overall bit rate : 12 Mb/s

Video
Format : ${codec}
Duration : 1 h 40 min
Bit rate : ${rate}
Width : 1 920 pixels
Height : 1 080 pixels
Bit depth : ${depth} bits
Stream size : 3.49 GiB (80%)

Audio #1
Bit rate : 640 kb/s`;

const variant = (
  key: string, resolution: number, codec: string, videoBitrate: number | null,
  category: 'source' | 'untouched' | 'encode' | 'unknown' = 'unknown',
): ReleaseVariant => ({
  key, packageName: key, password: '', links: [], linksLoaded: false,
  technical: {
    resolution, codec, bitDepth: codec === 'HEVC' ? 10 : 8, videoBitrate,
    overallBitrate: null, totalBytes: 10e9, videoBytes: null, duration: 6000,
    width: resolution === 2160 ? 3840 : 1920, height: resolution,
    fps: 24, hdr: '', category, sourceFamily: '', provider: '', bitrateEstimated: false,
  },
});

describe('parseTechnicalReport', () => {
  it('uses compact FHD and repeated 4K labels only when MediaInfo dimensions are absent', () => {
    expect(parseTechnicalReport('', 'Alien — FHD1080p · Blu-ray 1:1H.264').resolution).toBe(1080);
    expect(parseTechnicalReport('', 'Alien — 4K4K · Blu-ray').resolution).toBe(2160);
    expect(parseTechnicalReport('', 'Alien').resolution).toBeNull();
    expect(parseTechnicalReport('Video\nWidth : 1280 pixels\nHeight : 720 pixels', 'FHD1080p').resolution).toBe(720);
  });
  it.each([
    [640, 360, 360],
    [864, 480, 480],
    [776, 592, 576],
    [960, 544, 540],
    [1024, 576, 576],
    [1332, 720, 720],
    [1792, 802, 1080],
    [1998, 1080, 1080],
    [2664, 1440, 1440],
    [4096, 2160, 2160],
  ])('classifies %sx%s inside the matching Kodi-style profile as %sp', (width, height, expected) => {
    const technical = parseTechnicalReport(
      `General\nVideo\nFormat : HEVC\nWidth : ${width} pixels\nHeight : ${height} pixels`,
    );

    expect(technical.resolution).toBe(expected);
  });

  it('keeps video bitrate, stream size, total size and duration distinct', () => {
    expect(parseTechnicalReport(report(), 'Film 1080p WEB-DL')).toMatchObject({
      codec: 'HEVC', bitDepth: 10, resolution: 1080, videoBitrate: 5_000_000,
      overallBitrate: 12_000_000, duration: 6000,
      videoBytes: 3.49 * 1024 ** 3, totalBytes: 8.5 * 1024 ** 3,
      category: 'source',
    });
  });

  it('parses Italian grouped bitrates and compact hour notation', () => {
    const parsed = parseTechnicalReport(
      'Generale\nDimensione file : 10 GB\nDurata : 1o 36min\nBitrate totale : 9.017 kb/s\n\nVideo\nFormato : AVC\nBitrate : 7.500 kb/s\nLarghezza : 1.920 pixel\nAltezza : 1.080 pixel',
      '1080p WEB-DL',
    );
    expect(parsed).toMatchObject({
      codec: 'H264', duration: 5760, overallBitrate: 9_017_000,
      videoBitrate: 7_500_000, width: 1920, height: 1080,
    });
  });
});

describe('recommendVersions', () => {
  it('uses HEVC AVC-equivalent video bitrate when codecs differ', () => {
    const result = recommendVersions([
      variant('4k', 2160, 'HEVC', 20_000_000, 'encode'),
      variant('avc', 1080, 'H264', 9_000_000, 'encode'),
      variant('hevc', 1080, 'HEVC', 5_000_000, 'encode'),
    ], '4k1080', 0);
    expect(result.keys).toEqual(['4k', 'hevc']);
    expect(result.reasons.hevc).toBe(
      'Proposta: HEVC 5 Mb/s · equiv. AVC 10 Mb/s. Indicativa: bit depth diversa.',
    );
    expect(result.reasons.avc).toBe('Alternativa: AVC 9 Mb/s.');
    expect(result.notes).toEqual([]);
  });

  it('prefers HEVC 2.9 Mb/s to AVC 3 Mb/s within the same priority pool', () => {
    const result = recommendVersions([
      variant('avc', 1080, 'H264', 3_000_000, 'encode'),
      variant('hevc', 1080, 'HEVC', 2_900_000, 'encode'),
    ], '4k1080', 0);

    expect(result.keys).toEqual(['hevc']);
    expect(result.reasons.hevc).toBe(
      'Proposta: HEVC 2,9 Mb/s · equiv. AVC 5,8 Mb/s. Indicativa: bit depth diversa.',
    );
  });

  it('prefers source preservation over an encode without a codec multiplier', () => {
    expect(recommendVersions([
      variant('source', 1080, 'H264', 10_000_000, 'source'),
      variant('encode', 1080, 'HEVC', 12_000_000, 'encode'),
    ], '4k1080', 0).keys).toEqual(['source']);
  });

  it('uses zero or blank as no bitrate ceiling and applies a positive total-bitrate ceiling', () => {
    const source = variant('source', 1080, 'H264', 20_000_000, 'untouched');
    source.technical.overallBitrate = 40_000_000;
    const encode = variant('encode', 1080, 'HEVC', 7_000_000, 'encode');
    encode.technical.overallBitrate = 10_000_000;
    expect(recommendVersions([source, encode], '4k1080', 0).keys).toEqual(['source']);
    const limited = recommendVersions([source, encode], '4k1080', 35);
    expect(limited.keys).toEqual(['encode']);
    expect(limited.reasons.source).toBe('Esclusa: bitrate totale oltre il limite.');
  });

  it('compares each season independently and manual mode never preselects', () => {
    const seasonal = [1, 2].flatMap((season) => [
      { ...variant(`s${season}-avc`, 1080, 'H264', 9_000_000, 'encode'), season },
      { ...variant(`s${season}-hevc`, 1080, 'HEVC', 5_000_000, 'encode'), season },
    ]);
    expect(recommendVersions(seasonal, '4k1080', 0).keys).toEqual(['s1-hevc', 's2-hevc']);
    expect(recommendVersions(seasonal, 'manual', 0).keys).toEqual([]);
  });

  it('keeps unsupported cross-codec comparisons concise and indicative', () => {
    const result = recommendVersions([
      variant('avc', 1080, 'H264', 5_000_000, 'encode'),
      variant('other', 1080, 'VP9', 6_000_000, 'encode'),
    ], '4k1080', 0);

    expect(result.keys).toEqual(['other']);
    expect(result.reasons.other).toBe('Proposta: VP9 6 Mb/s. Indicativa: codec non confrontabili.');
    expect(result.notes).toEqual(['4K: nessuna versione disponibile.']);
  });

  it('does not call multiple candidates unique when video bitrate is missing', () => {
    const result = recommendVersions([
      variant('avc', 1080, 'H264', null, 'encode'),
      variant('hevc', 1080, 'HEVC', null, 'encode'),
    ], '4k1080', 0);

    expect(result.keys).toEqual(['hevc']);
    expect(result.reasons.hevc).toBe(
      'Proposta: bitrate video non disponibile. Indicativa: dati incompleti · bit depth diversa.',
    );
  });
});


describe('Italian MediaInfo size labels', () => {
  it.each([
    ['16,3 GiB','14,9 GiB',16.3,14.9],
    ['5,18 GiB','3,74 GiB',5.18,3.74],
  ])('reads file %s and video %s independently of audio', (fileSize,videoSize,totalGiB,videoGiB) => {
    const parsed=parseTechnicalReport([
      'Generale','Dimensione : '+fileSize,'Durata : 2 o 0 min','Bitrate totale : 19,3 Mb/s',
      'Video','Formato : HEVC','Bitrate : 17,6 Mb/s','Larghezza : 3.840 pixel','Altezza : 2.076 pixel',
      'Dimensione della traccia : '+videoSize+' (91%)',
      'Audio #1','Dimensione della traccia : 1,27 GiB (8%)',
    ].join('\n'),'2160p HEVC');
    expect(parsed).toMatchObject({totalBytes:totalGiB*1024**3,videoBytes:videoGiB*1024**3,duration:7200,overallBitrate:19300000,videoBitrate:17600000});
  });
  it('reads grouped MiB sizes for the individual DVD VOB file',()=>{
    const parsed=parseTechnicalReport([
      'Generale','Dimensione : 1.024MiB','Durata : 18min','Bitrate totale : 7.710 kb/s',
      'Video','Formato : MPEG Video','Bitrate : 7.140 kb/s','Larghezza : 720 pixel','Altezza : 576 pixel',
      'Dimensione della traccia : 948MiB (93%)','Audio #1','Dimensione della traccia : 25,5MiB (2%)',
    ].join('\n'),'DVD9');
    expect(parsed).toMatchObject({totalBytes:1024**3,videoBytes:948*1024**2,duration:1080,overallBitrate:7710000,videoBitrate:7140000});
  });
  it('preserves GiB decimal precision while interpreting grouped MiB',()=>{
    expect(parseQuantity('1.024 GiB','bytes')).toBe(1.024*1024**3);
    expect(parseQuantity('1.024MiB','bytes',true)).toBe(1024**3);
    expect(parseQuantity('1.024MiB','bytes')).toBe(1.024*1024**2);
    expect(parseQuantity('1.024 GiB','bytes',true)).toBe(1.024*1024**3);
  });
});
