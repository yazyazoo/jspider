import {describe,it,expect,vi} from 'vitest';
import {installActionSearchMenu} from '../../src/background/action-menu';
describe('global search icon menu',()=>{
 it('registers an action-only menu that opens a blank search from any page',async()=>{
  let installed:(()=>void)|undefined,clicked:((info:{menuItemId:string})=>void)|undefined;
  const create=vi.fn((_properties:unknown,done:()=>void)=>done());
  const open=vi.fn(async()=>({id:1}));
  const api={runtime:{getURL:(path:string)=>'chrome-extension://test/'+path,onInstalled:{addListener:(listener:()=>void)=>{installed=listener;}},onStartup:{addListener:vi.fn()}},
   contextMenus:{create,onClicked:{addListener:(listener:typeof clicked)=>{clicked=listener;}}},tabs:{create:open}} as unknown as typeof chrome;
  installActionSearchMenu(api);installed!();
  expect(create.mock.calls[0]?.[0]).toMatchObject({title:'Ricerca globale',contexts:['action']});
  clicked!({menuItemId:'unrelated'});expect(open).not.toHaveBeenCalled();
  clicked!({menuItemId:'jspider-global-search'});await Promise.resolve();
  expect(open).toHaveBeenCalledWith({url:'chrome-extension://test/search.html'});
 });
});
