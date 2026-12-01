import { describe, expect, it } from 'vitest';
import { parseTextReport } from '../../src/domain/text-report';

const columns = `Info sul file
Nome                        Film.mkv
Dimensione                  3,931,217,349 bytes
Info generiche
Durata                      02:04:42 (7482.336 s)
Contenitore                 matroska
Traccia video
Codec ID                    V_MPEGH/ISO/HEVC
Risoluzione                 1920 x 800
Framerate                   23.976024 fps
Dimensione stream           2,732,362,192 bytes
Durata                      02:04:42 (7482.308107 s)
Bitrate (bs)                2921.411044 kbps
Traccia audio nr. 1
Codec ID                    A_AC3
Dimensione stream           598,586,880 bytes
Durata                      01:00:00 (3600 s)
Bitrate (bs)                640 kbps CBR`;

const disc = `Disc Title: Film
Disc Size: 46,478,863,982 bytes
Playlist: 00800.MPLS
Size: 38,392,283,136 bytes
Length: 02:04:42.308
Total Bitrate: 41.05 Mbps
Video: MPEG-4 AVC Video / 26,988 kbps / 1080p / 23.976 fps / 16:9 / High Profile 4.1
Audio: Italian / DTS-HD High-Res Audio / 7.1 / 48 kHz / 2046 kbps
Subtitle: Italian / 18.54 kbps`;

describe('AVInaptic columns and BDInfo text reports', () => {
  it('reads legacy AVInaptic columns without brackets or colons, excluding audio fields', () => {
    expect(parseTextReport(columns, 'Film (2013) 1080p HEVC')).toMatchObject({
      codec: 'HEVC', resolution: 1080, width: 1920, height: 800, fps: 23.976024,
      duration: 7482.336, totalBytes: 3931217349, videoBytes: 2732362192, videoBitrate: 2921.411044 * 1000,
      bitrateEstimated: false,
    });
  });
  it('keeps bracketed AVInaptic reports compatible', () => {
    const report = '[ Info sul file ]\nDimensione: 3931217349 bytes\n[ Info generiche ]\nDurata: 02:04:42 (7482.336 s)\n[ Traccia video ]\nCodec ID: V_MPEGH/ISO/HEVC\nRisoluzione: 1920 x 800\nBitrate (bs): 2921.411044 kbps';
    expect(parseTextReport(report, 'Film')).toMatchObject({ codec: 'HEVC', width: 1920, height: 800, duration: 7482.336, videoBitrate: 2921.411044 * 1000 });
  });
  it('marks AVInaptic bitrate derived from stream size and duration as estimated', () => {
    const report = columns.replace('Bitrate (bs)                2921.411044 kbps\n', '');
    const result = parseTextReport(report, 'Film HEVC');
    expect(result.videoBitrate).toBeCloseTo(2732362192 * 8 / 7482.336);
    expect(result.overallBitrate).toBeCloseTo(3931217349 * 8 / 7482.336);
    expect(result.bitrateEstimated).toBe(true);
  });
  it('reads the BDInfo disc size and main playlist rates/duration without using audio bitrate', () => {
    expect(parseTextReport(disc, 'Film (2013) Full BluRay AVC 1080p')).toMatchObject({
      codec: 'H264', resolution: 1080, duration: 7482.308, fps: 23.976,
      totalBytes: 46478863982, overallBitrate: 41050000, videoBitrate: 26988000, videoBytes: null,
      bitrateEstimated: false, sourceFamily: 'bluray',
    });
  });
  it('keeps decimal Mbps and obtains codec/HDR from the BDInfo video line', () => {
    const report = disc.replace('MPEG-4 AVC Video / 26,988 kbps / 1080p', 'HEVC Video / 50,5 Mbps / 2160p / 10 bits / HDR10');
    expect(parseTextReport(report, 'Film')).toMatchObject({ codec: 'HEVC', resolution: 2160, bitDepth: 10, hdr: 'HDR10', videoBitrate: 50500000 });
  });
  it('leaves unpublished BDInfo video size/bitrate unknown rather than copying audio data', () => {
    expect(parseTextReport(disc.replace('26,988 kbps / ', ''), 'Film')).toMatchObject({
      videoBitrate: null, videoBytes: null, overallBitrate: 41050000, duration: 7482.308,
    });
  });
  it('preserves ordinary MediaInfo stream parsing', () => {
    expect(parseTextReport('General\nFile size : 10 GiB\nDuration : 1 h 40 min\nOverall bit rate : 14 Mb/s\nVideo\nFormat : AVC\nBit rate : 12 Mb/s\nWidth : 1920 pixels\nHeight : 804 pixels\nAudio\nBit rate : 640 kb/s', 'Film')).toMatchObject({
      codec: 'H264', width: 1920, height: 804, duration: 6000, videoBitrate: 12000000, overallBitrate: 14000000,
    });
  });
});
