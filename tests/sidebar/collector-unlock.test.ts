// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { CollectorUnlockController } from '../../src/sidebar/collector-unlock';
import type { ReleaseVariant } from '../../src/domain/models';
import type { KeeplinksResult } from '../../src/collectors/keeplinks/protocol';

const url = 'https://www.keeplinks.org/p3/a9ps9cd2v242z';
const variant = {key:'version',collectors:[url]} as ReleaseVariant;
const ready = (container: string, links = ['https://filestore.me/abcdefghijkl']) => ({
  state:'ready' as const,links,entryUrl:container,lastUnlockedUrl:container,
});
describe('manual collector controls', () => {
  it.each([
    ['ControlC', 'controlc', 'https://controlc.com/ipv9jl71'],
    ['KeepShield', 'keepshield', 'https://www.keepshield.org/safe/1da28516'],
  ] as const)('offers %s as a direct read and applies its links without a challenge', async (label, provider, container) => {
    const article = 'https://hditaliabits.online/595750-i-due-volti-di-gennaio.html';
    const current = {key:provider,collectors:[container],links:[]} as unknown as ReleaseVariant;
    const card = document.createElement('article');
    const request = vi.fn().mockResolvedValue(ready(container));
    const resolved = vi.fn();
    let controller: CollectorUnlockController;
    const redraw = () => { card.replaceChildren(); controller.render(card, article, current, true); };
    controller = new CollectorUnlockController({request,redraw,isActive:()=>true,resolved});

    redraw();
    expect(card.querySelector('button')?.textContent).toBe('Leggi ' + label);
    card.querySelector('button')!.click();

    await vi.waitFor(() => expect(resolved).toHaveBeenCalledWith(
      article,
      provider,
      container,
      ['https://filestore.me/abcdefghijkl'],
      {type:provider,entryUrl:container,lastUnlockedUrl:container},
    ));
    expect(request).toHaveBeenCalledExactlyOnceWith(provider + '.prepare',{url:container});
    expect(controller.resolvedDeliveryPath(
      article,
      provider,
      ['https://filestore.me/abcdefghijkl'],
    )).toEqual({type:provider,entryUrl:container,lastUnlockedUrl:container});
  });

  it('rendering candidates never starts requests and an unselected version cannot unlock', () => {
    const request = vi.fn();
    const controller = new CollectorUnlockController({request,redraw:vi.fn(),isActive:()=>true,resolved:vi.fn()});
    const card = document.createElement('article');
    controller.render(card,'article',variant,false);
    expect(card.querySelector('button')?.disabled).toBe(true);
    controller.render(document.createElement('article'),'article',variant,true);
    expect(request).not.toHaveBeenCalled();
  });

  it('opens Keeplinks in its original tab and never mirrors the captcha inline', async () => {
    vi.useFakeTimers();
    try {
    const card=document.createElement('article');
    const request=vi.fn().mockResolvedValueOnce({state:'waiting',message:'Complete the challenge'})
      .mockResolvedValueOnce(ready(url));
    const resolved=vi.fn();
    let controller:CollectorUnlockController;
    const render=()=>{card.replaceChildren();controller.render(card,'article',variant,true);};
    controller=new CollectorUnlockController({request,redraw:render,isActive:()=>true,resolved});
    render();
    card.querySelector('button')!.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(card.textContent).toContain('Complete the challenge');
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('input')).toBeNull();
    expect(card.textContent).toContain('Apri verifica Keeplinks');
    await vi.advanceTimersByTimeAsync(1500);
    expect(resolved).toHaveBeenCalledWith('article','version',url,['https://filestore.me/abcdefghijkl'],{
      type:'keeplinks',entryUrl:url,lastUnlockedUrl:url,
    });
    expect(request.mock.calls.map(call=>call[0])).toEqual(['keeplinks.prepare','keeplinks.check']);
    } finally { vi.useRealTimers(); }
  });

  it('keeps success inside the resolved version after its unlock buttons disappear', async () => {
    const card=document.createElement('article');
    const otherCard=document.createElement('article');
    const current={key:'version',collectors:[url],links:[]} as unknown as ReleaseVariant;
    const other={key:'other',collectors:[url],links:[]} as unknown as ReleaseVariant;
    const request=vi.fn().mockResolvedValue(ready(url));
    let controller:CollectorUnlockController;
    const render=()=>{
      card.replaceChildren();otherCard.replaceChildren();
      controller.render(card,'article',current,true);
      controller.render(otherCard,'article',other,false);
    };
    controller=new CollectorUnlockController({request,redraw:render,isActive:(_identity,key)=>key==='version',
      resolved(_identity,_key,_url,links){current.links=links;current.collectors=[];}});
    render();card.querySelector('button')!.click();
    await vi.waitFor(()=>expect(card.textContent).toContain('1 link recuperato'));
    expect(card.querySelector('.collector-unlock-result')?.getAttribute('role')).toBe('status');
    expect(card.querySelector('button')).toBeNull();
    expect(otherCard.textContent).not.toContain('recuperati');
    render();
    expect(card.textContent).toContain('Nessun invio a JD o TaskFlow');
  });

  it('waits for manual Filecrypt verification, then applies links inside that version', async () => {
    vi.useFakeTimers();
    try {
      const filecrypt='https://filecrypt.cc/Container/638BC8E0AE.html';
      const current={key:'version',collectors:[filecrypt],links:[]} as unknown as ReleaseVariant;
      const card=document.createElement('article');
      const request=vi.fn().mockResolvedValueOnce({state:'waiting',message:'Complete the checkbox'})
        .mockResolvedValueOnce(ready(filecrypt));
      const resolved=vi.fn((_identity: string,_key: string,_url: string,links: string[])=>{current.links=links;current.collectors=[];});
      let controller:CollectorUnlockController;
      const render=()=>{card.replaceChildren();controller.render(card,'article',current,true);};
      controller=new CollectorUnlockController({request,redraw:render,isActive:()=>true,resolved});
      render();
      expect(card.textContent).toContain('Sblocca Filecrypt');
      expect(request).not.toHaveBeenCalled();
      card.querySelector('button')!.click();
      await vi.advanceTimersByTimeAsync(0);
      expect(card.textContent).toContain('Complete the checkbox');
      expect(card.querySelector('input')).toBeNull();
      expect(controller.busy()).toBe(true);
      await vi.advanceTimersByTimeAsync(1500);
      expect(request.mock.calls.map(call=>call[0])).toEqual(['filecrypt.prepare','filecrypt.check']);
      expect(resolved).toHaveBeenCalledWith('article','version',filecrypt,['https://filestore.me/abcdefghijkl'],{
        type:'filecrypt',entryUrl:filecrypt,lastUnlockedUrl:filecrypt,
      });
      expect(card.textContent).toContain('Filecrypt sbloccato: 1 link recuperato');
      expect(controller.busy()).toBe(false);
    } finally { vi.useRealTimers(); }
  });

  it('stops Filecrypt polling when the version is deselected', async () => {
    vi.useFakeTimers();
    try {
      const filecrypt='https://filecrypt.cc/Container/638BC8E0AE.html';
      const current={key:'version',collectors:[filecrypt],links:[]} as unknown as ReleaseVariant;
      const request=vi.fn().mockResolvedValue({state:'waiting' as const,message:'Verify'});
      const controller=new CollectorUnlockController({request,redraw:vi.fn(),isActive:()=>true,resolved:vi.fn()});
      const card=document.createElement('article');
      controller.render(card,'article',current,true);card.querySelector('button')!.click();
      await vi.advanceTimersByTimeAsync(0);
      controller.synchronize('article',new Set());
      await vi.advanceTimersByTimeAsync(5000);
      expect(request.mock.calls.map(call=>call[0])).toEqual(['filecrypt.prepare','filecrypt.cancel']);
    } finally { vi.useRealTimers(); }
  });

  it.each(['keeplinks','filecrypt'] as const)('does not let an old %s response cancel a replacement session', async provider => {
    const container=provider==='keeplinks'?url:'https://filecrypt.cc/Container/638BC8E0AE.html';
    const current={key:'version',collectors:[container],links:[]} as unknown as ReleaseVariant;
    type Result=KeeplinksResult|{state:'waiting';message:string};
    let finishOld!:(value:Result)=>void;
    let finishNew!:(value:Result)=>void;
    const old=new Promise<Result>(resolve=>{finishOld=resolve;});
    const next=new Promise<Result>(resolve=>{finishNew=resolve;});
    const request=vi.fn().mockReturnValueOnce(old).mockResolvedValueOnce(null).mockReturnValueOnce(next).mockResolvedValue(null);
    const resolved=vi.fn();
    const controller=new CollectorUnlockController({request,redraw:vi.fn(),isActive:()=>true,resolved});
    const card=document.createElement('article');
    controller.render(card,'article',current,true);card.querySelector('button')!.click();
    controller.synchronize('article',new Set());
    card.replaceChildren();controller.render(card,'article',current,true);card.querySelector('button')!.click();
    finishOld({state:'waiting',message:'old'});
    await new Promise(resolve=>setTimeout(resolve,0));
    expect(request.mock.calls.map(call=>call[0])).toEqual([provider+'.prepare',provider+'.cancel',provider+'.prepare']);
    expect(controller.busy()).toBe(true);
    finishNew(ready(container));
    await vi.waitFor(()=>expect(resolved).toHaveBeenCalledTimes(1));
  });

  it('deselection cancels the support session and ignores a late response', async () => {
    let finish!:(value:KeeplinksResult)=>void;
    const pending=new Promise<KeeplinksResult>(resolve=>{finish=resolve;});
    const request=vi.fn().mockReturnValueOnce(pending).mockResolvedValue(null);
    const resolved=vi.fn();
    let active=true;
    const controller=new CollectorUnlockController({request,redraw:vi.fn(),isActive:()=>active,resolved});
    const card=document.createElement('article');
    controller.render(card,'article',variant,true);
    card.querySelector('button')!.click();
    active=false;
    controller.synchronize('article',new Set());
    finish(ready(url));
    await vi.waitFor(()=>expect(controller.busy()).toBe(false));
    expect(request).toHaveBeenCalledWith('keeplinks.cancel',{url});
    expect(resolved).not.toHaveBeenCalled();
  });
});

