import {describe,it,expect} from 'vitest';
import {parseTechnicalReport} from '../../src/domain/technical';
import type {GlobalOffer,GlobalQuery,GlobalSearchState} from '../../src/search/contracts';
import {analyzeComparison} from '../../src/search/comparison/model';
import {canAutoUnlock,unlockKey} from '../../src/search/comparison/targets';
import {matchesGlobalIdentity} from '../../src/search/identity';
const query:GlobalQuery={title:'Dune',year:'2021',mediaKind:'movie',profile:'4k1080',limitMbps:35};
function offer(id:string,rate:number,codec='H.264',resolution=1080):GlobalOffer{return {id,siteId:id,siteName:id,articleUrl:'https://titanhd.space/catalogo/1',sourceKey:id,snapshot:{title:'Dune',year:'2021',mediaKind:'movie',imdbId:''},host:'available',variant:{key:id,packageName:'Dune',password:'',links:['https://terabytez.org/abcdefghijkl/'+id+'.rar'],linksLoaded:true,technical:{...parseTechnicalReport(''),resolution,codec,videoBitrate:rate*1e6,overallBitrate:rate*1e6+1e6}}};}
function state(reference:GlobalOffer[],offers:GlobalOffer[]):GlobalSearchState{return {id:'x',query,done:true,comparison:{reference,attempts:{}},sites:[{siteId:'all',siteName:'All',status:'complete',offers}]};}
describe('sidebar reference comparison',()=>{
 it('compares video with HEVC×2, keeps current ties and ignores total bitrate as quality',()=>{
  const current=offer('current',10),better=offer('hevc',6,'HEVC'),tie=offer('tie',10);tie.variant.technical.overallBitrate=34e6;
  const result=analyzeComparison(state([current],[current,tie,better]));
  expect(result.improvedIds).toEqual(['hevc']);expect(result.marks.current).toBe('Attuale');expect(result.marks.tie).toBe('Equivalente');
  expect(analyzeComparison(state([current],[current,tie])).suggestedIds).toEqual(['current']);
 });
 it('does not propose the same archives from a mirror, over-cap or unread versions',()=>{
  const current=offer('current',10),mirror=offer('mirror',30),over=offer('over',36),missing=offer('missing',0);mirror.variant.links=current.variant.links;
  const result=analyzeComparison(state([current],[current,mirror,over,missing]));
  expect(result.improvedIds).toEqual([]);expect(result.marks.mirror).toBe('Stessi archivi');expect(result.complete).toBe(false);
 });
 it('compares only matching seasons/resolutions, respects manually selected references and preserves them on search errors',()=>{
  const current=offer('current',5),otherSeason=offer('other',20),fourk=offer('4k',20,'HEVC',2160);current.variant.season=1;otherSeason.variant.season=2;fourk.variant.season=1;
  const input=state([current],[current,otherSeason,fourk]);input.query={...query,mediaKind:'tv'};input.sites[0]!.status='error';
  const result=analyzeComparison(input);expect(result.improvedIds).toEqual([]);expect(result.suggestedIds).toEqual(['current']);expect(result.complete).toBe(false);
 });
 it('reports partial while sites are pending, truncated or hidden',()=>{
  const current=offer('current',10),input=state([current],[current]);input.done=false;
  expect(analyzeComparison(input).complete).toBe(false);input.done=true;input.sites[0]!.truncated=true;expect(analyzeComparison(input).complete).toBe(false);
 });
});
describe('automatic thanks boundaries',()=>{
 const current=offer('current',10);
 function hidden(){const value=offer('locked',0);value.canThank=true;value.metadataLocked=true;value.variant.locked=true;value.host='locked';return value;}
 it('requires an authorized comparison, strong identity and necessary hidden metrics',()=>{
  const locked=hidden(),input=state([current],[current,locked]);expect(canAutoUnlock(input,locked)).toBe(true);
  delete input.comparison;expect(canAutoUnlock(input,locked)).toBe(false);
  input.comparison={reference:[current],attempts:{}};locked.snapshot.year='2020';expect(canAutoUnlock(input,locked)).toBe(false);
  locked.snapshot.year='';expect(canAutoUnlock(input,locked)).toBe(false);
  locked.snapshot.year='2021';locked.metadataLocked=false;locked.variant.technical.videoBitrate=5e6;expect(canAutoUnlock(input,locked)).toBe(false);
 });
 it('allows unknown-season containers only for exact title/year and never retries failed claims',()=>{
  const locked=hidden(),ref=offer('reference',10);ref.variant.season=1;
  const input=state([ref],[locked]);input.query={...query,mediaKind:'tv'};locked.snapshot.mediaKind='tv';expect(canAutoUnlock(input,locked)).toBe(true);
  locked.variant.season=2;expect(canAutoUnlock(input,locked)).toBe(false);delete locked.variant.season;
  input.comparison!.attempts[unlockKey(locked)]={status:'failed',error:'Rete'};expect(canAutoUnlock(input,locked)).toBe(false);
 });
 it('confirms known TV seasons without requiring a single-season query, with IMDb resolving debut years',()=>{
  const v=offer('tv',5).variant;v.season=2;const q={...query,mediaKind:'tv' as const,imdbId:'tt1234567'};
  expect(matchesGlobalIdentity(q,{title:'Dune',year:'2021',mediaKind:'tv',imdbId:''},v)).toEqual({matches:true,provisional:false});
  expect(matchesGlobalIdentity(q,{title:'Dune',year:'2026',mediaKind:'tv',imdbId:q.imdbId},v)).toEqual({matches:true,provisional:false});
 });
});

