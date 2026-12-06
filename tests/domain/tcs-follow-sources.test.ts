import { describe, expect, it } from 'vitest';
import {
  createFollowSources,
  type FollowSourceSelection,
} from '../../src/domain/tcs-follow-sources';

const capabilities = {
  sites: [
    { siteId: 'titanhd', deliveryTypes: ['direct'] },
    { siteId: 'hditaliabits', deliveryTypes: ['keeplinks', 'filecrypt'] },
  ],
} as const;

function selection(overrides: Partial<FollowSourceSelection> = {}): FollowSourceSelection {
  const articleUrl = 'https://titanhd.space/article/4k';
  return {
    key: 'global:uhd',
    siteId: 'titanhd',
    articleUrl,
    sourceVariantKey: 'titanhd:123:2160p',
    quality: '2160p',
    deliveryPath: { type: 'direct', entryUrl: articleUrl, lastUnlockedUrl: articleUrl },
    ...overrides,
  };
}

describe('TCS Follow source provenance', () => {
  it('normalizes a direct article and hashes the canonical source identity', async () => {
    const sources = await createFollowSources([
      selection({ articleUrl: 'HTTPS://TITANHD.SPACE:443/article/4k#links', deliveryPath: {
        type: 'direct',
        entryUrl: 'https://titanhd.space/article/4k',
        lastUnlockedUrl: 'https://titanhd.space/article/4k#links',
      } }),
    ], capabilities);

    expect(sources).toEqual([{
      sourceId: 'c98955431f5a395b04eee5d88a1794f230ac62e2fb2682aa38ec7b253432594e',
      siteId: 'titanhd',
      articleUrl: 'https://titanhd.space/article/4k',
      versions: [{
        sourceVariantKey: 'titanhd:123:2160p',
        deliveryPaths: [{
          type: 'direct',
          entryUrl: 'https://titanhd.space/article/4k',
          lastUnlockedUrl: 'https://titanhd.space/article/4k',
        }],
      }],
    }]);
  });

  it('keeps 2160p and 1080p articles as two sources in one payload', async () => {
    const sources = await createFollowSources([
      selection(),
      selection({
        key: 'global:hd',
        siteId: 'hditaliabits',
        articleUrl: 'https://hditaliabits.online/post/123',
        sourceVariantKey: 'hditaliabits:456:1080p',
        quality: '1080p',
        deliveryPath: {
          type: 'keeplinks',
          entryUrl: 'https://www.keeplinks.org/p3/a9ps9cd2v242z',
          lastUnlockedUrl: 'https://www.keeplinks.org/p3/a9ps9cd2v242z#links',
        },
      }),
    ], capabilities);

    expect(sources).toHaveLength(2);
    expect(sources.map(source => source.siteId).sort()).toEqual(['hditaliabits', 'titanhd']);
    expect(sources.find(source => source.siteId === 'hditaliabits')).toMatchObject({
      sourceId: 'be77a15168d76c3c6b43c6ef2dbe3ce7936218b1a5338f28190c7f2144aa62aa',
      versions: [{
        sourceVariantKey: 'hditaliabits:456:1080p',
        deliveryPaths: [{type: 'keeplinks'}],
      }],
    });
  });

  it('fails closed for unsupported delivery pairs, invalid qualities and ambiguous versions', async () => {
    await expect(createFollowSources([
      selection({deliveryPath: {
        type: 'filecrypt',
        entryUrl: 'https://filecrypt.cc/Container/638BC8E0AE.html',
        lastUnlockedUrl: 'https://filecrypt.cc/Container/638BC8E0AE.html',
      }}),
    ], capabilities)).rejects.toThrow(/compatibile/);
    await expect(createFollowSources([
      selection({quality: '720p' as '1080p'}),
    ], capabilities)).rejects.toThrow(/Qualità/);
    await expect(createFollowSources([
      selection(), selection({key: 'duplicate'}),
    ], capabilities)).rejects.toThrow(/duplicata/);
  });
});
