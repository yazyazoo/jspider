import { afterEach, describe, expect, it, vi } from 'vitest';
import { FilecryptSessions } from '../../src/background/filecrypt';
const url='https://filecrypt.cc/Container/638BC8E0AE.html';
function fixture(){
 const ownerUrl='https://oltreilparadiso.fans/film/film-bluray-1080ip/123-film.html';
 const tabs=new Map<number,{url:string;active:boolean}>([[1,{url:ownerUrl,active:false}]]);
 let saved:Record<string,{tabId:number;ownerUrl:string;url:string;createdAt:number}>={};
 let unlocked=false;let now=1000;
 const ports={
  getTab:vi.fn(async(id:number)=>{const tab=tabs.get(id);if(!tab)throw new Error('missing');return tab;}),
  createTab:vi.fn(async(url:string,_owner:number)=>{tabs.set(10,{url,active:true});return 10;}),
  removeTab:vi.fn(async(id:number)=>{tabs.delete(id);}),
  focusTab:vi.fn(async(_id:number)=>undefined),
  load:vi.fn(async()=>structuredClone(saved)),
  save:vi.fn(async(value:typeof saved)=>{saved=structuredClone(value);}),
  send:vi.fn(async()=>({ok:true,data:unlocked?{state:'ready',links:['https://filestore.me/abcdefghijkl']}:{state:'waiting',message:'Verify'}})),
  now:()=>now,
 };
 return {ports,tabs,sessions:new FilecryptSessions(ports),unlock(){unlocked=true;},expire(){now+=300001;}};
}
describe('Filecrypt owned verification tab',()=>{
 afterEach(()=>vi.unstubAllGlobals());
 it('accepts Global Search as the launcher and preserves its query string',async()=>{
  vi.stubGlobal('chrome',{runtime:{getURL:(path:string)=>'chrome-extension://qa/'+path.replace(/^\//,'')}});
  const {tabs,sessions,ports}=fixture();tabs.set(1,{url:'chrome-extension://qa/search.html?tmdbId=123',active:false});
  expect(await sessions.run(1,url,'prepare')).toMatchObject({state:'waiting'});
  expect(ports.createTab).toHaveBeenCalledWith(url,1);
 });
 it('opens only on explicit prepare and waits for a human without submitting a form',async()=>{
  const {ports,sessions}=fixture();
  expect(await sessions.run(1,url,'prepare')).toMatchObject({state:'waiting'});
  expect(ports.createTab).toHaveBeenCalledWith(url,1);
  expect(ports.send).not.toHaveBeenCalled();
  expect(await sessions.run(1,url,'check')).toMatchObject({state:'waiting'});
  expect(ports.send).toHaveBeenCalledWith(10,{target:'filecrypt',action:'read'});
  expect(ports.removeTab).not.toHaveBeenCalled();
 });
 it('reads unlocked links, closes only its own tab and returns to the article',async()=>{
  const {ports,sessions,unlock}=fixture();
  await sessions.run(1,url,'prepare');unlock();
  expect(await sessions.run(1,url,'check')).toEqual({
   state:'ready',links:['https://filestore.me/abcdefghijkl'],entryUrl:url,lastUnlockedUrl:url,
  });
  expect(ports.removeTab).toHaveBeenCalledWith(10);
  expect(ports.focusTab).toHaveBeenLastCalledWith(1);
 });
 it('survives worker restart and cancels without creating or reusing operator tabs',async()=>{
  const {ports,sessions}=fixture();
  await sessions.run(1,url,'prepare');
  await new FilecryptSessions(ports).run(1,url,'cancel');
  expect(ports.createTab).toHaveBeenCalledTimes(1);
  expect(ports.removeTab).toHaveBeenCalledWith(10);
  await sessions.run(1,url,'cancel');
  expect(ports.createTab).toHaveBeenCalledTimes(1);
 });
 it('refuses foreign URLs and stops if the verification tab navigated away',async()=>{
  const {ports,sessions,tabs}=fixture();
  await expect(sessions.run(1,'https://evil.example','prepare')).rejects.toThrow('non valida');
  expect(ports.createTab).not.toHaveBeenCalled();
  await sessions.run(1,url,'prepare');
  tabs.set(10,{url:'https://example.com',active:true});
  await expect(sessions.run(1,url,'check')).rejects.toThrow('cambiato');
  expect(ports.send).not.toHaveBeenCalled();
  expect(ports.removeTab).not.toHaveBeenCalled();
 });
 it('expires a stale verification explicitly instead of polling forever',async()=>{
  const {ports,sessions,expire}=fixture();
  await sessions.run(1,url,'prepare');expire();
  await expect(sessions.run(1,url,'check')).rejects.toThrow('scaduta');
  expect(ports.removeTab).toHaveBeenCalledWith(10);
 });
});
