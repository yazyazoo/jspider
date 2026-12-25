import config from './config.json';
import {launchNativeAmuleSearch,waitForAmuleInterface} from './webui';
import { hideAmuleMdAudio } from './audio-md';
interface NativePorts { ready():Promise<void>; search(query:string):Promise<void> }
export function installAmuleWebUiBridge(owner:Window,parentOrigin:string,nonce:string,ports:NativePorts={ready:()=>waitForAmuleInterface(owner.document),search:query=>launchNativeAmuleSearch(owner.document,query)}):()=>void {
  const runs=new Map<string,Promise<{ok:boolean;error?:string}>>();
  let clearAudioFilter: (() => void) | undefined;
  const reply=(value:Record<string,unknown>)=>owner.parent.postMessage({channel:config.channel,nonce,...value},parentOrigin);
  const ready=ports.ready();
  const announce=()=>{void ready.then(()=>reply({type:'ready'}),()=>undefined);};
  const listener=(event:MessageEvent)=>{
    if(event.source!==owner.parent||event.origin!==parentOrigin||event.data?.channel!==config.channel||event.data.nonce!==nonce)return;
    if(event.data.type==='ping'){announce();return;}
    if (event.data.type === 'audio-md-filter') {
      const { enabled, title } = event.data;
      if (typeof enabled !== 'boolean' || typeof title !== 'string' || title.length > config.maxQueryLength) return;
      clearAudioFilter?.();
      clearAudioFilter = enabled ? hideAmuleMdAudio(owner.document, title) : undefined;
      return;
    }
    const {id,query}=event.data;
    if(event.data.type!=='search'||typeof id!=='string'||id.length>100||typeof query!=='string'||query.length>config.maxQueryLength)return;
    let run=runs.get(id);
    if(!run){
      if(runs.size>50){reply({type:'result',id,ok:false,error:'Riapri la WebUI aMule prima di avviare altre ricerche.'});return;}
      run=ports.search(query).then(()=>({ok:true}),reason=>({ok:false,error:reason instanceof Error?reason.message:'Ricerca aMule non verificata. Controlla la WebUI prima di ripetere.'}));
      runs.set(id,run);
    }
    void run.then(result=>reply({type:'result',id,...result}));
  };
  owner.addEventListener('message',listener);announce();
  return () => { owner.removeEventListener('message', listener); clearAudioFilter?.(); };
}
if(window.parent!==window){
  const nonce=new URL(location.href).searchParams.get(config.refreshParameter);
  if(nonce)installAmuleWebUiBridge(window,'chrome-extension://'+chrome.runtime.id,nonce);
}
