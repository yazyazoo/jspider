import {expect,it} from 'vitest';
import {parseTechnicalReport} from '../../src/domain/technical';
import {parseTextReport} from '../../src/domain/text-report';
it('keeps individual English and Italian MediaInfo audio tracks and ignores subtitle bitrates',()=>{
 const result=parseTechnicalReport('General\nVideo\nFormat : AVC\nBit rate : 10 Mb/s\nAudio #1\nFormat : E-AC-3\nLanguage : Italian\nChannel(s) : 6 channels\nBit rate : 640 kb/s\nAudio #2\nFormat : AAC\nLanguage : English\nChannel(s) : 2 channels\nBit rate : 192 kb/s\nText #1\nLanguage : English\nBit rate : 40 b/s');
 expect(result.audio).toEqual([{language:'Italian',codec:'E-AC-3',channels:'6',bitrate:640000},{language:'English',codec:'AAC',channels:'2',bitrate:192000}]);
 expect(result.videoBitrate).toBe(10e6);
});
it('reads AVInaptic audio tracks',()=>{
 const result=parseTextReport('[ Info sul file ]\n[ Traccia audio nr. 1 ]\nCodec ID: A_AC3\nCanali: 6\nBitrate (bs): 640 kbps\nLingua: Italiano\n[ Traccia audio nr. 2 ]\nCodec ID: A_AAC\nCanali: 2\nBitrate (bs): 192 kbps\nLingua: Inglese','1080p');
 expect(result.audio?.map(track=>[track.language,track.codec,track.channels,track.bitrate])).toEqual([['Italiano','AC3','6',640000],['Inglese','AAC','2',192000]]);
});
it('reads BDInfo audio without mixing its values into the video track',()=>{
 const result=parseTextReport('DISC TITLE: Disc\nPLAYLIST: 00001.MPLS\nVIDEO: MPEG-4 AVC Video / 26 Mbps / 1080p\nAUDIO: Italian / DTS-HD Master Audio / 5.1 / 48 kHz / 3000 kbps\nAUDIO: English / Dolby Digital Audio / 2.0 / 48 kHz / 192 kbps','Film');
 expect(result.audio?.map(track=>[track.language,track.channels,track.bitrate])).toEqual([['Italian','5.1',3000000],['English','2.0',192000]]);
});

it('matches AVInaptic stream descriptor languages to their individual audio sections',()=>{
 const report='Traccia n. 1: video (V_MPEG4/ISO/AVC) {ita}\nTraccia n. 2: audio (A_DTS) [DTS] {ita}\nTraccia n. 3: audio (A_AC3) [AC3] {eng}\n[ Info sul file ]\n[ Traccia video ]\nCodec ID: V_MPEG4/ISO/AVC\n[ Traccia audio nr. 1 ]\nCodec ID: A_DTS\nCanali: 6\n[ Traccia audio nr. 2 ]\nCodec ID: A_AC3\nCanali: 2';
 expect(parseTextReport(report,'1080p').audio?.map(track=>track.language)).toEqual(['ita','eng']);
});

it('reads the English AVInaptic stream-descriptor language syntax',()=>{
 const report='Track 1: video (V_MPEG4/ISO/AVC) {eng}\nTrack 2: audio (A_AAC) {eng}\n[ About file ]\n[ Video track ]\nCodec ID: V_MPEG4/ISO/AVC\n[ Audio track nr. 1 ]\nCodec ID: A_AAC\nChannels: 2';
 expect(parseTextReport(report,'1080p').audio?.[0]?.language).toBe('eng');
});