it('rejects a ready collector response without its reusable landing provenance',async()=>{
 const current={key:'missing-path',collectors:[url],links:[]} as unknown as ReleaseVariant;
 const card=document.createElement('article');
 const resolved=vi.fn();
 const request=vi.fn().mockResolvedValue({state:'ready',links:['https://filestore.me/abcdefghijkl']});
 let controller:CollectorUnlockController;
 const redraw=()=>{card.replaceChildren();controller.render(card,'article',current,true);};
 controller=new CollectorUnlockController({request,redraw,isActive:()=>true,resolved});
 redraw();card.querySelector('button')!.click();
 await vi.waitFor(()=>expect(controller.busy()).toBe(false));
 expect(resolved).not.toHaveBeenCalled();
 expect(card.textContent).toContain('provenienza');
});

it('does not offer a redundant unlock when the selected host already has direct links',()=>{
 let usable=true;const request=vi.fn();const controller=new CollectorUnlockController({request,redraw:vi.fn(),isActive:()=>true,resolved:vi.fn(),hasUsableDirectLinks:()=>usable});
 const current={...variant,links:['https://terabytez.org/abcdefghijkl/Film.rar']};const card=document.createElement('article');
 controller.render(card,'article',current,true);expect(card.querySelector('button')).toBeNull();
 usable=false;controller.render(card,'article',current,true);expect(card.querySelector('button')?.textContent).toContain('Sblocca');expect(request).not.toHaveBeenCalled();
});

