// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {createAmuleFrameBridge} from '../../src/amule/frame-bridge';
import config from '../../src/amule/config.json';
it('accepts replies only from the configured origin, exact frame and matching request',async()=>{
 document.body.innerHTML='<iframe></iframe>';const frame=document.querySelector('iframe')!;
 const bridge=createAmuleFrameBridge(frame,'https://amule.example','navigation-1');
 const send=vi.spyOn(frame.contentWindow!,'postMessage');
 const result=bridge.search('Alien');
 window.dispatchEvent(new MessageEvent('message',{origin:'https://evil.example',source:frame.contentWindow,data:{channel:config.channel,nonce:'navigation-1',type:'ready'}}));
 expect(send).not.toHaveBeenCalled();
 window.dispatchEvent(new MessageEvent('message',{origin:'https://amule.example',source:frame.contentWindow,data:{channel:config.channel,nonce:'old-navigation',type:'ready'}}));
 expect(send).not.toHaveBeenCalled();
 window.dispatchEvent(new MessageEvent('message',{origin:'https://amule.example',source:frame.contentWindow,data:{channel:config.channel,nonce:'navigation-1',type:'ready'}}));
 await vi.waitFor(()=>expect(send).toHaveBeenCalledOnce());
 const request=send.mock.calls[0]![0] as {id:string};let done=false;void result.then(()=>{done=true;});
 window.dispatchEvent(new MessageEvent('message',{origin:'https://amule.example',source:window,data:{channel:config.channel,nonce:'navigation-1',type:'result',id:request.id,ok:true}}));
 await Promise.resolve();expect(done).toBe(false);
 window.dispatchEvent(new MessageEvent('message',{origin:'https://amule.example',source:frame.contentWindow,data:{channel:config.channel,nonce:'navigation-1',type:'result',id:request.id,ok:true}}));
 await result;bridge.dispose();
});
