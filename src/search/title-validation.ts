import {renderCandidateCards} from '../sidebar/candidates';
import {createMediaIdField,candidateImdbId} from '../ui/media-id-field';
import {parseMediaIdentifier} from '../domain/media-id';
import type {TmdbCandidate,TmdbSearchInput,TmdbSearchResult} from '../domain/tmdb';
import type {MediaRatings} from '../domain/media-ratings';
import type {ConfirmedSearchTitle} from './query-form';
interface Ports {
 lookup(input:TmdbSearchInput):Promise<TmdbSearchResult>;
 enrich?(candidates:readonly TmdbCandidate[]):Promise<ReadonlyMap<number,MediaRatings>>;
 sourceImdbId():string;
 accepted?(candidate:TmdbCandidate,fallback:boolean):void;
 invalidated?():void;
 changed():void;
}
export function initializeTitleValidation(root:Document,ports:Ports){
 const element=<T extends HTMLElement>(id:string)=>root.getElementById(id) as T;
 const form=element<HTMLFormElement>('search-form');
 const fields={form,title:element<HTMLInputElement>('title'),year:element<HTMLInputElement>('year'),kind:element<HTMLSelectElement>('media-kind'),identifier:element<HTMLInputElement>('media-id')};
 const mediaId=createMediaIdField(fields),phase=element('title-validation'),results=element('title-results'),status=element('title-status');
 const imdb=element<HTMLButtonElement>('imdb-search'),tmdb=element<HTMLButtonElement>('tmdb-search');
 let confirmed:ConfirmedSearchTitle|null=null,candidates:TmdbCandidate[]=[],selected:TmdbCandidate|null=null,ratings:ReadonlyMap<number,MediaRatings>=new Map();
 let generation=0,busy=false,confirmedSignature='',resultsSignature='',lookupImdb='';
 const signature=()=>JSON.stringify([fields.title.value,fields.year.value,fields.kind.value,fields.identifier.value]);
 const valid=()=>confirmed!==null&&confirmedSignature===signature();
 function render(){
  phase.classList.toggle('validated-phase',valid());
  imdb.disabled=busy;tmdb.disabled=busy;
  renderCandidateCards(results,candidates,valid()?selected?.id??null:null,{validate:c=>{void accept(c,false);},fallback:c=>{void accept(c,true);}},ratings);
 }
 function invalidate(){generation++;busy=false;confirmed=null;selected=null;candidates=[];ratings=new Map();lookupImdb='';mediaId.sync();status.textContent='Convalida il titolo per abilitare la fase 2.';render();ports.invalidated?.();ports.changed();}
 async function accept(candidate:TmdbCandidate,fallback:boolean,automatic=false){
  if((busy&&!automatic)||resultsSignature!==signature()||!candidates.includes(candidate))return;
  if(fallback&&!/^\d{4}$/.test(candidate.year))return;
  let imdbId=candidateImdbId(candidate)||ratings.get(candidate.id)?.imdbId||lookupImdb;
  if(!fallback&&!imdbId){
   const before=signature(),token=++generation;busy=true;status.textContent='Risoluzione degli ID IMDb/TMDB…';render();ports.changed();
   try{
    const result=await ports.lookup({title:'',year:'',mediaKind:candidate.mediaKind,imdbId:'',mode:'auto',identifier:String(candidate.id)});
    if(token!==generation||before!==signature())return;
    const exact=result.candidates.find(item=>item.id===candidate.id&&item.mediaKind===candidate.mediaKind);
    if(exact)imdbId=candidateImdbId(exact);
   }catch{/* TMDB identity remains valid even when no IMDb mapping exists. */}
   finally{if(token===generation)busy=false;}
   if(token!==generation||before!==signature())return;
  }
  mediaId.apply(candidate);selected=candidate;
  confirmed={title:candidate.title,year:candidate.year,mediaKind:candidate.mediaKind,...(!fallback?{tmdbId:candidate.id,...(imdbId?{imdbId}:{})}:{})};
  confirmedSignature=signature();resultsSignature=confirmedSignature;
  status.textContent='Convalidato: '+candidate.title+(candidate.year?' ('+candidate.year+')':'')+(fallback?' · titolo e anno':' · TMDB '+candidate.id);
  render();ports.accepted?.(candidate,fallback);ports.changed();
 }
 async function search(mode:TmdbSearchInput['mode'],autoAcceptTmdbId?:number){
  let input:TmdbSearchInput;
  try {input=mediaId.read(mode,ports.sourceImdbId());}
  catch(reason){status.textContent=reason instanceof Error?reason.message:String(reason);return;}
  if(!input.identifier&&(!fields.title.value.trim()||!form.reportValidity())){status.textContent='Inserisci un titolo o un ID IMDb/TMDB.';return;}
  const before=signature(),token=++generation;confirmed=null;selected=null;candidates=[];ratings=new Map();busy=true;
  status.textContent=input.identifier?'Ricerca dell’ID in corso…':'Ricerca del titolo in corso…';render();ports.changed();
  try{
   const result=await ports.lookup(input);
   if(token!==generation||before!==signature())return;
   if(!Array.isArray(result?.candidates))throw new Error('Risposta metadati non valida. Riprova la ricerca del titolo.');
   candidates=result.candidates;lookupImdb='';
   if(result.method==='imdb')lookupImdb=input.imdbId;
   if(input.identifier){const parsed=parseMediaIdentifier(input.identifier,input.mediaKind);if(parsed.source==='imdb')lookupImdb=parsed.id;}
   if(input.identifier&&candidates.length===1)mediaId.apply(candidates[0]!);
   resultsSignature=signature();
   status.textContent=candidates.length?candidates.length+' candidati trovati · convalida il titolo corretto.':'Nessun candidato trovato. Modifica titolo o anno e ripeti la ricerca.';
   const expectedSignature=resultsSignature,current=[...candidates];
   if(current.length&&ports.enrich)void ports.enrich(current).then(result=>{
    if(token!==generation||expectedSignature!==resultsSignature)return;
    ratings=result;render();ports.changed();
   }).catch(()=>undefined);
   if(autoAcceptTmdbId!==undefined){
    const exact=candidates.length===1&&candidates[0]!.id===autoAcceptTmdbId&&candidates[0]!.mediaKind===input.mediaKind?candidates[0]:null;
    if(!exact)throw new Error('TMDB non ha confermato l’identificativo Seer.');
    void accept(exact,false,true);
   }
  }catch(reason){if(token===generation)status.textContent=reason instanceof Error?reason.message:String(reason);}
  finally{if(token===generation){busy=false;render();ports.changed();}}
 }
 const submit=(event:Event)=>{event.preventDefault();void search('title');};
 const fromImdb=()=>{void search('auto');};
 form.addEventListener('submit',submit);imdb.addEventListener('click',fromImdb);
 const identityFields=[fields.title,fields.year,fields.kind,fields.identifier];
 for(const field of identityFields)field.addEventListener('input',invalidate);
 status.textContent='Convalida il titolo per abilitare la fase 2.';render();
 return {
  get valid(){return valid();},
  identity():ConfirmedSearchTitle|null{return valid()?{...confirmed!}:null;},
  sync(){mediaId.sync();},
  acceptReference(identity:ConfirmedSearchTitle){
   generation++;busy=false;fields.title.value=identity.title;fields.year.value=identity.year;fields.kind.value=identity.mediaKind;fields.identifier.value='';mediaId.sync();
   confirmed={...identity};confirmedSignature=signature();candidates=[];ratings=new Map();selected=null;
   status.textContent='Convalidato: '+identity.title+(identity.year?' ('+identity.year+')':'')+(identity.tmdbId?' · TMDB '+identity.tmdbId:'');render();ports.changed();
  },
  resolveTmdbReference(identity:ConfirmedSearchTitle&{tmdbId:number}){
   generation++;busy=false;confirmed=null;selected=null;candidates=[];ratings=new Map();lookupImdb='';
   fields.title.value=identity.title;fields.year.value=identity.year;fields.kind.value=identity.mediaKind;fields.identifier.value=String(identity.tmdbId);mediaId.sync();
   return search('auto',identity.tmdbId);
  },
  dispose(){generation++;form.removeEventListener('submit',submit);imdb.removeEventListener('click',fromImdb);for(const field of identityFields)field.removeEventListener('input',invalidate);},
 };
}
