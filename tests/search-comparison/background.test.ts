import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {parseTechnicalReport} from '../../src/domain/technical';
import type {PageSnapshot} from '../../src/domain/models';
const mocks=vi.hoisted(()=>({start:vi.fn(),get:vi.fn(),validate:vi.fn((q:unknown)=>q),claim:vi.fn(),finish:vi.fn(),stop:vi.fn(),unlock:vi.fn()}));
vi.mock('../../src/search/background',()=>({startGlobalSearch:mocks.start,getGlobalSearch:mocks.get,validateGlobalQuery:mocks.validate,claimComparisonUnlock:mocks.claim,finishComparisonUnlock:mocks.finish,stopComparison:mocks.stop}));
vi.mock('../../src/search/article-unlock',()=>({unlockSearchArticle:mocks.unlock}));
import {handleComparison} from '../../src/search/comparison/background';
const query={title:'Dune',year:'2021',mediaKind:'movie',profile:'4k1080',limitMbps:35};
const snapshot:PageSnapshot={siteId:'titanhd',siteName:'TitanHD',sourceUrl:'https://titanhd.space/catalogo/1#dettagli',title:'Dune',year:'2021',mediaKind:'movie',imdbId:'',supportsThanks:false,variants:[{key:'r',packageName:'Dune',password:'private-password',links:['https://terabytez.org/abcdefghijkl/Dune.rar'],linksLoaded:true,technical:{...parseTechnicalReport(''),resolution:1080,videoBitrate:10e6}}]};
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal('chrome',{runtime:{getURL:(p:string)=>'chrome-extension://qa/'+p},tabs:{create:vi.fn(async()=>({id:1}))}});mocks.start.mockResolvedValue({id:'search1'});mocks.get.mockResolvedValue({id:'search1'});mocks.claim.mockResolvedValue({id:'r'});});
afterEach(()=>vi.unstubAllGlobals());
it('opens only an opaque session URL with the actual selected source snapshot retained',async()=>{
 await handleComparison({action:'comparison.open',query,snapshot,keys:['r']},{url:'chrome-extension://qa/sidebar.html'});
 expect(mocks.start.mock.calls[0]?.[1][0].variant.password).toBe('private-password');
 expect(chrome.tabs.create).toHaveBeenCalledWith({url:'chrome-extension://qa/search.html?comparison=search1'});
 await expect(handleComparison({action:'comparison.open',query,snapshot:{...snapshot,title:'Alien'},keys:['r']},{url:'chrome-extension://qa/sidebar.html'})).rejects.toThrow();
});
it('refuses other senders and ordinary/global pages trying to create comparison authorization',async()=>{
 for(const url of ['https://titanhd.space/catalogo/1','chrome-extension://other/sidebar.html','chrome-extension://qa/search.html'])await expect(handleComparison({action:'comparison.open',query,snapshot,keys:['r']},{url})).rejects.toThrow();
 expect(mocks.start).not.toHaveBeenCalled();
});
it('claims before strict unlock and records uncertainty without retry when the reply fails',async()=>{
 mocks.unlock.mockRejectedValue(new Error('Canale chiuso'));
 await handleComparison({action:'comparison.unlock',id:'search1',offerId:'r'},{url:'chrome-extension://qa/search.html'});
 expect(mocks.unlock).toHaveBeenCalledWith('search1','r',{exact:true});expect(mocks.finish).toHaveBeenCalledWith('search1','r','Canale chiuso');
 mocks.claim.mockResolvedValue(null);await handleComparison({action:'comparison.unlock',id:'search1',offerId:'r'},{url:'chrome-extension://qa/search.html'});expect(mocks.unlock).toHaveBeenCalledTimes(1);
});

it('anchors missing query identity to the chosen article instead of comparing different-year remakes',async()=>{
 await handleComparison({action:'comparison.open',query:{...query,year:''},snapshot,keys:['r']},{url:'chrome-extension://qa/sidebar.html'});
 expect(mocks.start.mock.calls[0]?.[0].year).toBe('2021');
});

it('transfers excluded seasons in the comparison page URL without adding release data',async()=>{
 await handleComparison({action:'comparison.open',query,snapshot,keys:['r'],seasonExclusions:[1,null]},{url:'chrome-extension://qa/sidebar.html'});
 const url=new URL((chrome.tabs.create as ReturnType<typeof vi.fn>).mock.calls[0]![0].url);
 expect(JSON.parse(url.searchParams.get('seasonExclusions')!)).toEqual([1,null]);expect(url.searchParams.get('comparison')).toBe('search1');
 expect(url.href).not.toContain('private-password');
});

it('opens the global comparison even when the source reports total bitrate but no video average',async()=>{
 const source=structuredClone(snapshot);source.variants[0]!.technical.videoBitrate=null;
 source.variants[0]!.technical.overallBitrate=10.4e6;source.variants[0]!.technical.width=1920;
 await handleComparison({action:'comparison.open',query,snapshot:source,keys:['r']},{url:'chrome-extension://qa/sidebar.html'});
 expect(chrome.tabs.create).toHaveBeenCalledWith({url:'chrome-extension://qa/search.html?comparison=search1'});
 expect(mocks.start.mock.calls[0]?.[1][0].variant.technical.videoBitrate).toBeNull();
 expect(mocks.unlock).not.toHaveBeenCalled();
});
