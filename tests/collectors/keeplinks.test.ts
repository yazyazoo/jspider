// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { KeeplinksAgent } from '../../src/collectors/keeplinks/agent';
import { normalizeKeeplinksUrl, readKeeplinksLinks } from '../../src/collectors/keeplinks/protocol';

const url = 'https://www.keeplinks.org/p3/a9ps9cd2v242z';
const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const form = '<form id="frmprotect" method="post"><input name="hiddenaction" value="opaque"><input name="captcha_cool"><img id="captcha" src="/coolcaptcha/captcha.php"></form>';
const unlocked = '<div class="livelbl"><a href="https://filestore.me/abcdefghijkl">File</a></div><textarea class="link_textarea">https://filestore.me/abcdefghijkl\nhttps://terabytez.org/123456789abc\nhttps://evil.example/file.rar</textarea>';
const modernLinks = [
  'https://filestore.me/abcdefghijkl/Sample.part01.rar',
  'https://filestore.me/mnopqrstuvwx/Sample.part01.rev',
  'https://terabytez.org/123456789abc/Sample.part01.rar',
];
const modernUnlocked = '<div class="about_box"><div class="lcf"><div class="lcf-lb">'
  + [...modernLinks, modernLinks[0], 'https://evil.example/Sample.part01.rar'].map((href,index) =>
    '<div class="lcf-l"><span class="lcf-n">'+(index+1)+'.</span><a href="'+href+'" target="_blank" rel="nofollow noopener">'+href+'</a></div>').join('')
  + '</div></div></div>'
  + '<div class="lcf-l"><a href="https://filestore.me/zzzzzzzzzzzz/Advertisement.part01.rar">Outside container</a></div>';

const html = (body: string) => ({ ok: true, text: async () => body }) as Response;
const image = () => ({ ok: true, blob: async () => new Blob(['image'], { type: 'image/png' }) }) as Response;

