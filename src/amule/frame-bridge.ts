import config from './config.json';
export function createAmuleFrameBridge(frame:HTMLIFrameElement,base:string,nonce:string){
  const owner=frame.ownerDocument.defaultView!,origin=new URL(base).origin;
  let isReady=false,closed=false;
  const waiting=new Set<{resolve:()=>void;reject:(reason:Error)=>void}>();
  const requests=new Map<string,{resolve:()=>void;reject:(reason:Error)=>void}>();
  const message=(event:MessageEvent)=>{
    if(event.origin!==origin||event.source!==frame.contentWindow||event.data?.channel!==config.channel||event.data.nonce!==nonce)return;
    if(event.data.type==='ready'){isReady=true;for(const waiter of waiting)waiter.resolve();waiting.clear();}
    if(event.data.type==='result'&&typeof event.data.id==='string'){
      const task=requests.get(event.data.id);if(!task)return;requests.delete(event.data.id);
      if(event.data.ok===true)task.resolve();else task.reject(new Error(typeof event.data.error==='string'?event.data.error:'Ricerca aMule non verificata. Controlla la WebUI prima di ripetere.'));
    }
  };
  owner.addEventListener('message',message);
  const ready=async()=>{if(closed)throw new Error('WebUI aMule chiusa.');if(!isReady)await new Promise<void>((resolve,reject)=>waiting.add({resolve,reject}));};
  const search=async(query:string)=>{
    await ready();if(closed)throw new Error('WebUI aMule chiusa.');
    const id=crypto.randomUUID();await new Promise<void>((resolve,reject)=>{requests.set(id,{resolve,reject});frame.contentWindow!.postMessage({channel:config.channel,nonce,type:'search',id,query},origin);});
  };
  return {ready,search,dispose(){closed=true;owner.removeEventListener('message',message);const error=new Error('Collegamento WebUI aMule terminato.');for(const task of [...waiting,...requests.values()])task.reject(error);waiting.clear();requests.clear();}};
}
