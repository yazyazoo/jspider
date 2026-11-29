import { describe, expect, it } from 'vitest';
import { decryptPageLinks } from '../../src/collectors/filecrypt/links';
const links=['https://filestore.me/abcdefghijkl/film.part1.rar','https://filestore.me/123456789abc/film.part1.rev'];
async function payload(values:string[]) {
  const keyHex='00112233445566778899aabbccddeeff';
  const keyBytes=Uint8Array.from(keyHex.match(/../g)!,value=>parseInt(value,16));
  const key=await crypto.subtle.importKey('raw',keyBytes,'AES-CBC',false,['encrypt']);
  const input=new TextEncoder().encode(values.join('\r\n')+'\r\n');
  const padded=new Uint8Array(Math.ceil(input.length/16)*16);padded.set(input);
  const bytes=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv:keyBytes},key,padded)).slice(0,-16);
  return {keyHex,data:btoa(String.fromCharCode(...bytes))};
}
describe('Filecrypt local decryption',()=>{
  it('decodes zero-padded data locally and deduplicates direct links',async()=>{
    expect(await decryptPageLinks(await payload([...links,links[0]!]))).toEqual(links);
  });
  it('keeps supported hosts only and rejects data without supported archives',async()=>{
    expect(await decryptPageLinks(await payload([...links,'https://example.com/a.rar']))).toEqual(links);
    await expect(decryptPageLinks(await payload(['https://example.com/a.rar']))).rejects.toThrow('non contiene');
  });
  it('rejects malformed keys, base64 and block lengths',async()=>{
    await expect(decryptPageLinks({keyHex:'bad',data:'abcd'})).rejects.toThrow('non validi');
    await expect(decryptPageLinks({...await payload(links),data:'%%%invalid'})).rejects.toThrow('non validi');
    await expect(decryptPageLinks({...await payload(links),data:btoa('abc')})).rejects.toThrow('lunghezza');
  });
});
