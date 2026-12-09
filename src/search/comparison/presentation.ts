import type {GlobalSearchState} from '../contracts';
import type {ComparisonAnalysis} from './model';
import {needsComparisonRead,unlockKey} from './targets';
import {videoBitrate} from '../../domain/video-comparison';
const rate=(value:number)=>(value/1e6).toLocaleString('it-IT',{maximumFractionDigits:2})+' Mb/s';
export function renderComparisonPanel(root:HTMLElement,state:GlobalSearchState|null,analysis:ComparisonAnalysis|null,busy:boolean):void{
 root.hidden=!state?.comparison;if(!state?.comparison||!analysis)return;
 const doc=root.ownerDocument;
 root.querySelector('[data-comparison-status]')!.textContent=(analysis.complete?'Confronto completato':'Confronto parziale')+' · '+analysis.improvedIds.length+(analysis.improvedIds.length===1?' miglioramento disponibile':' miglioramenti disponibili');
 root.querySelector('[data-comparison-progress]')!.textContent=state.comparison.stopped?'Letture automatiche interrotte. Puoi scegliere e importare i risultati disponibili.':busy?'Ringraziamento e rilettura MediaInfo in corso…':state.done&&state.comparison.reference.some(ref=>!videoBitrate(ref.variant.technical))?'Bitrate video medio non disponibile per alcune versioni attuali. Per queste versioni scegli i risultati manualmente.':analysis.complete?'Lettura conclusa. Conferma la selezione prima di importare.':'Gli articoli corrispondenti con MediaInfo nascosti vengono letti uno alla volta. Il sito può consumare crediti.';
 const list=root.querySelector('[data-comparison-slots]')!;list.replaceChildren();
 for(const slot of analysis.slots){
  const item=doc.createElement('li');item.className=slot.best?'comparison-improved':'';
  const current=slot.current.map(ref=>ref.siteName+' · '+(ref.variant.technical.codec||'Video')+' '+(videoBitrate(ref.variant.technical)?rate(videoBitrate(ref.variant.technical)):'bitrate non disponibile')).join(' / ');
  item.textContent=slot.label+' · Attuale: '+current+(slot.best?' → Proposta: '+slot.best.siteName+' · '+slot.best.variant.technical.codec+' '+rate(videoBitrate(slot.best.variant.technical)):' · Mantieni attuale');
  list.append(item);
 }
 const failures=state.sites.flatMap(site=>site.offers).filter(offer=>state.comparison!.attempts[unlockKey(offer)]?.status==='failed'&&needsComparisonRead(state,offer));
 root.querySelector('[data-comparison-errors]')!.textContent=failures.length?failures.length+' letture non riuscite. Nessun retry automatico: verifica i messaggi negli articoli.':'';
 const use=root.querySelector<HTMLButtonElement>('[data-comparison-use]')!;use.disabled=busy||!analysis.improvedIds.length;
 root.querySelector<HTMLButtonElement>('[data-comparison-originals]')!.disabled=busy;
 root.querySelector<HTMLButtonElement>('[data-comparison-stop]')!.disabled=Boolean(state.comparison.stopped);
}
export function comparisonBadge(document:Document,text:string|undefined):HTMLElement|null{
 if(!text)return null;const span=document.createElement('span');span.className='badge comparison-mark';span.dataset.comparison=text;span.textContent=text;return span;
}
