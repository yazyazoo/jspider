import {it,expect} from 'vitest';
import {parseTechnicalReport} from '../../src/domain/technical';
import type {PageSnapshot} from '../../src/domain/models';
import type {GlobalQuery,GlobalSearchState} from '../../src/search/contracts';
import {createComparisonReference} from '../../src/search/comparison/reference';
import {mergeReference} from '../../src/search/comparison/merge';
import {reconcileGlobalSelection,rankGlobalOffers} from '../../src/search/selection';
const query:GlobalQuery={title:'Dune',year:'2021',mediaKind:'movie',profile:'4k1080',limitMbps:35};
function fixture():PageSnapshot{return {siteId:'titanhd',siteName:'TitanHD',sourceUrl:'https://titanhd.space/catalogo/1',title:'Dune',year:'2021',mediaKind:'movie',imdbId:'',supportsThanks:false,variants:[{key:'r',packageName:'Dune',password:'',links:['https://terabytez.org/abcdefghijkl/Dune.rar'],linksLoaded:true,technical:{...parseTechnicalReport(''),resolution:1080,videoBitrate:10e6,overallBitrate:11e6}}]};}
it('requires a readable sidebar reference before starting account actions or a comparison',()=>{
 const source=fixture();source.supportsThanks=true;source.thanksMode='unlock-container';source.variants[0]!.locked=true;source.variants[0]!.technical=parseTechnicalReport('');
 expect(()=>createComparisonReference(query,source,['r'])).toThrow(/Carica prima/);
});
it('keeps reference checks and MediaInfo when a site reread has incomplete metadata',()=>{
 const ref=createComparisonReference(query,fixture(),['r'])[0]!;
 const state:GlobalSearchState={id:'s',query,done:true,sites:[],comparison:{reference:[ref],attempts:{}}};
 const stale={...ref,metadataLocked:true,variant:{...ref.variant,technical:parseTechnicalReport('')}};
 const offers=mergeReference(state,ref.siteId,[stale]);
 expect(offers[0]).toEqual(ref);expect(reconcileGlobalSelection({selectedIds:[ref.id],manuallyAdjusted:true},offers,rankGlobalOffers(offers,query)).selectedIds).toEqual([ref.id]);
 const fresh={...ref,variant:{...ref.variant,technical:{...ref.variant.technical,videoBitrate:9e6},links:['https://terabytez.org/zyxwvutsrqpo/Dune.rar']}};
 const merged=mergeReference(state,ref.siteId,[fresh])[0]!;
 expect(merged.variant.technical).toEqual(ref.variant.technical);expect(merged.variant.links).toEqual(fresh.variant.links);
});

it('opens comparison for a readable MediaInfo without average video bitrate',()=>{
 const source=fixture();
 source.variants[0]!.technical={...source.variants[0]!.technical,videoBitrate:null,videoBytes:null,width:1920,height:1080,duration:7320,overallBitrate:10.4e6};
 const refs=createComparisonReference(query,source,['r']);
 expect(refs).toHaveLength(1);expect(refs[0]!.variant.technical.videoBitrate).toBeNull();
});
it('still blocks title-only releases without any readable MediaInfo metrics',()=>{
 const source=fixture();source.variants[0]!.technical={...parseTechnicalReport(''),resolution:1080};
 expect(()=>createComparisonReference(query,source,['r'])).toThrow(/Carica prima/);
});
