// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderLinkAvailability } from '../../src/sidebar/link-availability';

describe('available version links', () => {
  it('counts distinct usable archive links per host', () => {
    const node = renderLinkAvailability(document, [
      'https://filestore.me/abcdefghijkl/film.part1.rar',
      'https://filestore.me/123456789abc/film.part1.rev',
      'https://filestore.me/abcdefghijkl/film.part1.rar',
      'https://terabytez.org/abcdefghijkl',
    ]);
    expect(node?.textContent).toBe('Link già disponibili · Filestore: 2 · Terabytez: 1');
  });

  it('does not mark container links, host homepages or invalid URLs as available archives', () => {
    expect(renderLinkAvailability(document, [
      'https://filecrypt.cc/Container/638BC8E0AE.html',
      'https://filestore.me/',
      'http://filestore.me/abcdefghijkl',
      'not a URL',
    ])).toBeNull();
  });
});
