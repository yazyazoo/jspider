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

describe('subtitle discovery before article verification',()=>{
 const melania={...query,title:'Melania Rea',year:'2026',mediaKind:'tv' as const,imdbId:'tt45114341'};
 const source={title:'Melania Rea – Oltre il caso',year:'2026',mediaKind:'tv' as const,imdbId:''};
 it('inspects search results with a separated subtitle',()=>{
  expect(matchesSearchLabel(melania,'Melania Rea – Oltre il caso - Stagione 1 (2026) WEB-DL 1080p')).toBe(true);
  expect(matchesSearchLabel(melania,'Melania Rea: Oltre il caso - Stagione 1 (2026) WEB-DL 720p')).toBe(true);
 });
 it('still requires confirmation from original title or matching IMDb on the article',()=>{
  expect(matchesGlobalIdentity(melania,source,variant).matches).toBe(false);
  expect(matchesGlobalIdentity(melania,source,variant,'Titolo Originale: Melania Rea\nGenere: Drama').matches).toBe(true);
  expect(matchesGlobalIdentity(melania,{...source,imdbId:'tt9999999'},variant,'Titolo originale: Melania Rea').matches).toBe(false);
 });
 it('inspects season release years but keeps movie years, numbered sequels and different full subtitles out',()=>{
  expect(matchesSearchLabel({title:melania.title,year:melania.year,mediaKind:melania.mediaKind,profile:melania.profile,limitMbps:melania.limitMbps},'Melania Rea – Oltre il caso - Stagione 1 (2025)')).toBe(true);
  expect(matchesSearchLabel({...query,year:'1979'},'Alien (2017) 1080p')).toBe(false);
  expect(matchesSearchLabel({...melania,title:'Melania Rea – Altro programma'},'Melania Rea – Oltre il caso - Stagione 1 (2026)')).toBe(false);
  expect(matchesSearchLabel(query,'Alien³ (1992) 1080p')).toBe(false);
  expect(matchesSearchLabel(query,'Aliens (1986) 1080p')).toBe(false);
  expect(matchesGlobalIdentity(query,{title:'Alien: Covenant',year:'2017',mediaKind:'movie',imdbId:''},variant).matches).toBe(false);
 });
});

describe('verified bilingual series titles and season release years',()=>{
 const series:GlobalQuery={title:"L'Istituto",year:'2025',mediaKind:'tv',imdbId:'tt10946316',profile:'4k1080',limitMbps:35};
 const source={title:"L'Istituto - The Institute",year:'2025',mediaKind:'tv' as const,imdbId:''};
 const season={...variant,packageName:"L'Istituto - The Institute - Stagione 2 (2026) 1080p",season:2};
 it('recognizes the localized title when the original component is explicitly documented',()=>{
  expect(matchesGlobalIdentity(series,source,season,'Titolo Originale: The Institute\nAnno: 2025')).toEqual({matches:true,provisional:false});
  expect(matchesGlobalIdentity(series,source,season)).toEqual({matches:false,provisional:false});
 });
 it('keeps same-title seasons with different release years visible but provisional when their IMDb is absent',()=>{
  expect(matchesGlobalIdentity(series,{...source,year:'2026'},season,'Titolo originale: The Institute')).toEqual({matches:true,provisional:true});
  expect(matchesGlobalIdentity(series,{...source,year:'2026',imdbId:'tt9999999'},season,'Titolo originale: The Institute').matches).toBe(false);
  expect(matchesGlobalIdentity({...series,mediaKind:'movie'},{...source,year:'2026',mediaKind:'movie'}, variant,'Titolo originale: The Institute').matches).toBe(false);
 });
 it('does not turn a franchise/subtitle into an alias without an independently documented original title',()=>{
  expect(matchesGlobalIdentity({...series,title:'Alien',year:'2017',mediaKind:'movie'}, {title:'Alien - Covenant',year:'2017',mediaKind:'movie',imdbId:''},variant,'Titolo originale: Alien: Covenant').matches).toBe(false);
 });
});

it('discovers and retains future-season release years in title/year searches without requiring an IMDb ID',()=>{
 const series:GlobalQuery={title:"L'Istituto",year:'2025',mediaKind:'tv',profile:'4k1080',limitMbps:35};
 expect(matchesSearchLabel(series,"L'Istituto - The Institute - Stagione 2 (2026) 1080p")).toBe(true);
 expect(matchesGlobalIdentity(series,{title:"L'Istituto - The Institute",year:'2026',mediaKind:'tv',imdbId:''},{...variant,season:2},'Titolo originale: The Institute')).toEqual({matches:true,provisional:true});
});