describe('Keeplinks manual resolver', () => {
  it('keeps the browser fetch receiver for Proceed, image refresh and code submission', async () => {
    const replies = [html(form), image(), image(), html(unlocked)];
    const methods: string[] = [];
    vi.stubGlobal('fetch', function (this: unknown, _target: RequestInfo | URL, init?: RequestInit) {
      if (this !== globalThis) throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
      methods.push(init?.method ?? 'GET');
      return Promise.resolve(replies.shift()!);
    });
    try {
      const initial = doc('<form id="frmprotect" method="post"><input name="showpageval" value="1"></form>');
      const agent = new KeeplinksAgent(url, initial);
      expect(await agent.run('prepare')).toMatchObject({state:'captcha'});
      expect(await agent.run('refresh')).toMatchObject({state:'captcha'});
      expect(await agent.run('submit','jointed')).toMatchObject({state:'ready'});
      expect(methods).toEqual(['POST','GET','GET','POST']);
    } finally { vi.unstubAllGlobals(); }
  });

  it('handles a browser opaque POST redirect by reading only the known container URL', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce({ok:false,status:0,type:'opaqueredirect'})
      .mockResolvedValueOnce(html(unlocked));
    const initial = doc('<form id="frmprotect" method="post"><input name="showpageval" value="1"></form>');
    expect(await new KeeplinksAgent(url, initial, fetcher).run('prepare')).toMatchObject({state:'ready'});
    expect(fetcher.mock.calls[0]![1]).toMatchObject({method:'POST',redirect:'manual'});
    expect(fetcher.mock.calls[1]![0]).toBe(url);
    expect(fetcher.mock.calls[1]![1]).toMatchObject({method:'GET',credentials:'include',redirect:'error'});
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('verifies a lost POST response with GET and never resubmits the form automatically', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(html(unlocked));
    const initial = doc('<form id="frmprotect" method="post"><input name="showpageval" value="1"></form>');
    expect(await new KeeplinksAgent(url,initial,fetcher).run('prepare')).toMatchObject({state:'ready'});
    expect(fetcher.mock.calls.filter(call=>call[1].method==='POST')).toHaveLength(1);
    expect(fetcher.mock.calls[1]![0]).toBe(url);
  });

  it('keeps a failed POST as an error if verification still shows Proceed', async () => {
    const proceed='<form id="frmprotect" method="post"><input name="showpageval" value="1"></form>';
    const fetcher=vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(html(proceed));
    await expect(new KeeplinksAgent(url,doc(proceed),fetcher).run('prepare')).rejects.toThrow('Proceed: Failed to fetch');
    expect(fetcher.mock.calls.filter(call=>call[1].method==='POST')).toHaveLength(1);
  });

  it('identifies an image network failure separately from a form failure', async () => {
    const fetcher=vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(new KeeplinksAgent(url,doc(form),fetcher).run('prepare')).rejects.toThrow('Immagine CAPTCHA: Failed to fetch');
  });

  it('accepts only exact HTTPS container routes and normalizes the origin', () => {
    expect(normalizeKeeplinksUrl(url)).toBe(url);
    expect(normalizeKeeplinksUrl(url.replace('www.', ''))).toBe(url);
    for (const value of ['http://www.keeplinks.org/p3/abcdef', url + '?action=delete',
      'https://user:pass@www.keeplinks.org/p3/abcdef', 'https://evil.keeplinks.org/p3/abcdef',
      'https://www.keeplinks.org/login', url + '#x']) expect(normalizeKeeplinksUrl(value)).toBeNull();
  });

  it('deduplicates plain archive links and ignores unrelated sites', () => {
    expect(readKeeplinksLinks(doc(unlocked))).toEqual(['https://filestore.me/abcdefghijkl', 'https://terabytez.org/123456789abc']);
  });

  it('reads the new lcf landing list and ignores supported-host links outside its result box', () => {
    expect(readKeeplinksLinks(doc(modernUnlocked))).toEqual(modernLinks);
  });

  it('recognizes the new already unlocked landing without looking for a protection form', async () => {
    const fetcher = vi.fn();
    expect(await new KeeplinksAgent(url,doc(modernUnlocked),fetcher).run('prepare'))
      .toEqual({state:'ready',links:modernLinks});
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('extracts the new landing after manual code submission without another POST or script execution', async () => {
    const fetcher=vi.fn().mockResolvedValue(html(modernUnlocked+'<script>window.injected = true</script>'));
    expect(await new KeeplinksAgent(url,doc(form),fetcher).run('submit','manual-code'))
      .toEqual({state:'ready',links:modernLinks});
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]![1]).toMatchObject({method:'POST',redirect:'manual'});
    expect('injected' in window).toBe(false);
  });

  it('returns already unlocked links without requests', async () => {
    const fetcher = vi.fn();
    expect(await new KeeplinksAgent(url, doc(unlocked), fetcher).run('prepare')).toMatchObject({ state: 'ready' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('submits Proceed once, then reads the image in the same session without executing scripts', async () => {
    const original = doc('<form id="frmprotect" method="post"><input name="showpageval" value="1"></form>');
    const before = original.body.innerHTML;
    const fetcher = vi.fn().mockResolvedValueOnce(html(form + '<script>window.injected = true</script>')).mockResolvedValueOnce(image());
    const result = await new KeeplinksAgent(url, original, fetcher).run('prepare');
    expect(result).toMatchObject({ state: 'captcha', image: expect.stringContaining('data:image/png;base64,') });
    expect(fetcher.mock.calls[0]![1]).toMatchObject({ method: 'POST', credentials: 'include', redirect: 'manual' });
    expect((fetcher.mock.calls[0]![1].body as FormData).get('showpageval')).toBe('1');
    expect(fetcher.mock.calls[1]![0]).toContain('/coolcaptcha/captcha.php?jspider=');
    expect(fetcher.mock.calls[1]![1]).toMatchObject({ credentials: 'include' });
    expect(original.body.innerHTML).toBe(before);
    expect('injected' in window).toBe(false);
  });

  it('sends only the manually entered code and existing form fields, then returns links', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(image()).mockResolvedValueOnce(html(unlocked));
    const agent = new KeeplinksAgent(url, doc(form), fetcher);
    await agent.run('prepare');
    expect(await agent.run('submit', ' jointed ')).toMatchObject({ state: 'ready', links: expect.any(Array) });
    const [target, options] = fetcher.mock.calls[1]!;
    expect(target).toBe(url);
    expect(options.method).toBe('POST');
    expect((options.body as FormData).get('captcha_cool')).toBe('jointed');
    expect((options.body as FormData).get('hiddenaction')).toBe('opaque');
  });

  it('refreshes only the image and rejects a code without a user value', async () => {
    const fetcher = vi.fn().mockResolvedValue(image());
    const agent = new KeeplinksAgent(url, doc(form), fetcher);
    await agent.run('prepare');
    await agent.run('refresh');
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls.every(call => call[1].method !== 'POST')).toBe(true);
    expect(fetcher.mock.calls[0]![0]).not.toBe(fetcher.mock.calls[1]![0]);
    await expect(agent.run('submit', '')).rejects.toThrow('Inserisci');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('a rejected code yields a fresh image and no guessed links', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(html(form)).mockResolvedValueOnce(image());
    const result = await new KeeplinksAgent(url, doc(form), fetcher).run('submit', 'wrong');
    expect(result).toMatchObject({ state: 'captcha', message: expect.stringContaining('non accettato') });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('refuses external form actions and external CAPTCHA URLs before requests', async () => {
    const fetcher = vi.fn();
    await expect(new KeeplinksAgent(url, doc(form.replace('method="post"', 'method="post" action="https://evil.example"')), fetcher)
      .run('submit', 'code')).rejects.toThrow('Modulo');
    await expect(new KeeplinksAgent(url, doc(form.replace('src="/coolcaptcha', 'src="https://evil.example/coolcaptcha')), fetcher)
      .run('prepare')).rejects.toThrow('protezione');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('preserves network errors and rejects non-image responses', async () => {
    await expect(new KeeplinksAgent(url, doc(form), vi.fn().mockRejectedValue(new Error('timeout'))).run('prepare')).rejects.toThrow('timeout');
    const fetcher = vi.fn().mockResolvedValue({ok: true, blob: async () => new Blob(['html'], {type:'text/html'})});
    await expect(new KeeplinksAgent(url, doc(form), fetcher).run('prepare')).rejects.toThrow('non valida');
  });
});
