import {describe,it,expect,vi} from 'vitest';
import {installActionSearchMenu} from '../../src/background/action-menu';
describe('global search icon menu',()=>{
 it('registers search, log, settings, Follow and width actions below the extension icon',async()=>{
  let installed:(()=>void)|undefined;
  let clicked:((info:{menuItemId:string},tab?:{id?:number;url?:string})=>void)|undefined;
  const create=vi.fn((_properties:unknown,done?:()=>void)=>done?.());
  const open=vi.fn(async()=>({id:1}));
  const sendMessage=vi.fn(async()=>({ok:true}));
  const api={runtime:{getURL:(path:string)=>'chrome-extension://test/'+path,onInstalled:{addListener:(listener:()=>void)=>{installed=listener;}},onStartup:{addListener:vi.fn()}},
   storage:{local:{get:vi.fn(async()=>({'jspider.overlayWidth':520}))}},
   contextMenus:{removeAll:vi.fn(async()=>undefined),create,onClicked:{addListener:(listener:typeof clicked)=>{clicked=listener;}}},tabs:{create:open,sendMessage}} as unknown as typeof chrome;
  const readFollowSettings=vi.fn()
   .mockResolvedValueOnce({followBaseUrl:'https://follow.example'})
   .mockResolvedValueOnce({followBaseUrl:''});
  installActionSearchMenu(api,readFollowSettings);installed!();
  await vi.waitFor(()=>expect(create).toHaveBeenCalledTimes(11));
  const properties=create.mock.calls.map(call=>call[0]) as Array<Record<string,unknown>>;
  expect(properties).toContainEqual(expect.objectContaining({id:'jspider-global-search',title:'Ricerca globale',contexts:['action']}));
  expect(properties).toContainEqual(expect.objectContaining({id:'jspider-quick-log',title:'Log JSON',contexts:['action']}));
  expect(properties).toContainEqual(expect.objectContaining({id:'jspider-settings',title:'Impostazioni',contexts:['action']}));
  expect(properties).toContainEqual(expect.objectContaining({id:'jspider-follow-webui',title:'Apri WebUI Follow',contexts:['action']}));
  expect(properties).toContainEqual(expect.objectContaining({id:'jspider-width',title:'Larghezza pagina',contexts:['action']}));
  expect(properties).toContainEqual(expect.objectContaining({id:'jspider-width-520',parentId:'jspider-width',type:'radio',checked:true}));
  clicked!({menuItemId:'unrelated'});expect(open).not.toHaveBeenCalled();
  clicked!({menuItemId:'jspider-global-search'});await Promise.resolve();
  expect(open).toHaveBeenCalledWith({url:'chrome-extension://test/search.html'});
  clicked!({menuItemId:'jspider-follow-webui'});
  await vi.waitFor(()=>expect(open).toHaveBeenCalledWith({url:'https://follow.example'}));
  clicked!({menuItemId:'jspider-follow-webui'});
  await vi.waitFor(()=>expect(open).toHaveBeenCalledWith({url:'https://follow.redprimrose.mov/'}));
  const tab={id:42,url:'https://titanhd.space/catalogo/14481'};
  clicked!({menuItemId:'jspider-quick-log'},tab);await Promise.resolve();
  expect(sendMessage).toHaveBeenCalledWith(42,{target:'content',action:'overlay.open',view:'log'});
  clicked!({menuItemId:'jspider-settings'},tab);await Promise.resolve();
  expect(sendMessage).toHaveBeenCalledWith(42,{target:'content',action:'overlay.open',view:'settings'});
  clicked!({menuItemId:'jspider-settings'},{id:43,url:'chrome-extension://test/search.html'});await Promise.resolve();
  expect(open).toHaveBeenCalledWith({url:'chrome-extension://test/sidebar.html?view=settings'});
  clicked!({menuItemId:'jspider-width-780'},tab);await Promise.resolve();
  expect(sendMessage).toHaveBeenCalledWith(42,{target:'content',action:'overlay.open',width:780});
 });

 it('does not mislabel a custom dragged width as a preset',async()=>{
  let installed:(()=>void)|undefined;
  const create=vi.fn((_properties:unknown,done?:()=>void)=>done?.());
  const api={runtime:{lastError:undefined,onInstalled:{addListener:(listener:()=>void)=>{installed=listener;}},onStartup:{addListener:vi.fn()}},
   storage:{local:{get:vi.fn(async()=>({'jspider.overlayWidth':615}))}},
   contextMenus:{removeAll:vi.fn(async()=>undefined),create,onClicked:{addListener:vi.fn()}},
   tabs:{create:vi.fn(),sendMessage:vi.fn()}} as unknown as typeof chrome;
  installActionSearchMenu(api);installed!();
  await vi.waitFor(()=>expect(create).toHaveBeenCalledTimes(11));
  const widths=create.mock.calls.map(call=>call[0] as chrome.contextMenus.CreateProperties)
   .filter(properties=>String(properties.id).startsWith('jspider-width-'));
  expect(widths.some(properties=>properties.checked===true)).toBe(false);
 });
});
