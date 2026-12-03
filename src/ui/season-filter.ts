import {readSeasonExclusions,availableSeasons,seasonLabel,seasonOf,type SeasonKey} from '../domain/season-filter';
export class SeasonFilter {
  private identity='';
  private excluded=new Set<SeasonKey>();
  private signature='';
  private disabled=false;
  constructor(private readonly root:HTMLElement,private readonly changed:()=>void) {root.hidden=true;}
  getExclusions():SeasonKey[]{return [...this.excluded];}
  restore(identity:string,excluded:readonly SeasonKey[]):void{
    this.identity=identity;this.excluded=new Set(readSeasonExclusions(excluded));this.signature='';
  }
  allows(item:unknown):boolean{return !this.excluded.has(seasonOf(item));}
  filter<T>(items:readonly T[]):T[]{return items.filter(item=>this.allows(item));}
  update(identity:string,items:readonly unknown[],disabled=false):void{
    if(this.identity!==identity){this.identity=identity;this.excluded.clear();}
    this.disabled=disabled;
    const seasons=availableSeasons(items);
    if(!seasons.length&&items.length&&this.excluded.size)seasons.push(null);
    const signature=JSON.stringify([identity,seasons,seasons.map(s=>!this.excluded.has(s)),disabled]);
    if(this.signature===signature)return;this.signature=signature;
    const focused=this.root.ownerDocument.activeElement instanceof HTMLElement
      ?(this.root.ownerDocument.activeElement as HTMLElement).dataset.season:undefined;
    this.root.hidden=!seasons.length;this.root.replaceChildren();if(!seasons.length)return;
    const doc=this.root.ownerDocument,fieldset=doc.createElement('fieldset'),legend=doc.createElement('legend');
    fieldset.className='season-filter';fieldset.disabled=disabled;legend.textContent='Stagioni';fieldset.append(legend);
    for(const season of seasons){
      const label=doc.createElement('label'),box=doc.createElement('input');box.type='checkbox';box.dataset.season=season===null?'unknown':String(season);box.checked=!this.excluded.has(season);
      label.className='season-choice';label.append(box,doc.createTextNode(seasonLabel(season)));
      box.addEventListener('change',()=>{if(this.disabled)return;if(box.checked)this.excluded.delete(season);else this.excluded.add(season);this.signature='';this.update(this.identity,items,this.disabled);this.changed();});fieldset.append(label);
    }
    const all=doc.createElement('button');all.type='button';all.className='secondary season-all';all.textContent='Tutte';all.title='Mostra e confronta tutte le stagioni';all.disabled=!this.excluded.size;
    all.addEventListener('click',()=>{if(this.disabled)return;this.excluded.clear();this.signature='';this.update(this.identity,items,this.disabled);this.changed();});fieldset.append(all);this.root.append(fieldset);
    if(focused!==undefined)[...this.root.querySelectorAll<HTMLInputElement>('[data-season]')].find(box=>box.dataset.season===focused)?.focus({preventScroll:true});
  }
}
