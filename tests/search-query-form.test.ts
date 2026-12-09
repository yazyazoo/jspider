// @vitest-environment jsdom
import {beforeEach,expect,it} from 'vitest';
import html from '../src/search/search.html?raw';
import {readSearchQuery} from '../src/search/query-form';
beforeEach(()=>{document.documentElement.innerHTML=html;});
const input=(id:string)=>document.getElementById(id) as HTMLInputElement;
const confirmed={title:'Silo',year:'2023',mediaKind:'tv' as const,tmdbId:125988,imdbId:'tt14688458'};
it('requires an explicitly confirmed identity',()=>{
 input('title').value='Silo';expect(()=>readSearchQuery(document,null)).toThrow('Convalida prima');
});
it('uses the confirmed identity rather than unconfirmed ID/text fields without metadata calls',()=>{
 input('title').value='Other';input('year').value='oops';input('media-id').value='tt0078748';
 expect(readSearchQuery(document,confirmed)).toMatchObject(confirmed);
});
it.each(['S01','s01','1','01'])('reads explicit season %s',season=>{
 input('season').value=season;expect(readSearchQuery(document,confirmed)).toMatchObject({season:1});
});
it('keeps an empty season out of the query',()=>expect(readSearchQuery(document,confirmed)).not.toHaveProperty('season'));
it.each(['0','S00','invalid'])('rejects invalid season %s before starting a motor',season=>{
 input('season').value=season;expect(()=>readSearchQuery(document,confirmed)).toThrow();
});
it('reads phase-two options without changing the confirmed title',()=>{
 input('profile').value='manual';input('limit').value='35';expect(readSearchQuery(document,confirmed)).toMatchObject({...confirmed,profile:'manual',limitMbps:35});
 input('limit').value='-1';expect(()=>readSearchQuery(document,confirmed)).toThrow('limite');
});

it('does not inherit a season from a handed-off identity when the phase-two field is empty',()=>{
 const reference={...confirmed,season:3};expect(readSearchQuery(document,reference)).not.toHaveProperty('season');
});
