import {resultRenderers} from '../src/search/views/registry';
// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {parseTechnicalReport} from '../src/domain/technical';
import {renderSearchResults} from '../src/search/results';
import {rankGlobalOffers} from '../src/search/selection';
import {normalizeDisplay,filterDisplayOffers} from '../src/search/display';
import {sortTableOffers} from '../src/search/views/table-sort';
import type {GlobalOffer} from '../src/search/contracts';
import type {GlobalRanking} from '../src/search/selection';
const offer=(id:string,resolution=1080,rate=6e6):GlobalOffer=>({id,siteId:'titanhd',siteName:'TitanHD',articleUrl:'https://titanhd.space/catalogo/'+id,sourceKey:id,snapshot:{title:'Film',year:'2026',mediaKind:'movie',imdbId:''},host:'available',variant:{key:id,packageName:'Film '+id,password:'',links:['https://terabytez.org/'+id+'/Film.rar'],linksLoaded:true,technical:{...parseTechnicalReport('',resolution+'p HEVC'),resolution,videoBitrate:rate,overallBitrate:rate+1e6,audio:[{language:'ITA',codec:'EAC3',channels:'6',bitrate:640000}]}}});
const query={title:'Film',year:'2026',mediaKind:'movie' as const,profile:'4k1080' as const,limitMbps:0};
it('defaults to Cards and only 4K/1080 while retaining unknown metadata for unlock',()=>{
 const display=normalizeDisplay(null);expect(display.renderer).toBe('cards');expect(display.resolutions).toEqual(['4k','1080']);
 const unknown=offer('unknown');unknown.variant.technical.resolution=null;
 expect(filterDisplayOffers([offer('4k',2160),offer('1080'),offer('720',720),offer('sd',576),unknown],display).map(row=>row.id)).toEqual(['4k','1080','unknown']);
});

