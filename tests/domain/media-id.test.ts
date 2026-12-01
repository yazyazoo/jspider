import {describe,it,expect,vi} from 'vitest';
import {parseMediaIdentifier} from '../../src/domain/media-id';
import {searchTmdb} from '../../src/domain/tmdb';
const input={title:'',year:'',mediaKind:'movie' as const,imdbId:'',mode:'auto' as const};
describe('explicit media IDs',()=>{
 it.each(['tt28535715',' TT28535715 ','https://www.imdb.com/title/tt28535715/?ref_=x','https://www.imdb.com/it/title/tt28535715/'])('recognizes IMDb %s',value=>{
  expect(parseMediaIdentifier(value,'')).toEqual({source:'imdb',id:'tt28535715'});
 });
 it.each(['https://www.themoviedb.org/tv/12345-name?language=it','http://themoviedb.org/tv/12345'])('gets TMDB kind from %s',value=>{
  expect(parseMediaIdentifier(value,'movie')).toEqual({source:'tmdb',id:12345,mediaKind:'tv'});
 });
 it('uses the existing kind selector for bare TMDB numbers',()=>{
  expect(parseMediaIdentifier('12345','tv')).toEqual({source:'tmdb',id:12345,mediaKind:'tv'});
  expect(()=>parseMediaIdentifier('12345','')).toThrow(/Film|Serie TV/);
 });
 it.each(['','0','-42','1.2','abc','javascript:alert(1)','https://imdb.com.evil.test/title/tt1234567','https://user:pass@www.imdb.com/title/tt1234567','https://www.themoviedb.org/person/12345','9007199254740992'])('rejects invalid ID %s',value=>{
  expect(()=>parseMediaIdentifier(value,'movie')).toThrow();
 });
 it('resolves an IMDb series without title/year and overrides a stale Film selection',async()=>{
  const request=vi.fn(async(_path:string,_params:Record<string,unknown>)=>({tv_results:[{id:12,name:'Series',first_air_date:'2025-01-02',overview:'Trama'}]}));
  const result=await searchTmdb({...input,identifier:'tt1234567'},request);
  expect(result).toMatchObject({method:'imdb',candidates:[{id:12,title:'Series',year:'2025',mediaKind:'tv',imdbUrl:'https://www.imdb.com/title/tt1234567/'}]});
  expect(request.mock.calls[0]?.[0]).toBe('/find/tt1234567');
 });
 it('resolves a TMDB link and preserves external IMDb and genre IDs',async()=>{
  const request=vi.fn(async(_path:string,_params:Record<string,unknown>)=>({id:42,name:'Series',first_air_date:'2024-01-01',overview:'Trama',genres:[{id:18,name:'Drama'}],external_ids:{imdb_id:'tt1234567'}}));
  const result=await searchTmdb({...input,title:'Stale',year:'oops',identifier:'https://www.themoviedb.org/tv/42-title'},request);
  expect(result).toMatchObject({method:'tmdb',candidates:[{id:42,title:'Series',year:'2024',mediaKind:'tv',genreIds:[18],imdbUrl:'https://www.imdb.com/title/tt1234567/'}]});
  expect(request.mock.calls[0]?.[0]).toBe('/tv/42');
 });
 it('does not silently use a stale title when an explicit ID is absent on TMDB',async()=>{
  const request=vi.fn(async(_path:string,_params:Record<string,unknown>)=>({movie_results:[],tv_results:[]}));
  await expect(searchTmdb({...input,title:'Other',identifier:'tt1234567'},request)).rejects.toThrow(/trovat/);
  expect(request).toHaveBeenCalledTimes(1);
 });
 it('rejects ambiguous IMDb records rather than selecting the first result',async()=>{
  await expect(searchTmdb({...input,identifier:'tt1234567'},async()=>({movie_results:[{id:1,title:'Film'}],tv_results:[{id:2,name:'Show'}]}))).rejects.toThrow(/ambigu|corrispondenz/i);
 });
 it('keeps the normal English-overview fallback for an explicit ID',async()=>{
  const request=vi.fn(async(path:string,params:Record<string,unknown>)=>path.startsWith('/find/')
   ?{movie_results:[{id:42,title:'Film',release_date:'2026-01-01',overview:''}]}
   :{overview:'English overview'});
  const result=await searchTmdb({...input,identifier:'tt1234567'},request);
  expect(result.candidates[0]?.overview).toBe('English overview');
  expect(request).toHaveBeenLastCalledWith('/movie/42',{language:'en-US'});
 });
 it('rejects malformed or mismatched TMDB details',async()=>{
  await expect(searchTmdb({...input,identifier:'42'},async()=>({id:99,title:'Wrong'}))).rejects.toThrow();
 });
});
