import {afterEach,expect,it,vi} from 'vitest';
import {AmuleClient,normalizeAmuleBaseUrl} from '../../src/amule/client';
import {buildAmuleQuery} from '../../src/amule/query';
const input={title:'Alien',year:'1979',mediaKind:'movie' as const};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
afterEach(()=>vi.useRealTimers());
it('builds title/year/season and one-shot ITA queries on all networks',()=>{
 expect(buildAmuleQuery(input)).toEqual({query:'Alien 1979',type:'all'});
 expect(buildAmuleQuery({...input,queryText:'Alien Director Cut'}).query).toBe('Alien Director Cut');
 expect(buildAmuleQuery({...input,italianOnly:true}).query).toBe('Alien 1979 ita');
 expect(buildAmuleQuery({title:'Silo',year:'',mediaKind:'tv',season:2}).query).toBe('Silo S02');
 expect(buildAmuleQuery(input).query).toBe('Alien 1979');
 expect(()=>buildAmuleQuery({...input,title:''})).toThrow('titolo');
 expect(()=>buildAmuleQuery({...input,year:'bad'})).toThrow('Anno');
 expect(()=>buildAmuleQuery({...input,season:0})).toThrow('Stagione');
});
it('keeps subpaths and rejects credentials/query strings in the base URL',()=>{
 expect(new AmuleClient('https://amule.example/base/','password').webUiUrl).toBe('https://amule.example/base/#/search');
 for(const url of ['javascript:alert(1)','https://user:pass@amule.example','https://amule.example/?token=x','http://remote.example']) expect(()=>normalizeAmuleBaseUrl(url)).toThrow('URL');
 expect(normalizeAmuleBaseUrl('http://localhost:4713/')).toBe('http://localhost:4713');
});
it('sets the native UI cookie and refreshes it on every explicit opening, without storing a Bearer token',async()=>{
 const requests:Request[]=[];const fetcher=vi.fn(async(request:Request)=>{requests.push(request);return reply({role:'admin'});});
 const c=new AmuleClient('https://amule.example/base','  password  ',fetcher);
 await c.connect();await c.connect();expect(requests).toHaveLength(2);
 for(const request of requests){
  expect(request.url).toBe('https://amule.example/base/api/v1/auth/login');expect(await request.json()).toEqual({password:'  password  '});
  expect(request.credentials).toBe('include');expect(request.redirect).toBe('error');expect(request.headers.has('Authorization')).toBe(false);
 }
 expect(c.webUiUrl).not.toContain('password');
});
it.each([401,403,429,500])('reports login HTTP %s without exposing bodies or retrying',async(status)=>{
 const fetcher=vi.fn(async()=>reply({error:{message:'private-password'}},status));
 await expect(new AmuleClient('https://amule.example','private-password',fetcher).connect()).rejects.toThrow(status===401||status===403?'Password':status===429?'attendi':'HTTP '+status);
 expect(fetcher).toHaveBeenCalledOnce();
});
it('rejects malformed, guest and missing-session responses',async()=>{
 for(const body of [{role:'guest'},{},{role:12},null])await expect(new AmuleClient('https://amule.example','password',async()=>reply(body)).connect()).rejects.toThrow();
 await expect(new AmuleClient('https://amule.example','password',async()=>new Response('{bad')).connect()).rejects.toThrow('risposta');
});
it('times out login, supports disposal and sanitizes network errors',async()=>{
 vi.useFakeTimers();const fetcher=(request:Request)=>new Promise<Response>((_,reject)=>{request.signal.addEventListener('abort',()=>reject(new DOMException('abort','AbortError')));});
 const pending=new AmuleClient('https://amule.example','password',fetcher,50).connect();const check=expect(pending).rejects.toThrow('scaduto');await vi.advanceTimersByTimeAsync(51);await check;
 const cancel=new AbortController();const cancelled=new AmuleClient('https://amule.example','password',fetcher).connect(cancel.signal);const aborted=expect(cancelled).rejects.toMatchObject({name:'AbortError'});cancel.abort();await aborted;
 await expect(new AmuleClient('https://amule.example','secret',async()=>{throw Error('secret');}).connect()).rejects.toThrow('raggiungibile');
});
