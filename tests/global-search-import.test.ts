import { beforeEach, describe, it, expect, vi } from 'vitest';
import { parseTechnicalReport } from '../src/domain/technical';
import type { GlobalOffer, GlobalSearchState, GlobalSelection } from '../src/search/contracts';
const mocks=vi.hoisted(()=>({getSearch:vi.fn(),siteTab:vi.fn()}));
vi.mock('../src/search/background',()=>({cancelGlobalSearch:vi.fn(async()=>undefined),getGlobalSearch:mocks.getSearch}));
vi.mock('../src/search/browser-transport',()=>({withSiteTab:mocks.siteTab}));
import { getCollection, importSearchSelection, handleCollectionPage, validateCollectionSubmission } from '../src/search/collection-background';
const offer=(id:string,articleId:string):GlobalOffer=>({
 id,siteId:'titanhd',siteName:'TitanHD',articleUrl:'https://titanhd.space/catalogo/'+articleId,sourceKey:id,
 snapshot:{title:'Alien',year:'1979',mediaKind:'movie',imdbId:'tt0078748'},
 variant:{key:id,packageName:id,password:'',links:[],linksLoaded:false,locked:true,technical:parseTechnicalReport('')},host:'locked'
});
let values:Record<string,unknown>;
let send:ReturnType<typeof vi.fn>;
beforeEach(()=>{
 values={};send=vi.fn();
 vi.stubGlobal('chrome',{runtime:{getURL:(path:string)=>'chrome-extension://test/'+path},
 storage:{session:{get:async(key:string)=>({[key]:values[key]}),set:async(items:Record<string,unknown>)=>Object.assign(values,structuredClone(items))}},
 tabs:{sendMessage:send}});
 mocks.siteTab.mockImplementation(async(_site:string,fn:(id:number)=>Promise<unknown>)=>fn(8));
 mocks.getSearch.mockResolvedValue({id:'search',query:{title:'Alien',year:'1979',mediaKind:'movie',profile:'4k1080',limitMbps:0},
 sites:[{siteId:'titanhd',siteName:'TitanHD',status:'complete',offers:[offer('a','1'),offer('b','2')]}],done:true} satisfies GlobalSearchState);
});
describe('global handoff',()=>{
 it('imports only explicit offer IDs and rejects forged selection',async()=>{
 const {url}=await importSearchSelection('search',['b']);
 const id=new URL(url).searchParams.get('collection')!;
 expect((await getCollection(id)).offers.map(x=>x.id)).toEqual(['b']);
 await expect(importSearchSelection('search',['foreign'])).rejects.toThrow(/Seleziona/);
 expect(send).not.toHaveBeenCalled();
 });
 it('thanks only selected sources, preserving unrelated candidates',async()=>{
 const {url}=await importSearchSelection('search',['a','b']);const id=new URL(url).searchParams.get('collection')!;
 send.mockImplementation(async(_tab:number,message:{url:string;variantKeys:string[]})=>({ok:true,data:{
 context:{siteId:'titanhd',siteName:'TitanHD',sourceUrl:message.url,title:'Alien',year:'1979',mediaKind:'movie',imdbId:'tt0078748',supportsThanks:true,
 variants:[{...offer('a','1').variant,locked:false,linksLoaded:true,links:['https://terabytez.org/aaaaaaaaaaaa/Alien.rar']}]},
 thanks:{thanked:['a'],already:[],failed:[]}
 }}));
 const result=await handleCollectionPage(id,'thank',['a']) as {context:{variants:unknown[]}};
 expect(send).toHaveBeenCalledTimes(1);expect(send.mock.calls[0]?.[1]).toMatchObject({url:'https://titanhd.space/catalogo/1',variantKeys:['a'],thank:true});
 expect(result.context.variants).toHaveLength(2);expect((await getCollection(id)).offers.find(x=>x.id==='b')?.variant.locked).toBe(true);
 });
 it('accepts supported hosts after import and blocks foreign keys or unavailable hosts',async()=>{
 const {url}=await importSearchSelection('search',['a']);const id=new URL(url).searchParams.get('collection')!;
 await expect(validateCollectionSubmission(id,[{...offer('a','1').variant,key:'unknown'}],['terabytez.org'])).rejects.toThrow(/Provenienza/);
 const mixed={...offer('a','1').variant,locked:false,linksLoaded:true,links:[
  'https://terabytez.org/aaaaaaaaaaaa/Alien.rar','https://filestore.me/bbbbbbbbbbbb/Alien.rar',
 ]};
 await expect(validateCollectionSubmission(id,[mixed],['filestore.me'])).resolves.toHaveLength(1);
 await expect(validateCollectionSubmission(id,[mixed],['filestore.me','terabytez.org'])).resolves.toHaveLength(1);
 await expect(validateCollectionSubmission(id,[{...mixed,links:['https://terabytez.org/aaaaaaaaaaaa/Alien.rar']}],['filestore.me','terabytez.org'])).resolves.toHaveLength(1);
 await expect(validateCollectionSubmission(id,[mixed],['unknown.example'])).rejects.toThrow(/host/i);
 await expect(validateCollectionSubmission(id,[{...mixed,links:['https://terabytez.org/aaaaaaaaaaaa/Alien.rar']}],['filestore.me'])).rejects.toThrow(/Filestore/i);
 expect(send).not.toHaveBeenCalled();
 });
});
