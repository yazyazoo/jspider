// @vitest-environment jsdom
import {describe,it,expect,vi,afterEach} from 'vitest';
import {diagnosticSnapshot,installSearchDiagnostics} from '../src/search/diagnostics';
afterEach(()=>vi.unstubAllGlobals());
describe('read-only global page diagnostics',()=>{
 it('captures live form values and messages without executing actions or exposing passwords',()=>{
 document.documentElement.innerHTML='<head><title>Search</title></head><body><input value="old"><input type="password" value="secret"><input id="api-token" value="plain-secret"><textarea name="credential">textarea-secret</textarea><select><option>a</option><option>b</option></select><p role="alert">Timeout</p><script>secretScript</script></body>';
 const input=document.querySelector('input')!;input.value='Coutures';document.querySelector('select')!.value='b';
 const result=diagnosticSnapshot(document,'chrome-extension://'+ 'a'.repeat(32)+'/search.html',null);
 expect(result.html).toContain('value="Coutures"');expect(result.html).toContain('Timeout');
 expect(result.html).not.toContain('secret');expect(result.html).not.toContain('api-token');expect(result.html).not.toContain('credential');expect(result.html).toContain('selected');
 expect(input.value).toBe('Coutures');expect(document.querySelector('script')).not.toBeNull();
 });
 it('removes secret containers without shifting later public control values',()=>{
  document.documentElement.innerHTML='<head><title>Search</title></head><body><div data-secret><input id="opaque" value="nested-secret"></div><input id="public-query" value="old"></body>';
  const publicInput=document.querySelector<HTMLInputElement>('#public-query')!;publicInput.value='Piedone';
  const result=diagnosticSnapshot(document,'chrome-extension://'+'a'.repeat(32)+'/search.html',null);
  expect(result.html).toContain('id="public-query" value="Piedone"');
  expect(result.html).not.toContain('nested-secret');
  expect(result.html).not.toContain('data-secret');
 });
 it('ignores commands outside the fixed read-only protocol',()=>{
 let handler:Parameters<typeof chrome.runtime.onMessageExternal.addListener>[0]|undefined;
 const api={runtime:{onMessageExternal:{addListener:(value:typeof handler)=>{handler=value;}}}} as unknown as typeof chrome;
 installSearchDiagnostics(()=>null,api,document);
 const reply=vi.fn();expect(handler!({action:'settings.get'},{} as chrome.runtime.MessageSender,reply)).toBeUndefined();expect(reply).not.toHaveBeenCalled();
 });
});

describe('diagnostic authorization',()=>{
 const id='a'.repeat(32),bridge='b'.repeat(32);
 async function request(senderId:string,configured:string,pathname='/search.html',action='jspider.page.read',tabId=41){
  let handler:Parameters<typeof chrome.runtime.onMessageExternal.addListener>[0]|undefined;
  const api={runtime:{id,getURL:(path:string)=>'chrome-extension://'+id+'/'+path,onMessageExternal:{addListener:(value:typeof handler)=>{handler=value;}}},tabs:{getCurrent:async()=>({id:41})}} as unknown as typeof chrome;
  const root={location:{href:'chrome-extension://'+id+pathname},documentElement:document.documentElement,title:'Search',querySelectorAll:document.querySelectorAll.bind(document)} as unknown as Document;
  const getState=vi.fn(()=>null),reply=vi.fn();
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({diagnosticBridgeExtensionId:configured}))));
  installSearchDiagnostics(getState,api,root);
  handler!({action,tabId},{id:senderId} as chrome.runtime.MessageSender,reply);
  if(tabId===41)await vi.waitFor(()=>expect(reply).toHaveBeenCalled());
  else await new Promise(resolve=>setTimeout(resolve,0));
  return {reply,getState};
 }
 it('allows the configured companion to read only the global page',async()=>{
  document.documentElement.innerHTML='<head><title>Search</title></head><body><p>Visible error</p></body>';
  const {reply,getState}=await request(bridge,bridge);
  expect(reply.mock.calls[0]?.[0]).toMatchObject({ok:true,data:{source:'extension-dom'}});
  expect(getState).toHaveBeenCalledTimes(1);
 });
 it('keeps the legacy search command on the global page',async()=>{
  const {reply}=await request(bridge,bridge,'/search.html','jspider.search.read');
  expect(reply.mock.calls[0]?.[0]).toMatchObject({ok:true});
 });
 it('denies another extension before capturing page state',async()=>{
  const {reply,getState}=await request('c'.repeat(32),bridge);
  expect(reply.mock.calls[0]?.[0]).toMatchObject({ok:false});expect(getState).not.toHaveBeenCalled();
 });
 it('does not expose the sidebar or settings pages',async()=>{
  const {reply,getState}=await request(bridge,bridge,'/sidebar.html');
  expect(reply.mock.calls[0]?.[0]).toMatchObject({ok:false});expect(getState).not.toHaveBeenCalled();
 });
 it('does not reply from a different tab',async()=>{
  const {reply,getState}=await request(bridge,bridge,'/search.html','jspider.page.read',99);
  expect(reply).not.toHaveBeenCalled();expect(getState).not.toHaveBeenCalled();
 });
});