it('uses the recommendation key order inside the default recommendation tiers',()=>{
 const rows=[offer('a'),offer('z'),offer('local'),offer('other')];
 const current={global:{keys:['z','a']},bySite:{titanhd:{keys:['z','a','local']}},duplicateOf:{}} as unknown as GlobalRanking;
 expect(sortTableOffers(rows,{field:'recommendation',direction:'ascending'},current,new Set()).map(row=>row.id))
  .toEqual(['z','a','local','other']);
});
it('renders nine table columns, audio and selected borders independent from recommendations',()=>{
 const offers=[offer('a',2160,15e6),offer('b'),offer('manual',1080,3e6)];
 const target=document.createElement('div'),toggle=vi.fn(),ranking=rankGlobalOffers(offers,query);document.body.append(target);
 renderSearchResults(document,target,{sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete',offers}],ranking,selected:new Set(['manual']),presentation:{view:'site',columns:1},display:normalizeDisplay({renderer:'table'}),importing:false,onToggle:toggle});
 expect(target.querySelectorAll('thead th')).toHaveLength(9);
 expect(target.querySelector('[data-offer-id="manual"]')?.classList.contains('selected')).toBe(true);
 expect(target.querySelector('[data-offer-id="a"]')?.classList.contains('selected')).toBe(false);
 expect(target.textContent).toContain('ITA');expect(target.textContent).toContain('640');
 target.querySelector<HTMLInputElement>('[data-offer-id="a"] input')!.click();expect(toggle).toHaveBeenCalledWith('a',true);target.remove();
});
it('renders the same collector controls in cards and table for the selected offer',()=>{
 const locked=offer('collector');locked.host='locked';locked.variant.links=[];locked.variant.collectors=['https://filecrypt.cc/Container/638BC8E0AE.html'];
 const input={identity:'search1',sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete' as const,offers:[locked]}],ranking:rankGlobalOffers([locked],query),selected:new Set(['collector']),presentation:{view:'site' as const,columns:1},importing:false,onToggle:vi.fn(),renderCollectors:vi.fn((container:HTMLElement,item:GlobalOffer)=>{container.dataset.collector=item.id;})};
 const cards=document.createElement('div');renderSearchResults(document,cards,input);
 expect(input.renderCollectors).toHaveBeenCalled();expect(cards.querySelector('[data-collector="collector"]')).not.toBeNull();
 input.renderCollectors.mockClear();const table=document.createElement('div');renderSearchResults(document,table,{...input,display:normalizeDisplay({renderer:'table'})});
 expect(input.renderCollectors).toHaveBeenCalled();expect(table.querySelector('[data-collector="collector"]')).not.toBeNull();
});
it('shows article dates in cards and in the sortable rightmost table column',()=>{
 const older=offer('older'),newer=offer('newer'),missing=offer('missing');
 older.snapshot.articlePublishedOn='2026-01-03';newer.snapshot.articlePublishedOn='2026-12-07';
 const offers=[newer,missing,older],ranking=rankGlobalOffers(offers,query),sites=[{siteId:'titanhd',siteName:'TitanHD',status:'complete' as const,offers}];
 const cards=document.createElement('div');
 renderSearchResults(document,cards,{sites,ranking,selected:new Set(),presentation:{view:'site',columns:1},importing:false,onToggle:vi.fn()});
 expect(cards.querySelector('[data-offer-id="newer"]')!.textContent).toContain('Pubblicato: 07/12/2026');
 expect(cards.querySelector('[data-offer-id="missing"]')!.textContent).toContain('Pubblicato: Non disponibile');

 const table=document.createElement('div');
 renderSearchResults(document,table,{sites,ranking,selected:new Set(),presentation:{view:'site',columns:1},display:normalizeDisplay({renderer:'table'}),importing:false,onToggle:vi.fn()});
 expect([...table.querySelectorAll('thead th')].at(-1)!.textContent).toContain('Data articolo');
 expect([...table.querySelectorAll('[data-offer-id="newer"] td')].at(-1)!.textContent).toBe('07/12/2026');
 expect([...table.querySelectorAll('[data-offer-id="missing"] td')].at(-1)!.textContent).toBe('Non disponibile');
 expect(sortTableOffers(offers,{field:'articlePublishedOn',direction:'ascending'},ranking,new Set()).map(row=>row.id)).toEqual(['older','newer','missing']);
 expect(sortTableOffers(offers,{field:'articlePublishedOn',direction:'descending'},ranking,new Set()).map(row=>row.id)).toEqual(['newer','older','missing']);
});
it('sorts raw numeric fields without mixing unknown values or changing the input',()=>{
 const a=offer('a',1080,9e6),b=offer('b',1080,10e6),missing=offer('missing');missing.variant.technical.videoBitrate=null;
 const rows=[a,missing,b],ranking=rankGlobalOffers(rows,query);
 expect(sortTableOffers(rows,{field:'videoBitrate',direction:'descending'},ranking,new Set()).map(row=>row.id)).toEqual(['b','a','missing']);
 expect(rows.map(row=>row.id)).toEqual(['a','missing','b']);
});

it('retains table scroll and expanded details when selection changes, but resets for a new search',()=>{
 const offers=[offer('a')],target=document.createElement('div'),input={identity:'search1',sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete' as const,offers}],ranking:rankGlobalOffers(offers,query),selected:new Set<string>(),presentation:{view:'site' as const,columns:1},display:normalizeDisplay({renderer:'table'}),importing:false,onToggle:vi.fn()};document.body.append(target);
 renderSearchResults(document,target,input);const wrap=target.querySelector<HTMLElement>('.comparison-table-wrap')!;wrap.scrollTop=321;wrap.scrollLeft=450;target.querySelector('details')!.open=true;
 renderSearchResults(document,target,{...input,selected:new Set(['a'])});expect(target.querySelector<HTMLElement>('.comparison-table-wrap')!.scrollTop).toBe(321);expect(target.querySelector<HTMLElement>('.comparison-table-wrap')!.scrollLeft).toBe(450);expect(target.querySelector('details')!.open).toBe(true);
 renderSearchResults(document,target,{...input,identity:'search2'});expect(target.querySelector<HTMLElement>('.comparison-table-wrap')!.scrollTop).toBe(0);expect(target.querySelector('details')!.open).toBe(false);target.remove();
});
it('sorts link counts by all supported archive URLs displayed in the table',()=>{
 const a=offer('a'),b=offer('b');a.variant.links=['https://terabytez.org/aaaaaaaaaaaa/Film.rar','https://filestore.me/aaaaaaaaaaaa/Film.rar','https://filestore.me/bbbbbbbbbbbb/Film.rar'];b.variant.links=['https://terabytez.org/cccccccccccc/Film.rar','https://terabytez.org/dddddddddddd/Film.rar'];
 expect(sortTableOffers([a,b],{field:'linkCount',direction:'descending'},rankGlobalOffers([a,b],query),new Set()).map(row=>row.id)).toEqual(['a','b']);
});
it('shows row-specific uncertainty and link errors in table mode',()=>{
 const a=offer('a');a.identityUncertain=true;a.variant.linkError='Link da verificare';const target=document.createElement('div');renderSearchResults(document,target,{sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete',offers:[a],truncated:true}],ranking:rankGlobalOffers([a],query),selected:new Set(),presentation:{view:'site',columns:1},display:normalizeDisplay({renderer:'table'}),importing:false,onToggle:vi.fn()});
 expect(target.querySelector('[data-offer-id="a"]')!.textContent).toContain('Identità da verificare');expect(target.textContent).toContain('Link da verificare');expect(target.textContent).toContain('Risultati parziali');
});

it('restores a registered third renderer and rejects an unknown persisted sort field',()=>{
 resultRenderers.prototypeView={label:'Prototype',grouping:false,sorting:false,render:(_doc,target)=>{target.textContent='Prototype';}};
 try {
  const display=normalizeDisplay({renderer:'prototypeView',sort:{field:'invalid',direction:'ascending'}});
  expect(display.renderer).toBe('prototypeView');expect(display.sort.field).toBe('recommendation');
  const target=document.createElement('div');renderSearchResults(document,target,{sites:[],ranking:rankGlobalOffers([],query),selected:new Set(),presentation:{view:'site',columns:1},display,importing:false,onToggle:vi.fn()});expect(target.textContent).toBe('Prototype');
 } finally {delete resultRenderers.prototypeView;}
});
