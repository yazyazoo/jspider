// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readEncryptedPageLinks } from '../../src/collectors/filecrypt/links';
import { normalizeFilecryptUrl, sameFilecryptContainer } from '../../src/collectors/filecrypt/protocol';
const url='https://filecrypt.cc/Container/638BC8E0AE.html';
const doc=(html:string)=>new DOMParser().parseFromString(html,'text/html');
describe('Filecrypt page data',()=>{
  it('accepts only known container origins and strips verification query parameters',()=>{
    expect(normalizeFilecryptUrl(url+'?__cf_chl_tk=opaque#x')).toBe(url);
    for(const invalid of ['http://filecrypt.cc/Container/638BC8E0AE.html','https://filecrypt.cc/Link/638BC8E0AE.html',
      'https://evil.filecrypt.cc/Container/638BC8E0AE.html','https://user:pass@filecrypt.cc/Container/638BC8E0AE.html']){
      expect(normalizeFilecryptUrl(invalid)).toBeNull();
    }
    expect(sameFilecryptContainer(url,url.replace('filecrypt.cc','filecrypt.to'))).toBe(true);
    expect(sameFilecryptContainer(url,url.replace('638BC8E0AE','AAAAAAAAAA'))).toBe(false);
  });
  it('reads static form literals without running its handler',()=>{
    const data={keyHex:'00112233445566778899aabbccddeeff',data:'QUJDREVGR0hJSktMTU5PUA=='};
    const page=doc(`<form onsubmit="evil(); CNLPOP('638BC8E0AE','${data.keyHex}','${data.data}','Title')"><button id="cnl_btn"></button></form>`);
    expect(readEncryptedPageLinks(page)).toEqual(data);
    expect('evil' in window).toBe(false);
  });
  it('does not treat a protected page as an unlocked page',()=>{
    expect(readEncryptedPageLinks(doc('<form id="cform"><div class="cutcaptcha"></div></form>'))).toBeNull();
  });
  it('rejects a dynamic handler rather than executing it',()=>{
    expect(()=>readEncryptedPageLinks(doc('<form onsubmit="CNLPOP(id, getKey(), getData())"><button id="cnl_btn"></button></form>'))).toThrow('non riconosciuto');
  });
});
