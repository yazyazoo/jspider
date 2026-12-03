// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {installAmuleWebUiBridge} from '../../src/amule/webui-entry';
import config from '../../src/amule/config.json';
it('accepts only its parent extension and navigation nonce and submits duplicate requests once',async()=>{
 let listener:(event:MessageEvent)=>void=()=>{};const parent={postMessage:vi.fn()};
 const owner={parent,addEventListener:vi.fn((_type:string,fn:(event:MessageEvent)=>void)=>{listener=fn;}),removeEventListener:vi.fn()} as unknown as Window;
 const ports={ready:vi.fn(async()=>{}),search:vi.fn(async(_query:string)=>{})};
 const remove=installAmuleWebUiBridge(owner,'chrome-extension://jspider','nav-1',ports);
 const data={channel:config.channel,nonce:'nav-1',type:'search',id:'request-1',query:'Alien'};
 const deliver=(origin:string,source:unknown,payload:unknown)=>listener({origin,source,data:payload} as MessageEvent);
 deliver('https://evil.example',parent,data);deliver('chrome-extension://jspider',window,data);deliver('chrome-extension://jspider',parent,{...data,nonce:'old-nav'});
 expect(ports.search).not.toHaveBeenCalled();
 deliver('chrome-extension://jspider',parent,data);deliver('chrome-extension://jspider',parent,data);
 await vi.waitFor(()=>expect(parent.postMessage.mock.calls.filter(call=>(call[0] as {type?:string}).type==='result')).toHaveLength(2));
 expect(ports.search).toHaveBeenCalledOnce();expect(ports.search).toHaveBeenCalledWith('Alien');
 expect(parent.postMessage.mock.calls.every(call=>call[1]==='chrome-extension://jspider')).toBe(true);remove();expect(owner.removeEventListener).toHaveBeenCalledOnce();
});
