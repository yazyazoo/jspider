import config from './config.json';
import {normalizeAmuleBaseUrl} from './client';
import {createAmuleFrameBridge} from './frame-bridge';
export async function prepareAmuleWebUi(base:string,scripting=chrome.scripting):Promise<void>{
  const url=new URL(normalizeAmuleBaseUrl(base)),match=url.protocol+'//'+url.hostname+'/*';
  const [existing]=await scripting.getRegisteredContentScripts({ids:[config.scriptId]});
  if(existing?.matches?.length===1&&existing.matches[0]===match&&existing.js?.[0]===config.scriptFile)return;
  if(existing)await scripting.unregisterContentScripts({ids:[config.scriptId]});
  await scripting.registerContentScripts([{id:config.scriptId,matches:[match],js:[config.scriptFile],allFrames:true,runAt:'document_idle',persistAcrossSessions:false}]);
}
export async function openAmuleFrame(frame:HTMLIFrameElement,base:string,query:string|null,signal:AbortSignal):Promise<void>{
  const initial=new URL(base);await prepareAmuleWebUi(initial.origin+initial.pathname);if(signal.aborted)throw new DOMException('Interrotto','AbortError');
  const nonce=crypto.randomUUID();
  const bridge=createAmuleFrameBridge(frame,base,nonce);
  let timer:ReturnType<typeof setTimeout>|undefined;
  let abort:(()=>void)|undefined;
  try{
    const url=new URL(base);url.searchParams.set(config.refreshParameter,nonce);
    frame.hidden=false;frame.src=url.href;
    await Promise.race([
      query===null?bridge.ready():bridge.search(query),
      new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('WebUI aMule non pronta o ricerca non verificata. Controlla il riquadro prima di ripetere la ricerca.')),config.bridgeTimeoutMs);abort=()=>reject(new DOMException('Interrotto','AbortError'));signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();}),
    ]);
  }finally{if(timer)clearTimeout(timer);if(abort)signal.removeEventListener('abort',abort);bridge.dispose();}
}
