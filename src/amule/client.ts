import type {AmuleSession} from './contracts';
import config from './config.json';
type Fetcher=(request:Request)=>Promise<Response>;
class AmuleError extends Error {}
export function normalizeAmuleBaseUrl(value:string):string {
  let url:URL;
  try {url=new URL(value.trim());}catch {throw new Error('URL base aMule non valido.');}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.search||url.hash
    ||(url.protocol==='http:'&&!['localhost','127.0.0.1'].includes(url.hostname))) throw new Error('URL base aMule non valido: usa HTTPS oppure HTTP su localhost.');
  return url.href.replace(/\/+$/,'');
}
export class AmuleClient implements AmuleSession {
  readonly webUiUrl:string;
  private readonly base:string;
  private login:Promise<void>|undefined;
  constructor(base:string,private readonly password:string,private readonly fetcher:Fetcher=request=>fetch(request),private readonly timeoutMs=config.timeoutMs){
    this.base=normalizeAmuleBaseUrl(base);
    if(!password || /^(?:INSERISCI_|YOUR_|REPLACE_)/i.test(password))throw new Error('Password aMule non configurata nelle impostazioni.');
    const ui=new URL(this.base+'/');ui.hash=config.webUiHash;this.webUiUrl=ui.href;
  }
  async connect(signal?:AbortSignal):Promise<void>{
    if(!this.login) this.login=(async()=>{
      const data=await this.request(config.loginPath,{password:this.password},signal);
      if(data.role==='guest')throw new AmuleError('La password aMule consente sola lettura: per cercare serve l’accesso admin.');
      if(data.role!=='admin')throw new AmuleError('aMule: risposta di accesso non valida.');
    })().finally(()=>{this.login=undefined;});
    await this.login;
  }
  private async request(path:string,body:unknown,signal?:AbortSignal):Promise<Record<string,unknown>>{
    const controller=new AbortController();let timedOut=false;
    const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)controller.abort();
    const timeout=setTimeout(()=>{timedOut=true;controller.abort();},this.timeoutMs);
    try {
      const response=await this.fetcher(new Request(this.base+path,{method:'POST',credentials:'include',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:controller.signal}));
      if(response.status===401||response.status===403){
        throw new AmuleError('Password aMule non valida o non autorizzata.');
      }
      if(response.status===429)throw new AmuleError('aMule ha limitato le richieste: attendi prima di riprovare.');
      if(!response.ok)throw new AmuleError('aMule: HTTP '+response.status+'.');
      let value:unknown;try{value=await response.json();}catch{throw new AmuleError('aMule: risposta JSON non valida.');}
      if(!value||typeof value!=='object'||Array.isArray(value))throw new AmuleError('aMule: risposta non valida.');
      return value as Record<string,unknown>;
    } catch(reason){
      if(reason instanceof AmuleError)throw reason;
      if(signal?.aborted)throw new DOMException('Operazione aMule interrotta.','AbortError');
      throw new AmuleError(timedOut?'Accesso aMule scaduto: verifica il server.':'aMule non raggiungibile. Verifica URL e collegamento.');
    } finally {clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
  }
}
