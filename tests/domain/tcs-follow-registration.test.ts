import { describe, expect, it } from 'vitest';
import {
  buildTcsFollowRegistration,
  type TcsFollowRegistrationDraft,
} from '../../src/domain/tcs-follow-registration';

const draft: TcsFollowRegistrationDraft = {
  show: {tmdbId: 328853, title: 'Serie di esempio', year: 2026, season: 1},
  sources: [{
    sourceId: 'source-uhd', siteId: 'titanhd', articleUrl: 'https://titanhd.space/show',
    versions: [{sourceVariantKey: 'uhd', deliveryPaths: [{
      type: 'direct' as const,
      entryUrl: 'https://titanhd.space/show',
      lastUnlockedUrl: 'https://titanhd.space/show',
    }]}],
  }, {
    sourceId: 'source-fhd', siteId: 'hditaliabits', articleUrl: 'https://hditaliabits.online/show',
    versions: [{sourceVariantKey: 'fhd', deliveryPaths: [{
      type: 'controlc' as const,
      entryUrl: 'https://controlc.com/one',
      lastUnlockedUrl: 'https://controlc.com/one',
    }]}],
  }],
  selection: {
    hosts: ['terabytez.org'],
    versions: [
      {key: 'uhd', sourceId: 'source-uhd', sourceVariantKey: 'uhd', quality: '2160p' as const,
        videoCodec: 'HEVC/H.265' as const, packageName: 'Serie S01 UHD'},
      {key: 'fhd', sourceId: 'source-fhd', sourceVariantKey: 'fhd', quality: '1080p' as const,
        videoCodec: 'AVC/H.264' as const, packageName: 'Serie S01 FHD'},
    ],
  },
  submittedEpisodes: [1, 2],
  submittedLinks: ['https://terabytez.org/show/e01.part1.rar'],
};

describe('simple TCS Follow registration', () => {
  it('builds the one post-Start JSON with two separate quality versions', () => {
    expect(buildTcsFollowRegistration({
      draft, workflowId: '4469927', startedAt: '2026-12-05T12:00:01.000Z', collaborator: '@operator',
    })).toEqual({
      schemaVersion: 1,
      tmdbId: 328853,
      seasonNumber: 1,
      title: 'Serie di esempio',
      year: 2026,
      collaborator: '@operator',
      rootWorkflowId: '4469927',
      submittedEpisodes: [1, 2],
      selectedQualities: ['2160p', '1080p'],
      hosts: ['terabytez.org'],
      versions: [
        {quality: '2160p', videoCodec: 'HEVC/H.265', packageName: 'Serie S01 UHD', siteId: 'titanhd', sourceVariantKey: 'uhd',
          articleUrl: 'https://titanhd.space/show', landingUrl: 'https://titanhd.space/show',
          deliveryPath: {type: 'direct', entryUrl: 'https://titanhd.space/show',
            lastUnlockedUrl: 'https://titanhd.space/show'}},
        {quality: '1080p', videoCodec: 'AVC/H.264', packageName: 'Serie S01 FHD', siteId: 'hditaliabits', sourceVariantKey: 'fhd',
          articleUrl: 'https://hditaliabits.online/show', landingUrl: 'https://controlc.com/one',
          deliveryPath: {type: 'controlc', entryUrl: 'https://controlc.com/one',
            lastUnlockedUrl: 'https://controlc.com/one'}},
      ],
      rarLinks: ['https://terabytez.org/show/e01.part1.rar'],
      startedAt: '2026-12-05T12:00:01.000Z',
    });
  });
});
