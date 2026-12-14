// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { normalizeControlcUrl, readControlcLinks } from '../../src/collectors/controlc/protocol';

const url = 'https://controlc.com/ipv9jl71';
const documentFrom = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('ControlC public container', () => {
  it('accepts only canonical public paste URLs', () => {
    expect(normalizeControlcUrl(url)).toBe(url);
    for (const invalid of [
      'http://controlc.com/ipv9jl71',
      'https://www.controlc.com/ipv9jl71',
      'https://evil.controlc.com/ipv9jl71',
      'https://user:pass@controlc.com/ipv9jl71',
      'https://controlc.com:443/ipv9jl71',
      url + '?download=1',
      url + '#paste',
      'https://controlc.com/login',
      'https://controlc.com/short',
    ]) expect(normalizeControlcUrl(invalid), invalid).toBeNull();
  });

  it('reads supported archives only from the paste body', () => {
    const document = documentFrom(`
      <meta name="description" content="https://filestore.me/metadata0000/ignored.part01.rar">
      <a href="https://terabytez.org/navigation0/ignored.part01.rar">navigation</a>
      <div class="paste-content">
        https://filestore.me/k103lqid5ic0/movie.part01.rar<br>
        https://filestore.me/jmayfoqcb8np/movie.part01.rev<br>
        https://terabytez.org/cmmuupyepp6q/movie.part01.rar<br>
        https://example.test/not-an-archive.rar
      </div>`);

    expect(readControlcLinks(document)).toEqual([
      'https://filestore.me/k103lqid5ic0/movie.part01.rar',
      'https://filestore.me/jmayfoqcb8np/movie.part01.rev',
      'https://terabytez.org/cmmuupyepp6q/movie.part01.rar',
    ]);
  });

  it('rejects a page without supported archives in the paste body', () => {
    const document = documentFrom('<div class="paste-content">No supported links</div>');
    expect(() => readControlcLinks(document)).toThrow('ControlC non contiene link diretti Filestore o Terabytez supportati.');
    expect(() => readControlcLinks(documentFrom('<p>Missing paste</p>'))).toThrow('Pagina ControlC non riconosciuta.');
  });
});
