import { describe, expect, it, vi } from 'vitest';
import { TmdbGenreCatalog, withTmdbGenres } from '../../src/background/tmdb-genres';
import type { TmdbSearchResult } from '../../src/domain/tmdb';
describe('TMDB genre catalogs',()=>{
 it('loads translated catalogs once per media kind, including concurrent requests',async()=>{
  const api=vi.fn(async(path:string,params:Record<string,unknown>)=>{
   expect(params).toEqual({language:'it-IT'});
   return {genres:path.includes('/movie/')?[{id:28,name:'Azione'},{id:35,name:'Commedia'}]:[{id:10765,name:'Sci-Fi & Fantasy'}]};
  });
  const catalogs=new TmdbGenreCatalog();
  const [a,b]=await Promise.all([catalogs.load('movie',api),catalogs.load('movie',api)]);
  expect(a).toEqual(b);expect(a.get(28)).toBe('Azione');expect(api).toHaveBeenCalledTimes(1);
  await catalogs.load('movie',api);expect(api).toHaveBeenCalledTimes(1);
  expect((await catalogs.load('tv',api)).get(10765)).toBe('Sci-Fi & Fantasy');
  expect(api.mock.calls.map(c=>c[0])).toEqual(['/genre/movie/list','/genre/tv/list']);
 });
 it('omits invalid entries and unknown IDs, preserving candidate order and data',async()=>{
  const catalogs=new TmdbGenreCatalog();
  const names=await catalogs.load('movie',async()=>({genres:[{id:28,name:' Azione '},{id:35,name:'Commedia'},{id:'18',name:'Invalid'},{id:99,name:' '},null]}));
  const result:TmdbSearchResult={method:'title',candidates:[{id:42,mediaKind:'movie',title:'Film',year:'2026',overview:'Trama',poster:'',voteAverage:null,voteCount:0,url:'https://www.themoviedb.org/movie/42',imdbUrl:'',genreIds:[35,28,35,123]}]};
  expect(withTmdbGenres(result,names).candidates[0]).toMatchObject({id:42,title:'Film',genres:['Commedia','Azione']});
  expect(result.candidates[0]).not.toHaveProperty('genres');
 });
 it('keeps genre failures optional and retries a later request',async()=>{
  const catalogs=new TmdbGenreCatalog();let calls=0;
  const api=async()=>{if(++calls===1)throw Error('offline');return {genres:[{id:18,name:'Dramma'}]};};
  expect((await catalogs.load('tv',api)).size).toBe(0);
  expect((await catalogs.load('tv',api)).get(18)).toBe('Dramma');
 });
 it('does not cache a malformed response as a valid catalog',async()=>{
  const catalogs=new TmdbGenreCatalog();let calls=0;
  const api=async()=>++calls===1?{error:'bad'}:{genres:[{id:18,name:'Dramma'}]};
  expect((await catalogs.load('tv',api)).size).toBe(0);
  expect((await catalogs.load('tv',api)).get(18)).toBe('Dramma');
 });
});
