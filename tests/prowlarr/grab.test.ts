import {afterEach,expect,it,vi} from 'vitest';
import {ProwlarrClient} from '../../src/prowlarr/client';
const ref={guid:'release-guid',indexerId:3};
afterEach(()=>vi.useRealTimers());
it('posts only the cached release reference to the configured server with header authentication',async()=>{
 let captured:Request|undefined;
 const client=new ProwlarrClient('https://prowlarr.example/base/','test-secret',async request=>{captured=request;return new Response('{}');});
 await client.grab(ref);
 expect(captured!.url).toBe('https://prowlarr.example/base/api/v1/search');
 expect(captured!.method).toBe('POST');expect(captured!.headers.get('X-Api-Key')).toBe('test-secret');
 expect(await captured!.json()).toEqual({guid:'release-guid',indexerId:3});
});
it('does not contact the server for missing release identifiers',async()=>{
 let sent=false;const client=new ProwlarrClient('https://prowlarr.example','key',async()=>{sent=true;return new Response('{}');});
 for(const invalid of [{guid:'',indexerId:3},{guid:'x',indexerId:0},{guid:'x',indexerId:NaN}]) await expect(client.grab(invalid)).rejects.toThrow('identificativo');
 expect(sent).toBe(false);
});
it.each([[401,'API key'],[403,'API key'],[404,'Ripeti la ricerca'],[409,'rifiutato'],[500,'HTTP 500']])('reports HTTP %s without exposing response bodies',async(status,message)=>{
 const client=new ProwlarrClient('https://prowlarr.example','test-secret',async()=>new Response('test-secret',{status:Number(status)}));
 const result=client.grab(ref);await expect(result).rejects.toThrow(String(message));await expect(result).rejects.not.toThrow('test-secret');
});
it('reports uncertain network outcomes without retrying the submission',async()=>{
 let requests=0;const client=new ProwlarrClient('https://prowlarr.example','key',async()=>{requests++;throw Error('secret');});
 await expect(client.grab(ref)).rejects.toThrow('Esito non verificabile');expect(requests).toBe(1);
});
it('reports a timeout as uncertain because the client may already have accepted the release',async()=>{
 vi.useFakeTimers();const client=new ProwlarrClient('https://prowlarr.example','key',request=>new Promise((_,reject)=>request.signal.addEventListener('abort',()=>reject(Error('timeout')))),30);
 const result=expect(client.grab(ref)).rejects.toThrow('Esito non verificabile');await vi.advanceTimersByTimeAsync(31);await result;
});
it('retains grab references from search results without retaining download URLs',async()=>{
 const client=new ProwlarrClient('https://prowlarr.example','key',async()=>new Response(JSON.stringify([{title:'A',guid:'release-guid',indexerId:3,downloadUrl:'https://private/download'},{title:'B',guid:'x',indexerId:0}])));
 const rows=await client.search({title:'A',year:'',mediaKind:'movie'});
 expect(rows[0]!.grab).toEqual(ref);expect(rows[0]).not.toHaveProperty('downloadUrl');expect(rows[1]!.grab).toBeUndefined();
});
