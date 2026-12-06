import { describe, expect, it } from 'vitest';
import {
  buildRemoteFollowPreparation,
  followOutboxAction,
  resolveFollowSeasonAvailability,
  sameRemoteFollowChain,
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
      registrationId:'8f29f506-e4a1-4f85-bf30-7ad68994cafa',metadata:{mode:'validated',id:12345,mediaKind:'tv'}, title:'Series', season:2,
      variants:[variant('four',2160),variant('full',1080)], hosts:['terabytez.org'],
      selections:[
        {key:'four',siteId:'site-a',articleUrl:'https://a.example/show',sourceVariantKey:'a-4k',quality:'2160p',deliveryPath:{type:'keeplinks',entryUrl:'https://keeplinks.org/p/one',lastUnlockedUrl:'https://keeplinks.org/p/unlocked'}},
        {key:'full',siteId:'site-b',articleUrl:'https://b.example/show',sourceVariantKey:'b-1080',quality:'1080p',deliveryPath:{type:'direct',entryUrl:'https://b.example/show',lastUnlockedUrl:'https://b.example/show'}},
      ], capabilities:{sites:[{siteId:'site-a',deliveryTypes:['keeplinks']},{siteId:'site-b',deliveryTypes:['direct']}]},
    });
    expect(result.sources).toHaveLength(2);
    expect(result.selection.versions.map(item=>[item.quality,item.sourceVariantKey])).toEqual([['2160p','a-4k'],['1080p','b-1080']]);
    expect(result).not.toHaveProperty('follow');
  });

  it('fails closed when one source capability is missing', async () => {
    await expect(buildRemoteFollowPreparation({
      registrationId:'8f29f506-e4a1-4f85-bf30-7ad68994cafa',metadata:{mode:'validated',id:1,mediaKind:'tv'},title:'Series',season:2,
      variants:[variant('full',1080)],hosts:['terabytez.org'],
      selections:[{key:'full',siteId:'site-a',articleUrl:'https://a.example/show',sourceVariantKey:'full',quality:'1080p',deliveryPath:{type:'filecrypt',entryUrl:'https://filecrypt.cc/Container/A.html',lastUnlockedUrl:'https://filecrypt.cc/Container/B.html'}}],
      capabilities:{sites:[{siteId:'site-a',deliveryTypes:['direct']}]},
    })).rejects.toThrow('compatibile');
  });

  it('rejects duplicate package names before the first workflow is created', async () => {
    const duplicated = variant('four', 2160);
    await expect(buildRemoteFollowPreparation({
      registrationId:'8f29f506-e4a1-4f85-bf30-7ad68994cafa',metadata:{mode:'validated',id:12345,mediaKind:'tv'}, title:'Series', season:2,
      variants:[duplicated,{...variant('full',1080),packageName:duplicated.packageName}],hosts:['terabytez.org'],
      selections:[
        {key:'four',siteId:'site-a',articleUrl:'https://a.example/show',sourceVariantKey:'a-4k',quality:'2160p',deliveryPath:{type:'direct',entryUrl:'https://a.example/show',lastUnlockedUrl:'https://a.example/show'}},
        {key:'full',siteId:'site-b',articleUrl:'https://b.example/show',sourceVariantKey:'b-1080',quality:'1080p',deliveryPath:{type:'direct',entryUrl:'https://b.example/show',lastUnlockedUrl:'https://b.example/show'}},
      ],capabilities:{sites:[{siteId:'site-a',deliveryTypes:['direct']},{siteId:'site-b',deliveryTypes:['direct']}]},
    })).rejects.toThrow(/package/i);
  });
});

describe('remote Follow outbox actions', () => {
  it.each([
    ['awaiting_start','retryStart'],['start_failed','retryStart'],['start_uncertain','retryStart'],
    ['pending','retryRegistration'],['manual_action_required','retryRegistration'],['conflict',null],
  ] as const)('maps %s to %s', (state, action) => expect(followOutboxAction(state)).toBe(action));

  it('matches only the same TMDB season and host chain', () => {
    const current={tmdbId:12345,season:2,hosts:['terabytez.org'] as const};
    expect(sameRemoteFollowChain({draft:{show:{tmdbId:12345,season:2},selection:{hosts:['terabytez.org']}}},current)).toBe(true);
    expect(sameRemoteFollowChain({draft:{show:{tmdbId:12345,season:3},selection:{hosts:['terabytez.org']}}},current)).toBe(false);
  });

  it('distinguishes source and quality identities when they are available',()=>{
    const outbox={draft:{show:{tmdbId:12345,season:2},selection:{hosts:['terabytez.org'],versions:[{quality:'1080p',sourceId:'source-a',sourceVariantKey:'release-one'}]},sources:[{sourceId:'source-a'}]}};
    expect(sameRemoteFollowChain(outbox,{tmdbId:12345,season:2,hosts:['terabytez.org'],qualities:['1080p'],sourceVersions:[{sourceId:'source-a',sourceVariantKey:'release-one'}]})).toBe(true);
    expect(sameRemoteFollowChain(outbox,{tmdbId:12345,season:2,hosts:['terabytez.org'],qualities:['2160p','1080p'],sourceVersions:[{sourceId:'source-b',sourceVariantKey:'release-two'}]})).toBe(false);
  });

  it('does not merge two releases from the same article when their source variant keys differ',()=>{
    const outbox={draft:{show:{tmdbId:12345,season:2},selection:{hosts:['terabytez.org'],versions:[
      {quality:'1080p',sourceId:'shared-source',sourceVariantKey:'release-one'},
    ]}}};
    expect(sameRemoteFollowChain(outbox,{
      tmdbId:12345,season:2,hosts:['terabytez.org'],qualities:['1080p'],
      sourceVersions:[{sourceId:'shared-source',sourceVariantKey:'release-two'}],
    })).toBe(false);
  });
});