it('keeps unresolved sibling containers after one container yields links',async()=>{
 const second=url.replace('a9ps9cd2v242z','b9ps9cd2v242z'),current={key:'multi',collectors:[url,second],links:[]} as unknown as ReleaseVariant;
 const card=document.createElement('article'),request=vi.fn(async(_action:string,data:{url:string})=>ready(data.url,['https://terabytez.org/abcdefghijkl/Film.rar']));let controller:CollectorUnlockController;
 const redraw=()=>{card.replaceChildren();controller.render(card,'article',current,true);};
 controller=new CollectorUnlockController({request,redraw,isActive:()=>true,hasUsableDirectLinks:v=>v.links.length>0,resolved(_identity,_key,container,links){current.links.push(...links);current.collectors=current.collectors?.filter(value=>value!==container)??[];}});
 redraw();card.querySelector('button')!.click();await vi.waitFor(()=>expect(current.links).toHaveLength(1));
 expect(card.querySelectorAll('button')).toHaveLength(1);expect(card.textContent).toContain('Sblocca');
});
it('keeps the first resolved path that contributed submitted links',async()=>{
 const second=url.replace('a9ps9cd2v242z','b9ps9cd2v242z');
 const firstLink='https://terabytez.org/aaaaaaaaaaaa/Serie.rar';
 const secondLink='https://terabytez.org/bbbbbbbbbbbb/Serie.rar';
 const current={key:'multi',collectors:[url,second],links:[]} as unknown as ReleaseVariant;
 const card=document.createElement('article');
 const request=vi.fn()
  .mockResolvedValueOnce({state:'ready',links:[firstLink],entryUrl:url,lastUnlockedUrl:url+'#unlocked'})
  .mockResolvedValueOnce({state:'ready',links:[secondLink],entryUrl:second,lastUnlockedUrl:second+'#unlocked'});
 let controller:CollectorUnlockController;
 const redraw=()=>{card.replaceChildren();controller.render(card,'article',current,true);};
 controller=new CollectorUnlockController({request,redraw,isActive:()=>true,resolved(_identity,_key,container,links){
  current.links.push(...links);current.collectors=current.collectors?.filter(value=>value!==container)??[];
 }});
 redraw();card.querySelector('button')!.click();
 await vi.waitFor(()=>expect(current.links).toEqual([firstLink]));
 card.querySelector('button')!.click();
 await vi.waitFor(()=>expect(current.links).toEqual([firstLink,secondLink]));
 expect(controller.resolvedDeliveryPath('article','multi',current.links)).toEqual({
  type:'keeplinks',entryUrl:url,lastUnlockedUrl:url,
 });
 expect(controller.resolvedDeliveryPath('article','multi',[secondLink])).toEqual({
  type:'keeplinks',entryUrl:second,lastUnlockedUrl:second,
 });
});
it('cancels an active challenge before hiding it when original direct links become usable',async()=>{
 const current={key:'waiting',collectors:['https://filecrypt.cc/Container/638BC8E0AE.html'],links:[]} as unknown as ReleaseVariant;
 let usable=false;const card=document.createElement('article');const request=vi.fn(async(_action:string,_data:Record<string,unknown>)=>({state:'waiting' as const,message:'Verify'}));let controller:CollectorUnlockController;
 const redraw=()=>{card.replaceChildren();controller.render(card,'article',current,true);};
 controller=new CollectorUnlockController({request,redraw,isActive:()=>true,hasUsableDirectLinks:()=>usable,resolved:vi.fn()});
 redraw();card.querySelector('button')!.click();await vi.waitFor(()=>expect(card.textContent).toContain('Verify'));expect(controller.busy()).toBe(true);
 usable=true;redraw();expect(controller.busy()).toBe(false);expect(card.querySelector('button')).toBeNull();expect(request.mock.calls.some(call=>call[0]==='filecrypt.cancel')).toBe(true);
});
