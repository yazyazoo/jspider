import {afterEach,expect,it,vi} from 'vitest';
import {ProwlarrClient} from '../../src/prowlarr/client';
import {buildProwlarrQuery} from '../../src/prowlarr/query';
const query={title:'Alien',year:'1979',mediaKind:'movie' as const};
afterEach(()=>vi.useRealTimers());
it('builds editable text searches independently from the validated title',()=>{
 expect(buildProwlarrQuery(query)).toEqual({query:'Alien 1979',type:'search',category:2000});
 expect(buildProwlarrQuery({...query,queryText:"Ministro dell'Amore 2026"})).toEqual({query:"Ministro dell'Amore 2026",type:'search',category:2000});
 expect(buildProwlarrQuery({title:'Silo',year:'2023',mediaKind:'tv'}).query).toBe('Silo 2023');
 const shared={title:'Silo',year:'2023',mediaKind:'tv' as const,tmdbId:125988,season:1};
 expect(buildProwlarrQuery(shared)).toEqual({query:'Silo 2023 S01',type:'search',category:5000});
 expect(()=>buildProwlarrQuery({...query,title:'',year:''})).toThrow('titolo');
 expect(()=>buildProwlarrQuery({...query,year:'bad'})).toThrow('Anno');
});
it('builds explicit IMDb and TMDB searches with the correct Prowlarr search type',()=>{
 expect(buildProwlarrQuery({...query,mode:'imdb',imdbId:'tt0078748'})).toEqual({query:'{ImdbId:tt0078748}',type:'movie',category:2000});
 expect(buildProwlarrQuery({title:'Silo',year:'2023',mediaKind:'tv',season:2,mode:'tmdb',tmdbId:125988})).toEqual({query:'{TmdbId:125988}{Season:2}',type:'tvsearch',category:5000});
 expect(()=>buildProwlarrQuery({...query,mode:'imdb'})).toThrow('IMDb');
 expect(()=>buildProwlarrQuery({...query,mode:'tmdb'})).toThrow('TMDB');
});
it('uses GET and header authentication, preserves base paths and only returns display fields',async()=>{
 const fetcher=vi.fn(async(_request:Request)=>new Response(JSON.stringify([{title:'Alien 1080p',indexer:'One',size:123,seeders:3,publishDate:'2026-01-01T12:00:00Z',infoUrl:'https://tracker.example/item/1',downloadUrl:'https://private/download',fields:{secret:'hidden'}}])));
 const result=await new ProwlarrClient('https://prowlarr.example/base/','secret-key',fetcher).search(query);
 const request=fetcher.mock.calls[0]![0] as unknown as Request;
 expect(request.method).toBe('GET');expect(request.headers.get('X-Api-Key')).toBe('secret-key');
 expect(request.url).not.toContain('secret-key');expect(new URL(request.url).pathname).toBe('/base/api/v1/search');
 expect(new URL(request.url).searchParams.get('categories')).toBe('2000');
 expect(result).toHaveLength(1);expect(result[0]).toMatchObject({title:'Alien 1080p',indexer:'One',seeders:3});
 expect(result[0]).not.toHaveProperty('downloadUrl');expect(result[0]).not.toHaveProperty('fields');
});
it('accepts an empty result but rejects malformed JSON/records',async()=>{
 expect(await new ProwlarrClient('https://prowlarr.example','key',async()=>new Response('[]')).search(query)).toEqual([]);
 for(const body of ['{broken','{}','[{}]'])await expect(new ProwlarrClient('https://prowlarr.example','key',async()=>new Response(body)).search(query)).rejects.toThrow('risposta');
});
it.each([401,403,429,500])('reports HTTP %s without returning server bodies or secrets',async(status)=>{
 await expect(new ProwlarrClient('https://prowlarr.example','secret-key',async()=>new Response('secret-key',{status})).search(query)).rejects.toThrow(status===401||status===403?'API key':'HTTP '+status);
});
it('sanitizes network failures and unsafe result links',async()=>{
 await expect(new ProwlarrClient('https://prowlarr.example','secret-key',async()=>{throw Error('secret-key');}).search(query)).rejects.toThrow('raggiungibile');
 const result=await new ProwlarrClient('https://prowlarr.example','secret-key',async()=>new Response(JSON.stringify([{title:'A',indexer:'One',infoUrl:'javascript:alert(1)'},{title:'B',indexer:'One',infoUrl:'https://prowlarr.example/info?apikey=secret-key'}]))).search(query);
 expect(result.map(item=>item.infoUrl)).toEqual(['','']);
});
it('times out slow searches and accepts explicit cancellation',async()=>{
 vi.useFakeTimers();
 const fetcher=vi.fn((request:Request)=>new Promise<Response>((_,reject)=>{request.signal.addEventListener('abort',()=>reject(new DOMException('abort','AbortError'))); }));
 const pending=new ProwlarrClient('https://prowlarr.example','key',fetcher,50).search(query);
 const assertion=expect(pending).rejects.toThrow('tempo');await vi.advanceTimersByTimeAsync(51);await assertion;
 const cancel=new AbortController();const cancelled=new ProwlarrClient('https://prowlarr.example','key',fetcher).search(query,cancel.signal);
 const check=expect(cancelled).rejects.toMatchObject({name:'AbortError'});cancel.abort();await check;
});

it('adds ita only for the explicit Italian search and adds season only when explicitly supplied',()=>{
 const shared={title:'Silo',year:'2023',mediaKind:'tv' as const,season:3};
 expect(buildProwlarrQuery({...shared,italianOnly:true}).query).toBe('Silo 2023 S03 ita');
 expect(buildProwlarrQuery(shared).query).toBe('Silo 2023 S03');
 expect(buildProwlarrQuery({...query,italianOnly:true}).query).toBe('Alien 1979 ita');
 expect(buildProwlarrQuery({title:'Silo',year:'',mediaKind:'tv',italianOnly:true}).query).toBe('Silo ita');
 expect(buildProwlarrQuery({...query,mode:'imdb',imdbId:'tt0078748',italianOnly:true}).query).toBe('{ImdbId:tt0078748}');
});

it('filters an ID search to Italian release titles when requested',async()=>{
 const fetcher=vi.fn(async()=>new Response(JSON.stringify([
  {title:'Alien.1979.ITA.1080p',indexer:'One'},
  {title:'Alien.1979.ENG.1080p',indexer:'One'},
 ])));
 const result=await new ProwlarrClient('https://prowlarr.example','key',fetcher).search({...query,mode:'imdb',imdbId:'tt0078748',italianOnly:true});
 expect(result.map(item=>item.title)).toEqual(['Alien.1979.ITA.1080p']);
});
