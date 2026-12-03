import type {GlobalSearchState} from '../contracts';
import {canAutoUnlock,unlockKey} from './targets';
interface QueuePorts {run(id:string,offerId:string):Promise<GlobalSearchState|null>;onState(state:GlobalSearchState):void;onBusy(offerId:string|null):void;onError(offerId:string,message:string):void}
/** Lives only with the comparison page. Closing it prevents any subsequent account action. */
export class ComparisonQueue {
 private state:GlobalSearchState|null=null;
 private running=false;
 private generation=0;
 private failures=new Set<string>();
 private stopped=new Set<string>();
 constructor(private readonly ports:QueuePorts){}
 update(state:GlobalSearchState|null):void{
  this.state=state;
  if(this.running||!state?.comparison||this.stopped.has(state.id)||state.comparison.stopped||Object.values(state.comparison.attempts).some(attempt=>attempt.status==='running'))return;
  const next=state.sites.flatMap(site=>site.offers).find(offer=>!this.failures.has(state.id+'|'+unlockKey(offer))&&canAutoUnlock(state,offer));
  if(!next)return;
  this.running=true;
  const token=this.generation,id=state.id;
  this.ports.onBusy(next.id);
  void (async()=>{
   try{
    const result=await this.ports.run(id,next.id);
    if(token!==this.generation)return;
    if(!result)throw new Error('Confronto non più disponibile.');
    // A disconnected reply is never retried, even when its persisted claim could not be read.
    this.failures.add(id+'|'+unlockKey(next));
    if(this.stopped.has(id)&&result.comparison)result.comparison.stopped=true;
    this.state=result;this.ports.onState(result);
   }catch(error){
    if(token!==this.generation)return;
    this.failures.add(id+'|'+unlockKey(next));this.ports.onError(next.id,error instanceof Error?error.message:String(error));
   }finally{
    this.running=false;
    if(token===this.generation){this.ports.onBusy(null);this.update(this.state);}
   }
  })();
 }
 stop():void{if(this.state)this.stopped.add(this.state.id);}
 dispose():void{this.generation++;this.state=null;}
}
