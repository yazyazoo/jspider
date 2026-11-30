import {describe,it,expect} from 'vitest';
import {matchesGlobalIdentity,matchesSearchLabel} from '../src/search/identity';
import {parseTechnicalReport} from '../src/domain/technical';
import type {GlobalQuery} from '../src/search/contracts';
const query:GlobalQuery={title:'Alien',year:'',mediaKind:'movie',profile:'4k1080',limitMbps:0};
const variant={key:'v',packageName:'Alien 1080p',password:'',links:[],linksLoaded:false,technical:parseTechnicalReport('','1080p')};
describe('optional year and numbered title identity',()=>{

 it('confirms exact title, year and kind when the source omits the requested IMDb ID',()=>{
  const withImdb={...query,title:'Whalefall - Nella balena',year:'2026',imdbId:'tt28535715'};
  const source={title:'Whalefall - Nella balena',year:'2026',mediaKind:'movie' as const,imdbId:''};
  expect(matchesGlobalIdentity(withImdb,source,variant)).toEqual({matches:true,provisional:false});
  expect(matchesGlobalIdentity(withImdb,{...source,year:''},variant).provisional).toBe(true);
 });
 it('still rejects a conflicting IMDb ID even when title and year are identical',()=>{
  const source={title:'Alien',year:'1979',mediaKind:'movie' as const,imdbId:'tt9999999'};
  expect(matchesGlobalIdentity({...query,year:'1979',imdbId:'tt0078748'},source,variant).matches).toBe(false);
 });

 it('can confirm a known source identity without requiring a year filter',()=>{
  expect(matchesGlobalIdentity(query,{title:'Alien',year:'1979',mediaKind:'movie',imdbId:''},variant)).toEqual({matches:true,provisional:false});
 });
 it('does not conflate Alien³ with Alien when the year filter is absent',()=>{
  expect(matchesSearchLabel(query,'Alien³ (1992) 1080p')).toBe(false);
  expect(matchesGlobalIdentity(query,{title:'Alien³',year:'1992',mediaKind:'movie',imdbId:''},variant).matches).toBe(false);
 });
 it('still keeps a genuinely missing source year provisional',()=>{
  expect(matchesGlobalIdentity(query,{title:'Alien',year:'',mediaKind:'movie',imdbId:''},variant).provisional).toBe(true);
 });
});
