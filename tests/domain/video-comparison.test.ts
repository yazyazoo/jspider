import type {ReleaseVariant} from '../../src/domain/models';
import {expect,it} from 'vitest';
import {parseTechnicalReport} from '../../src/domain/technical';
import {recommendVersions} from '../../src/domain/recommendations';
const variant=(key:string,label:string,rate:number,total:number):ReleaseVariant=>({key,packageName:label,password:'',links:[],linksLoaded:true,technical:{...parseTechnicalReport('',label),resolution:1080,videoBitrate:rate,overallBitrate:total}});
it('prefers HEVC 6 to AVC 10 regardless of REMUX or encode words in the title',()=>{
 const avc=variant('avc','1080p AVC REMUX',10e6,11e6),hevc=variant('hevc','1080p HEVC Encode',6e6,7e6);
 expect(recommendVersions([avc,hevc]).keys).toEqual(['hevc']);
});
it('uses total bitrate only as a ceiling, not as the ranking score',()=>{
 const a=variant('a','1080p HEVC',6e6,9e6),b=variant('b','1080p AVC',10e6,20e6);
 expect(recommendVersions([a,b],'4k1080',35).keys).toEqual(['a']);
 expect(recommendVersions([a,b],'4k1080',10).keys).toEqual(['a']);
});
it('does not automatically propose a version without a video bitrate or derivable video size',()=>{
 const missing=variant('missing','1080p HEVC REMUX',0,15e6);missing.technical.videoBitrate=null;
 expect(recommendVersions([missing]).keys).toEqual([]);
});
