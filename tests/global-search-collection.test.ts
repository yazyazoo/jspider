import { describe, it, expect } from 'vitest';
import { parseTechnicalReport } from '../src/domain/technical';
import { collectionSnapshot, uniqueArchiveOffers, mergeArticleResult } from '../src/search/collection';
import type { GlobalOffer, GlobalSelection } from '../src/search/contracts';
import { collectionFollowSelections } from '../src/search/collection-background';
const link = (id: string) => 'https://terabytez.org/' + id + '/episode.part1.rar';
const filestore = (id: string) => 'https://filestore.me/' + id + '/episode.part1.rar';
const offer = (id: string, links: string[]): GlobalOffer => ({
 id, siteId:'titanhd', siteName:'TitanHD', articleUrl:'https://titanhd.space/catalogo/123', sourceKey:id,
 snapshot:{title:'Serie',year:'2025',mediaKind:'tv',imdbId:''},
 variant:{key:id, packageName:id,password:'',links,linksLoaded:true,technical:parseTechnicalReport('')},host:'available'
});
const selection=(offers:GlobalOffer[]):GlobalSelection=>({id:'run',query:{title:'Serie',year:'2025',mediaKind:'tv',profile:'4k1080',limitMbps:0},offers});
describe('global collection',()=>{
 it('preserves separate article and variant provenance for 2160p and 1080p follow sources',()=>{
 const uhd=offer('uhd',[link('aaaaaaaaaaaa')]);
 uhd.variant.technical.resolution=2160;
 const hd={...offer('hd',[link('bbbbbbbbbbbb')]),articleUrl:'https://titanhd.space/catalogo/456'};
 hd.variant.technical.resolution=1080;
 const result=collectionFollowSelections(selection([uhd,hd]),[uhd.variant,hd.variant],new Map());
 expect(result).toEqual([{
  key:'uhd',siteId:'titanhd',articleUrl:uhd.articleUrl,sourceVariantKey:'uhd',quality:'2160p',
  deliveryPath:{type:'direct',entryUrl:uhd.articleUrl,lastUnlockedUrl:uhd.articleUrl},
 },{
  key:'hd',siteId:'titanhd',articleUrl:hd.articleUrl,sourceVariantKey:'hd',quality:'1080p',
  deliveryPath:{type:'direct',entryUrl:hd.articleUrl,lastUnlockedUrl:hd.articleUrl},
 }]);
 });
 it('does not invent a direct path for a locked offer without resolved provenance',()=>{
 const locked={...offer('locked',[]),host:'locked' as const};
 locked.variant.technical.resolution=1080;
 expect(()=>collectionFollowSelections(selection([locked]),[locked.variant],new Map())).toThrow(/percorso/i);
 });
 it('blocks Follow when current links came from a cookie-bound Keeplinks or Filecrypt unlock',()=>{
  const temporary={...offer('temporary',[link('aaaaaaaaaaaa')]),manualCollector:'keeplinks' as const};
  temporary.variant.technical.resolution=1080;
  expect(()=>collectionFollowSelections(selection([temporary]),[temporary.variant],new Map()))
   .toThrow(/Keeplinks.*Follow|Follow.*Keeplinks/i);
 });
 it('keeps true source and every supported archive host for the post-import choice',()=>{
 const a=offer('a',[link('aaaaaaaaaaaa'),filestore('bbbbbbbbbbbb')]);
 const snapshot=collectionSnapshot(selection([a]));
 expect(snapshot.variants[0]?.key).toBe('a');expect(snapshot.variants[0]?.articleUrl).toBe(a.articleUrl);
 expect(snapshot.variants[0]?.links).toEqual([link('aaaaaaaaaaaa'),filestore('bbbbbbbbbbbb')]);expect(snapshot.thanksMode).toBe('selection');
 });
 it('deduplicates identical mirror sets, not opaque locked offers',()=>{
 const a=offer('a',[link('aaaaaaaaaaaa')]);const b=offer('b',[link('aaaaaaaaaaaa')]);const c=offer('c',[]);
 expect(uniqueArchiveOffers([a,b,c]).map(x=>x.id)).toEqual(['a','c']);
 });
 it('deduplicates Filestore-only mirror sets too',()=>{
 const a=offer('a',[filestore('aaaaaaaaaaaa')]),b=offer('b',[filestore('aaaaaaaaaaaa')]);
 expect(uniqueArchiveOffers([a,b]).map(x=>x.id)).toEqual(['a']);
 });
 it('rejects partially overlapping archives',()=>expect(()=>uniqueArchiveOffers([
 offer('a',[link('aaaaaaaaaaaa')]),offer('b',[link('aaaaaaaaaaaa'),link('bbbbbbbbbbbb')])
 ])).toThrow(/condividono/));
 it('expands only explicitly selected placeholder after thanks',()=>{
 const a=offer('placeholder',[]);const untouched=offer('other',[]);
 const fresh=offer('release',[link('aaaaaaaaaaaa')]).variant;
 const result=mergeArticleResult(selection([a,untouched]),[a],{
 context:{...collectionSnapshot(selection([a])),variants:[fresh,offer('unselected',[]).variant]},
 thanks:{thanked:['placeholder'],already:[],failed:[],replacements:{placeholder:['release']}}});
 expect(result.selection.offers.map(x=>x.sourceKey)).toEqual(['other','release']);
 expect(result.replacements.placeholder).toHaveLength(1);expect(result.failed).toEqual([]);
 });
 it('preserves missing selected release as failure, never falls back to a different release',()=>{
 const a=offer('old',[link('aaaaaaaaaaaa')]);const result=mergeArticleResult(selection([a]),[a],{
 context:{...collectionSnapshot(selection([a])),variants:[offer('new',[]).variant]},thanks:{thanked:[],already:[],failed:[]}});
 expect(result.failed).toHaveLength(1);expect(result.selection.offers[0]?.sourceKey).toBe('old');
 expect(result.selection.offers[0]?.variant.links).toEqual([]);expect(result.selection.offers[0]?.host).toBe('absent');
 });
});
