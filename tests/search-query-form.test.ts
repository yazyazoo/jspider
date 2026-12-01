// @vitest-environment jsdom
import {beforeEach,expect,it,vi} from 'vitest';
import html from '../src/search/search.html?raw';
import {readSearchQuery} from '../src/search/query-form';
beforeEach(()=>{document.documentElement.innerHTML=html;});
const input=(id:string)=>document.getElementById(id) as HTMLInputElement;
const candidate={id:125988,title:'Silo',year:'2023',mediaKind:'tv',imdbUrl:'https://www.imdb.com/title/tt14688458/'};
it('reads the proposed/manual title and year without a metadata call',async()=>{
 input('title').value='Silo';input('year').value='2023';(document.getElementById('media-kind') as HTMLSelectElement).value='tv';
 const lookup=vi.fn();expect(await readSearchQuery(document,lookup)).toMatchObject({title:'Silo',year:'2023',mediaKind:'tv'});expect(lookup).not.toHaveBeenCalled();
});
it.each(['tt14688458','https://www.themoviedb.org/tv/125988','125988'])('accepts ID/link %s without title/year and resolves once for both services',async(identifier)=>{
 input('media-id').value=identifier;const lookup=vi.fn(async()=>({candidates:[candidate]}));
 expect(await readSearchQuery(document,lookup as never)).toMatchObject({title:'Silo',year:'2023',mediaKind:'tv',tmdbId:125988,imdbId:'tt14688458'});
 expect(input('title').value).toBe('Silo');expect(lookup).toHaveBeenCalledOnce();
});
it('rejects ambiguous IDs and inputs changed while resolving',async()=>{
 input('media-id').value='tt14688458';await expect(readSearchQuery(document,vi.fn(async()=>({candidates:[]})) as never)).rejects.toThrow('un solo');
 let resolve!:(value:unknown)=>void;const pending=readSearchQuery(document,vi.fn(()=>new Promise(done=>{resolve=done;})) as never);
 input('media-id').value='tt0078748';resolve({candidates:[candidate]});await expect(pending).rejects.toThrow('modificati');
});

it('shares an in-flight ID lookup between concurrent site and Prowlarr searches',async()=>{
 input('media-id').value='tt14688458';const lookup=vi.fn(async()=>({candidates:[candidate]}));
 const [sites,prowlarr]=await Promise.all([readSearchQuery(document,lookup as never),readSearchQuery(document,lookup as never)]);
 expect(sites).toEqual(prowlarr);expect(lookup).toHaveBeenCalledOnce();expect(input('title').value).toBe('Silo');
});

it('lets an explicit ID replace an invalid leftover year',async()=>{
 input('year').value='oops';input('media-id').value='tt14688458';
 expect(await readSearchQuery(document,vi.fn(async()=>({candidates:[candidate]})) as never)).toMatchObject({title:'Silo',year:'2023'});
});

it('does not replace shared identity fields when validation of another field rejects the resolved query',async()=>{
 input('title').value='Alien';input('year').value='1979';input('season').value='0';input('media-id').value='tt14688458';
 await expect(readSearchQuery(document,vi.fn(async()=>({candidates:[candidate]})) as never)).rejects.toThrow('Verifica');
 expect(input('title').value).toBe('Alien');expect(input('year').value).toBe('1979');
});

it.each(['S01','s01','1','01'])('reads an explicitly entered season %s as season 1',async season=>{
 input('title').value='Silo';input('year').value='2023';(document.getElementById('media-kind') as HTMLSelectElement).value='tv';input('season').value=season;
 expect(await readSearchQuery(document,vi.fn())).toMatchObject({season:1});
});
it('keeps an empty season out of the query',async()=>{
 input('title').value='Silo';expect(input('season').value).toBe('');expect(await readSearchQuery(document,vi.fn())).not.toHaveProperty('season');
});
