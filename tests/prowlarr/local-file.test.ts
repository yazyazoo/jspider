import {afterEach,expect,it,vi} from 'vitest';
import {ProwlarrClient} from '../../src/prowlarr/client';
const base='https://prowlarr.example/base';
const path='/base/3/download?link=opaque&file=Alien';
const torrent='d4:infod4:name5:Alienee';
afterEach(()=>vi.useRealTimers());
it('retains only same-server download proxy paths, without API keys or external URLs',async()=>{
 const client=new ProwlarrClient(base,'secret-key',async()=>new Response(JSON.stringify([
  {title:'Alien',guid:'g',indexerId:3,protocol:'torrent',downloadUrl:base+'/3/download?apikey=secret-key&link=opaque&file=Alien'},
  {title:'External',downloadUrl:'https://tracker.example/download'},
  {title:'Invalid route',downloadUrl:base+'/api/v1/config'},
  {title:'Magnet',magnetUrl:'magnet:?xt=abc'},
  {title:'Usenet',protocol:'usenet',downloadUrl:base+'/3/download?link=nzb'},
 ])));
 const found=await client.search({title:'Alien',year:'',mediaKind:'movie'});
 expect(found[0]!.downloadPath).toBe(path);expect(found[0]).not.toHaveProperty('downloadUrl');
 for(const row of found.slice(1))expect(row.downloadPath).toBeUndefined();
});
it('gets the torrent from Prowlarr without posting a client submission',async()=>{
 let captured:Request|undefined;const client=new ProwlarrClient(base,'secret-key',async request=>{captured=request;return new Response(torrent,{headers:{'Content-Type':'application/x-bittorrent'}});});
 const blob=await client.downloadFile(path);expect(await blob.text()).toBe(torrent);
 expect(captured!.method).toBe('GET');expect(captured!.url).toBe(base+'/3/download?link=opaque&file=Alien');
 expect(captured!.headers.get('X-Api-Key')).toBe('secret-key');expect(captured!.redirect).toBe('error');
});
it('rejects external paths and invalid payloads rather than saving HTML as a torrent',async()=>{
 const client=new ProwlarrClient(base,'key',async()=>new Response('<html>login</html>'));
 await expect(client.downloadFile('https://tracker.example/file')).rejects.toThrow('non disponibile');
 await expect(client.downloadFile(path)).rejects.toThrow('torrent valido');
});
it.each([401,403,404,500])('reports local download HTTP %s without exposing server content',async status=>{
 const client=new ProwlarrClient(base,'secret-key',async()=>new Response('secret-key',{status}));
 const pending=client.downloadFile(path);await expect(pending).rejects.toThrow(status===401||status===403?'API key':'HTTP '+status);await expect(pending).rejects.not.toThrow('secret-key');
});
