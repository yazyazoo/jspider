import {AmuleClient} from './client';
import {openAmuleFrame} from './embed';
import {buildAmuleQuery} from './query';
import type {AmuleConnection,AmuleQuery,AmuleSession} from './contracts';
import config from './config.json';
interface PanelPorts {
  readQuery():Promise<AmuleQuery>;
  hideMdAudio?():boolean;
  loadConnection():Promise<AmuleConnection>;
  hasAccess(base:string):Promise<boolean>;
  requestAccess(base:string):Promise<boolean>;
  createClient?(connection:AmuleConnection):AmuleSession;
  showWebUi?(frame:HTMLIFrameElement,url:string,query:string|null,signal:AbortSignal):Promise<void>;
}
interface Operation {generation:number;client:AmuleSession;base:string;query:AmuleQuery|null;signal:AbortSignal}
export function initializeAmulePanel(root:Document,ports:PanelPorts):{refreshAudioFilter():void;dispose():void}{
  const el=<T extends HTMLElement>(id:string)=>root.getElementById(id) as T;
  const normal=el<HTMLButtonElement>('search-amule'),queryInput=el<HTMLInputElement>('amule-search-query'),italian=el<HTMLInputElement>('amule-ita'),open=el<HTMLButtonElement>('amule-open'),grant=el<HTMLButtonElement>('amule-authorize');
  const details=el<HTMLDetailsElement>('amule-results'),frame=el<HTMLIFrameElement>('amule-frame'),caption=el('amule-query'),status=el('amule-status'),error=el('amule-error');
  let busy=false,generation=0,attemptedOpen=false,controller:AbortController|undefined,pending:Operation|undefined;
  let current:{base:string;password:string;client:AmuleSession}|undefined;
  let audioTitle = '';
  function refreshAudioFilter(): void {
    if (!current || !frame.hasAttribute('src')) return;
    const url = new URL(frame.src);
    const nonce = url.searchParams.get(config.refreshParameter);
    if (!nonce || url.origin !== new URL(current.client.webUiUrl).origin) return;
    frame.contentWindow?.postMessage({ channel: config.channel, nonce, type: 'audio-md-filter',
      enabled: ports.hideMdAudio?.() ?? false, title: audioTitle }, url.origin);
  }
  function render():void{normal.disabled=busy;queryInput.disabled=busy;italian.disabled=busy;open.disabled=busy;grant.hidden=!pending;}
  function fail(reason:unknown,token:number):void{if(token!==generation)return;error.textContent=reason instanceof Error?reason.message:'Accesso aMule non riuscito.';error.hidden=false;status.textContent='Operazione non riuscita';}
  function finish(token:number):void{if(token===generation&&!pending){busy=false;render();}}
  async function execute(operation:Operation):Promise<void>{
    if(operation.generation!==generation)return;
    const {client,query,signal}=operation;status.textContent='Accesso aMule…';await client.connect(signal);
    if(operation.generation!==generation)return;
    status.textContent=query?'Avvio su Tutte le reti…':'Caricamento WebUI originale…';
    audioTitle = query?.title ?? '';
    await (ports.showWebUi??openAmuleFrame)(frame,client.webUiUrl,query?buildAmuleQuery(query).query:null,signal);
    if(operation.generation!==generation)return;
    refreshAudioFilter();
    status.textContent=query?'Avviata · Tutte le reti':'WebUI originale';
  }
  async function run(italianOnly?:boolean):Promise<void>{
    if(busy)return;busy=true;attemptedOpen=true;const token=++generation;controller=new AbortController();pending=undefined;
    error.hidden=true;details.open=true;status.textContent='Preparazione aMule…';render();
    try {
      const [metadata,connection]=await Promise.all([italianOnly===undefined?Promise.resolve(null):ports.readQuery(),ports.loadConnection()]);
      if(token!==generation)return;
      const manual=queryInput.value.trim();
      const query=metadata?{...metadata,...(manual?{queryText:manual}:{}),italianOnly:italianOnly===true}:null;
      if(query)caption.textContent=buildAmuleQuery(query).query;
      if(!current||current.base!==connection.amuleBaseUrl||current.password!==connection.amulePassword){
        current={base:connection.amuleBaseUrl,password:connection.amulePassword,client:ports.createClient?ports.createClient(connection):new AmuleClient(connection.amuleBaseUrl,connection.amulePassword)};
      }
      const operation={generation:token,client:current.client,base:connection.amuleBaseUrl,query,signal:controller!.signal};
      const allowed=await ports.hasAccess(connection.amuleBaseUrl);if(token!==generation)return;
      if(!allowed){pending=operation;status.textContent='Autorizzazione richiesta · premi Autorizza aMule';render();return;}
      await execute(operation);
    } catch(reason){fail(reason,token);} finally{finish(token);}
  }
  const authorize=()=>{
    const operation=pending;if(!operation)return;
    let permission:Promise<boolean>;
    try{permission=ports.requestAccess(operation.base);}catch(reason){pending=undefined;fail(reason,operation.generation);finish(operation.generation);return;}
    pending=undefined;render();
    void(async()=>{try{if(!await permission)throw new Error('Permesso di collegamento ad aMule non concesso.');await execute(operation);}catch(reason){fail(reason,operation.generation);}finally{finish(operation.generation);}})();
  };
  const search=()=>{void run(italian.checked);},openUi=()=>{void run();};
  const toggle=()=>{if(details.open&&!attemptedOpen&&!busy)openUi();};
  normal.addEventListener('click',search);open.addEventListener('click',openUi);grant.addEventListener('click',authorize);details.addEventListener('toggle',toggle);render();
  return {refreshAudioFilter,dispose(){generation++;controller?.abort();pending=undefined;current=undefined;normal.removeEventListener('click',search);open.removeEventListener('click',openUi);grant.removeEventListener('click',authorize);details.removeEventListener('toggle',toggle);}};
}
