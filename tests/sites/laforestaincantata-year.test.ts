// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { laForestaAdapter } from '../../src/sites/laforestaincantata/article';

const sourceUrl = 'https://laforestaincantata.me/index.php?newsid=504242';
const link = 'https://terabytez.org/abcdefghijkl/silent-night.S01E01.part1.rar';
const page = (title: string) => new DOMParser().parseFromString(
  '<meta property="og:title" content="' + title + '"><div id="full-story"><textarea>' + link + '</textarea></div>',
  'text/html',
);
afterEach(() => vi.unstubAllGlobals());

describe('Foresta years with spaces inside parentheses', () => {
  it.each([
    ['Silent Night - Stagione 1 ( 2026) WEB-DL 1080p', 'tv'],
    ['Silent Night - Stagione 1 (\u00a02026\u00a0) WEB-DL 1080p', 'tv'],
    ['Silent Night ( 2026 ) WEB-DL 1080p', 'movie'],
  ])('reads the identity from %s', (title, mediaKind) => {
    expect(laForestaAdapter.readPage(page(title), sourceUrl)).toMatchObject({
      title: 'Silent Night', year: '2026', mediaKind,
    });
  });

  it('confirms an unlocked article after a reread without posting another thanks', async () => {
    const document = page('Silent Night - Stagione 1 ( 2026) WEB-DL 1080p');
    const fresh = page('Silent Night - Stagione 1 (2026) WEB-DL 1080p');
    const fetcher = vi.fn(async () => new Response(fresh.documentElement.outerHTML));
    vi.stubGlobal('fetch', fetcher);
    const key = laForestaAdapter.readPage(document, sourceUrl).variants[0]!.key;

    const result = await laForestaAdapter.thankSelected!(document, sourceUrl, [key]);

    expect(result.thanks).toMatchObject({ thanked: [], already: [key], failed: [] });
    expect(result.context).toMatchObject({ title: 'Silent Night', year: '2026', mediaKind: 'tv' });
    expect(result.context.variants[0]).toMatchObject({ links: [link], season: 1, linksLoaded: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]).toEqual([sourceUrl, expect.objectContaining({ method: 'GET' })]);
  });
});
