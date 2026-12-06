import { describe, expect, it } from 'vitest';
import {
  buildRemoteFollowPreparation,
  resolveFollowSeasonAvailability,
} from '../../src/sidebar/follow-season';

const technical = (resolution: number | null) => ({
  resolution, codec: 'HEVC', bitDepth: 10, videoBitrate: 1, overallBitrate: 2,
  videoBytes: 3, totalBytes: 4, duration: 5, width: resolution === 2160 ? 3840 : 1920,
  height: resolution, fps: 24, hdr: '', bitrateEstimated: false,
});
const variant = (key: string, resolution: number, season = 2) => ({
  key, packageName: `Series ${resolution}`, password: '', links: [`https://terabytez.org/abcdefghijkl/${key}.rar`],
  linksLoaded: true, season, technical: technical(resolution),
});
const available = {
  metadata: { mode: 'validated' as const, id: 12345, mediaKind: 'tv' as const },
  variants: [variant('1080', 1080)], hosts: ['terabytez.org' as const],
  createMode: 'quick' as const, autodownload: true,
  logStatus: { configured: true, name: 'log', permission: 'granted' as const },
  tcsConfigured: true,
};

describe('remote Follow availability', () => {
  it('allows only one 1080p or one 2160p plus one 1080p release', () => {
    expect(resolveFollowSeasonAvailability(available)).toEqual({available:true,season:2});
    expect(resolveFollowSeasonAvailability({...available,variants:[variant('4k',2160),variant('1080',1080)]})).toEqual({available:true,season:2});
    expect(resolveFollowSeasonAvailability({...available,variants:[variant('4k',2160)]})).toMatchObject({available:false,reason:expect.stringContaining('1080p')});
    expect(resolveFollowSeasonAvailability({...available,variants:[variant('a',1080),variant('b',1080)]})).toMatchObject({available:false,reason:expect.stringContaining('una release')});
    expect(resolveFollowSeasonAvailability({...available,variants:[variant('720',720)]})).toMatchObject({available:false,reason:expect.stringContaining('1080p')});
  });

  it('requires configured TCS, a positive single season, Quick Autodownload and log access', () => {
    expect(resolveFollowSeasonAvailability({...available,tcsConfigured:false})).toMatchObject({available:false,reason:expect.stringContaining('TCS Follow')});
    expect(resolveFollowSeasonAvailability({...available,variants:[variant('s0',1080,0)]})).toMatchObject({available:false,reason:expect.stringContaining('speciali')});
    expect(resolveFollowSeasonAvailability({...available,variants:[variant('s2',1080,2),variant('s3',2160,3)]})).toMatchObject({available:false,reason:expect.stringContaining('una sola stagione')});
    expect(resolveFollowSeasonAvailability({...available,createMode:'taskflow'})).toMatchObject({available:false,reason:expect.stringContaining('Quick Workflow')});
    expect(resolveFollowSeasonAvailability({...available,autodownload:false})).toMatchObject({available:false,reason:expect.stringContaining('Autodownload')});
    expect(resolveFollowSeasonAvailability({...available,logStatus:{configured:false,name:null,permission:'missing'}})).toMatchObject({available:false,reason:expect.stringContaining('cartella log')});
  });
});

describe('remote Follow preparation', () => {
  it('builds one canonical payload from two article sources and preserves their delivery paths', async () => {
    const result = await buildRemoteFollowPreparation({
      metadata:{mode:'validated',id:12345,mediaKind:'tv'}, title:'Series', season:2,
      variants:[variant('four',2160),variant('full',1080)], hosts:['terabytez.org'],
      selections:[
        {key:'four',siteId:'site-a',articleUrl:'https://a.example/show',sourceVariantKey:'a-4k',quality:'2160p',deliveryPath:{type:'keeplinks',entryUrl:'https://keeplinks.org/p/one',lastUnlockedUrl:'https://keeplinks.org/p/unlocked'}},
        {key:'full',siteId:'site-b',articleUrl:'https://b.example/show',sourceVariantKey:'b-1080',quality:'1080p',deliveryPath:{type:'direct',entryUrl:'https://b.example/show',lastUnlockedUrl:'https://b.example/show'}},
      ],
    });
    expect(result.sources).toHaveLength(2);
    expect(result.selection.versions.map(item=>[item.quality,item.sourceVariantKey])).toEqual([['2160p','a-4k'],['1080p','b-1080']]);
    expect(result).not.toHaveProperty('follow');
  });

  it('preserves a filecrypt delivery path without a remote discovery call', async () => {
    await expect(buildRemoteFollowPreparation({
      metadata:{mode:'validated',id:1,mediaKind:'tv'},title:'Series',season:2,
      variants:[variant('full',1080)],hosts:['terabytez.org'],
      selections:[{key:'full',siteId:'site-a',articleUrl:'https://a.example/show',sourceVariantKey:'full',quality:'1080p',deliveryPath:{type:'filecrypt',entryUrl:'https://filecrypt.cc/Container/A.html',lastUnlockedUrl:'https://filecrypt.cc/Container/B.html'}}],
    })).resolves.toMatchObject({sources:[{versions:[{deliveryPaths:[{type:'filecrypt'}]}]}]});
  });

  it('rejects duplicate package names before the first workflow is created', async () => {
    const duplicated = variant('four', 2160);
    await expect(buildRemoteFollowPreparation({
      metadata:{mode:'validated',id:12345,mediaKind:'tv'}, title:'Series', season:2,
      variants:[duplicated,{...variant('full',1080),packageName:duplicated.packageName}],hosts:['terabytez.org'],
      selections:[
        {key:'four',siteId:'site-a',articleUrl:'https://a.example/show',sourceVariantKey:'a-4k',quality:'2160p',deliveryPath:{type:'direct',entryUrl:'https://a.example/show',lastUnlockedUrl:'https://a.example/show'}},
        {key:'full',siteId:'site-b',articleUrl:'https://b.example/show',sourceVariantKey:'b-1080',quality:'1080p',deliveryPath:{type:'direct',entryUrl:'https://b.example/show',lastUnlockedUrl:'https://b.example/show'}},
      ],
    })).rejects.toThrow(/package/i);
  });
});
