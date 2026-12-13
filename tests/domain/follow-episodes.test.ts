import { describe, expect, it } from 'vitest';
import { parseEpisodeIdentity, groupFollowArchives } from '../../src/domain/follow-episodes';

const link=(episode:number,part:number,kind='rar')=>'https://terabytez.org/aaaaaaaaaaaa/LafamigliaPaniniS01E'+String(episode).padStart(2,'0')+'.part'+String(part).padStart(2,'0')+'.'+kind;
export const paniniLinks=[
 ...Array.from({length:9},(_,i)=>link(1,i+1)),
 ...Array.from({length:5},(_,i)=>link(1,i+1,'rev')),
 ...Array.from({length:8},(_,i)=>link(2,i+1)),
 ...Array.from({length:5},(_,i)=>link(2,i+1,'rev')),
];
describe('Follow episode names',()=>{
 it.each([
  ['LafamigliaPaniniS01E01.part01.rar',{season:1,episodes:[1]}],
  ['Series.S01E03E04.1080p.part1.rar',{season:1,episodes:[3,4]}],
  ['Series.S01E03-E04.part01.rar',{season:1,episodes:[3,4]}],
  ['Series.S01E03-04.part01.rev',{season:1,episodes:[3,4]}],
  ['Series.S01E01-E03.part1.rar',{season:1,episodes:[1,2,3]}],
  ['Series.S01E01E03.part1.rar',{season:1,episodes:[1,3]}],
  ['Scrubs.S02301.part1.rar',{season:2,episodes:[1]}],
 ])('reads explicit episode identities from %s',(name,expected)=>{
   expect(parseEpisodeIdentity(name)).toEqual(expected);
 });
 it.each(['Serie - Stagione 1 (2026)','Serie.S01E04-E02.rar','Serie.S01E01.S02E02.rar','Serie.S01E01-1080p.rar','Serie.S01E01+02.rar','Serie.S01E01-E9999.rar'])('rejects ambiguous or non-episodic names %s',name=>{
   if(name.includes('1080p')) expect(parseEpisodeIdentity(name)).toEqual({season:1,episodes:[1]});
   else expect(parseEpisodeIdentity(name)).toBeNull();
 });
 it('groups the 27 Panini URLs as 2 episodes with 9+8 RAR and 5+5 REV',()=>{
   const result=groupFollowArchives(paniniLinks,new Set(paniniLinks),'La famiglia Panini',1);
   expect(result.unresolvedFiles).toEqual([]);
   expect(result.groups).toHaveLength(2);
   expect(result.groups.map(g=>g.episodes)).toEqual([[{number:1,onAirDate:null}],[{number:2,onAirDate:null}]]);
   expect(result.groups.map(g=>g.files.filter(f=>f.kind==='rar').length)).toEqual([9,8]);
   expect(result.groups.map(g=>g.files.filter(f=>f.kind==='rev').length)).toEqual([5,5]);
   expect(result.groups.every(g=>g.files.every(f=>f.inCurrentSubmission))).toBe(true);
 });
 it('groups Foresta filenames where 3 obfuscates the episode marker E',()=>{
   const url='https://terabytez.org/aaaaaaaaaaaa/Scrubs.S02304.part1.rar';
   const result=groupFollowArchives([url],new Set([url]),'Scrubs_2026',2);
   expect(result.groups[0]).toMatchObject({season:2,episodes:[{number:4}],identifiedBy:'filename'});
   expect(result.unresolvedFiles).toEqual([]);
 });
 it('records previously processed links without marking them submitted again',()=>{
   const submitted=new Set(paniniLinks.filter(url=>url.includes('S01E02')));
   const result=groupFollowArchives(paniniLinks,submitted,'Panini',1);
   expect(result.groups[0]!.files.every(f=>!f.inCurrentSubmission)).toBe(true);
   expect(result.groups[1]!.files.every(f=>f.inCurrentSubmission)).toBe(true);
 });
 it('keeps opaque and wrong-season filenames unresolved, and supports explicit package names',()=>{
   const opaque='https://filestore.me/abcdefghijkl';
   const wrong='https://terabytez.org/bbbbbbbbbbbb/Show.S02E01.rar';
   const result=groupFollowArchives([opaque,wrong],new Set([opaque,wrong]),'Whole season',1);
   expect(result.groups).toEqual([]);
   expect(result.unresolvedFiles.map(f=>f.reason)).toEqual(['missing_episode','season_mismatch']);
   const resolved=groupFollowArchives([opaque],new Set([opaque]),'Show.S01E03E04',1);
   expect(resolved.groups[0]).toMatchObject({identifiedBy:'package_name',episodes:[{number:3},{number:4}]});
 });
 it('deduplicates URLs but keeps mirrors separated by host',()=>{
   const mirror=paniniLinks[0]!.replace('terabytez.org','filestore.me');
   const r=groupFollowArchives([paniniLinks[0]!,paniniLinks[0]!,mirror],new Set([paniniLinks[0]!,mirror]),'Show',1);
   expect(r.groups).toHaveLength(2);
   expect(r.groups.map(g=>g.files.length)).toEqual([1,1]);
 });
});
