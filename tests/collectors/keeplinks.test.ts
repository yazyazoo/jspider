// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { normalizeKeeplinksUrl, readKeeplinksLinks } from '../../src/collectors/keeplinks/protocol';

const url = 'https://www.keeplinks.org/p3/a9ps9cd2v242z';
const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('Keeplinks native page reader', () => {
  it('normalizes only supported container URLs', () => {
    expect(normalizeKeeplinksUrl(url)).toBe(url);
    expect(normalizeKeeplinksUrl('https://keeplinks.org/p3/a9ps9cd2v242z')).toBe(url);
    expect(normalizeKeeplinksUrl('https://evil.example/p3/a9ps9cd2v242z')).toBeNull();
  });

  it('reads and deduplicates supported archives from the unlocked page', () => {
    const page = doc('<div class="livelbl"><a href="https://filestore.me/abcdefghijkl/Film.rar">File</a></div>'
      + '<textarea class="link_textarea">https://filestore.me/abcdefghijkl/Film.rar\n'
      + 'https://terabytez.org/123456789abc/Film.rar\nhttps://evil.example/file.rar</textarea>');
    expect(readKeeplinksLinks(page)).toEqual([
      'https://filestore.me/abcdefghijkl/Film.rar',
      'https://terabytez.org/123456789abc/Film.rar',
    ]);
  });

  it('returns no links while the native challenge is still visible', () => {
    expect(readKeeplinksLinks(doc('<form id="frmprotect"><input name="captcha_cool"></form>'))).toEqual([]);
  });
});
