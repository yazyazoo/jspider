import {describe,it,expect} from 'vitest';
import {linkDeliveryLabels,normalizePresentation,resultGroups,offerTier} from '../src/search/presentation';
import type {GlobalOffer,SiteProgress} from '../src/search/contracts';
import type {GlobalRanking} from '../src/search/selection';
const offer=(id:string,siteId='one')=>({id,siteId} as GlobalOffer);
const ranking={global:{keys:['best']},bySite:{one:{keys:['best','local']}},duplicateOf:{}} as unknown as GlobalRanking;
describe('search presentation',()=>{
 it('groups every offer exactly once, in global/site/alternative order',()=>{
  const sites=[{siteId:'one',siteName:'One',status:'complete',offers:[offer('other'),offer('local'),offer('best')]}] as SiteProgress[];
  const groups=resultGroups(sites,ranking,'quality');
  expect(groups.map(group=>group.id)).toEqual(['global','site','alternative']);
  expect(groups.map(group=>group.offers.map(offer=>offer.id))).toEqual([['best'],['local'],['other']]);
  expect(offerTier(offer('best'),ranking)).toBe('global');
 });
 it('retains site status and does not mutate selection or offers when regrouping',()=>{
  const sites=[{siteId:'one',siteName:'One',status:'error',message:'Timeout',offers:[offer('best')]}] as SiteProgress[];
  const before=JSON.stringify(sites);expect(resultGroups(sites,ranking,'site')[0]).toMatchObject({status:'error',message:'Timeout'});
  resultGroups(sites,ranking,'quality');expect(JSON.stringify(sites)).toBe(before);
 });
 it('handles invalid persisted view/column values',()=>{
  expect(normalizePresentation({view:'bad',columns:20})).toEqual({view:'site',columns:1});
  expect(normalizePresentation({view:'quality',columns:4})).toEqual({view:'quality',columns:4});
 });
 it('shows direct links and each known collector without deduplicated labels',()=>{
  expect(linkDeliveryLabels({links:[],collectors:['https://www.keeplinks.org/p32/abcdefghijkl','https://filecrypt.cc/Container/ABCDEF1234.html','https://lficrypt.org/abcdef1234.html','https://filecrypt.cc/Container/ABCDEF1234.html'],linksLoaded:true})).toEqual(['Keeplinks','Filecrypt','LFiCrypt']);
 });
 it('identifies a known collector even when its container format is unsupported',()=>{
  expect(linkDeliveryLabels({links:[],unsupportedCollectors:['https://filecrypt.cc/Container/ABC.html'],linksLoaded:true})).toEqual(['Filecrypt · formato non supportato']);
 });
 it('never assumes hidden URLs are direct links',()=>{
  expect(linkDeliveryLabels({links:[],locked:true,linksLoaded:false})).toEqual(['Tipo link da verificare · nascosti']);
  expect(linkDeliveryLabels({links:[],linksLoaded:true})).toEqual(['Link non disponibili']);
 });
});

it('groups by resolution, ordering recommendations first without dropping lower or unknown resolutions',()=>{
 const make=(id:string,resolution:number|null)=>({...offer(id),variant:{technical:{resolution}}}) as GlobalOffer;
 const sites=[{siteId:'one',siteName:'One',status:'complete',offers:[make('other',2160),make('low',720),make('best',2160),make('unknown',null),make('local',1080)]}] as SiteProgress[];
 const groups=resultGroups(sites,ranking,'resolution');
 expect(groups.map(group=>group.id)).toEqual(['resolution-2160','resolution-1080','resolution-other']);
 expect(groups.map(group=>group.offers.map(item=>item.id))).toEqual([['best','other'],['local'],['low','unknown']]);
 expect(normalizePresentation({view:'resolution',columns:4})).toEqual({view:'resolution',columns:4});
});

it('orders sites and their offers by the current recommendations as results arrive',()=>{
 const make=(id:string,siteId:string)=>offer(id,siteId);
 const sites=[
  {siteId:'one',siteName:'One',status:'complete',offers:[make('one-alt','one'),make('one-local','one'),make('one-best','one')]},
  {siteId:'two',siteName:'Two',status:'complete',offers:[make('two-alt','two'),make('two-local','two'),make('two-best','two')]},
 ] as SiteProgress[];
 const first={global:{keys:['one-best']},bySite:{one:{keys:['one-best','one-local']},two:{keys:['two-local']}},duplicateOf:{}} as unknown as GlobalRanking;
 expect(resultGroups(sites,first,'site').map(group=>group.id)).toEqual(['one','two']);
 const updated={global:{keys:['two-best','one-best']},bySite:{one:{keys:['one-best','one-local']},two:{keys:['two-best','two-local']}},duplicateOf:{}} as unknown as GlobalRanking;
 const groups=resultGroups(sites,updated,'site');
 expect(groups.map(group=>group.id)).toEqual(['two','one']);
 expect(groups.map(group=>group.offers.map(item=>item.id))).toEqual([
  ['two-best','two-local','two-alt'],['one-best','one-local','one-alt'],
 ]);
 expect(resultGroups(sites,updated,'quality')[0]?.offers.map(item=>item.id)).toEqual(['two-best','one-best']);
});

it('labels available Terabytez direct links without suggesting an unnecessary Filecrypt unlock',()=>{
 expect(linkDeliveryLabels({links:['https://terabytez.org/abcdefghijkl/Film.rar'],collectors:['https://filecrypt.cc/Container/ABCDEF1234.html'],linksLoaded:true})).toEqual(['Link diretti']);
});

it('labels available Filestore direct links without suggesting an unnecessary Filecrypt unlock',()=>{
 expect(linkDeliveryLabels({links:['https://filestore.me/abcdefghijkl/Film.rar'],collectors:['https://filecrypt.cc/Container/ABCDEF1234.html'],linksLoaded:true})).toEqual(['Link diretti']);
});