it('retains verified original-title aliases for automatic unlock eligibility',()=>{
 const ref=offer('ref',10),hidden=offer('hidden',0);hidden.snapshot.title='Duna';hidden.snapshot.titleAliases=['dune'];hidden.canThank=true;hidden.metadataLocked=true;hidden.variant.locked=true;
 expect(canAutoUnlock(state([ref],[hidden]),hidden)).toBe(true);
});

it('marks unknown total bitrate as unavailable and partial when a ceiling is active',()=>{
 const ref=offer('ref',10),candidate=offer('candidate',20);candidate.variant.technical.overallBitrate=null;candidate.variant.technical.totalBytes=null;
 const result=analyzeComparison(state([ref],[ref,candidate]));expect(result.marks.candidate).toBe('Totale non disponibile');expect(result.complete).toBe(false);expect(result.improvedIds).toEqual([]);
});
it('does not discard a different-year season search label before checking its IMDb on the article',async()=>{
 const {matchesSearchLabel}=await import('../../src/search/identity');
 const queryTv={...query,title:'Example Show',year:'2010',mediaKind:'tv' as const,imdbId:'tt1234567'};
 expect(matchesSearchLabel(queryTv,'Example Show - Stagione 2 (2020) 1080p')).toBe(true);
 const v=offer('tv',5).variant;v.season=2;
 expect(matchesGlobalIdentity(queryTv,{title:'Example Show',year:'2020',mediaKind:'tv',imdbId:'tt7654321'},v).matches).toBe(false);
 expect(matchesGlobalIdentity(queryTv,{title:'Example Show',year:'2020',mediaKind:'tv',imdbId:''},v)).toEqual({matches:true,provisional:true});
});

it('does not thank unknown-season containers when all reference seasons have been excluded',()=>{
 const hidden=offer('hidden',0);hidden.metadataLocked=true;hidden.canThank=true;hidden.variant.locked=true;hidden.snapshot.mediaKind='tv';
 const input=state([],[hidden]);input.query={...query,mediaKind:'tv'};expect(canAutoUnlock(input,hidden)).toBe(false);
});
it('can read a missing total bitrate needed to apply the selected ceiling',()=>{
 const ref=offer('ref',10),hidden=offer('hidden',20);hidden.canThank=true;hidden.variant.locked=true;hidden.variant.technical.overallBitrate=null;
 expect(canAutoUnlock(state([ref],[hidden]),hidden)).toBe(true);
});

it('never authorizes automatic thanks from a different season year without matching IMDb',()=>{
 const ref=offer('ref',10),hidden=offer('hidden',0);ref.variant.season=2;hidden.variant.season=2;hidden.snapshot={title:'Dune',year:'2026',mediaKind:'tv',imdbId:''};hidden.canThank=true;hidden.metadataLocked=true;hidden.variant.locked=true;
 const input=state([ref],[hidden]);input.query={...query,mediaKind:'tv'};
 expect(canAutoUnlock(input,hidden)).toBe(false);
});

it('keeps an unmeasurable reference and never declares a candidate better without its video average',()=>{
 const current=offer('current',0);current.variant.technical.videoBitrate=null;current.variant.technical.overallBitrate=10.4e6;current.variant.technical.width=1920;
 const result=analyzeComparison(state([current],[current,offer('candidate',20)]));
 expect(result.improvedIds).toEqual([]);expect(result.suggestedIds).toEqual(['current']);
 expect(result.marks.candidate).toBe('Non confrontabile');expect(result.complete).toBe(false);
});
