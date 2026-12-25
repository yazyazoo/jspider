// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { normalizeKeepshieldUrl, readKeepshieldLinks } from '../../src/collectors/keepshield/protocol';

describe('KeepShield landing', () => {
  it('accepts only HTTPS safe URLs on KeepShield', () => {
    const url = 'https://www.keepshield.org/safe/1da28516';
    expect(normalizeKeepshieldUrl(url)).toBe(url);
    for (const invalid of [
      'http://www.keepshield.org/safe/1da28516',
      'https://www.keepshield.org.evil.test/safe/1da28516',
      'https://www.keepshield.org/pricing',
      url + '?next=https://ad.example/',
    ]) expect(normalizeKeepshieldUrl(invalid), invalid).toBeNull();
  });

  it('reads and deduplicates direct archive anchors without using the list button', () => {
    const page = new DOMParser().parseFromString(`
      <button id="toggle-list-view">Mostra come Lista</button>
      <a href="https://filestore.me/aaaaaaaaaaaa/Film.part01.rar">Film.part01.rar</a>
      <a href="https://filestore.me/aaaaaaaaaaaa/Film.part01.rar" title="Apri link">↗</a>
      <a href="https://terabytez.org/bbbbbbbbbbbb/Film.part01.rev">Film.part01.rev</a>
      <a href="https://ddownload.com/pricing">Sponsor</a>
      <a href="https://filestore.me/register">Create an account</a>
    `, 'text/html');
    let clicks = 0;
    page.addEventListener('click', () => { clicks++; });
    expect(readKeepshieldLinks(page)).toEqual([
      'https://filestore.me/aaaaaaaaaaaa/Film.part01.rar',
      'https://terabytez.org/bbbbbbbbbbbb/Film.part01.rev',
    ]);
    expect(clicks).toBe(0);
  });

  it('reports an empty landing rather than returning an ad as a link', () => {
    const page = new DOMParser().parseFromString('<a href="https://ddownload.com/pricing">Sponsor</a>', 'text/html');
    expect(() => readKeepshieldLinks(page)).toThrow(/KeepShield non contiene link/);
  });
});
