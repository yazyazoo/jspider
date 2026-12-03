// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {SeasonFilter} from '../../src/ui/season-filter';
import {seasonOf} from '../../src/domain/season-filter';
it('defaults every season on, excludes only unchecked seasons and restores all',()=>{
 document.body.innerHTML='<div id="filter"></div>';const change=vi.fn(),filter=new SeasonFilter(document.getElementById('filter')!,change);
 const variants=[{key:'one',season:1},{key:'two',season:2}];filter.update('article',variants);
 const boxes=[...document.querySelectorAll<HTMLInputElement>('input')];expect(boxes.map(b=>b.checked)).toEqual([true,true]);expect(document.body.textContent).toContain('S01');expect(document.body.textContent).toContain('S02');
 boxes[0]!.click();expect(filter.filter(variants).map(v=>v.key)).toEqual(['two']);expect(change).toHaveBeenCalledOnce();
 document.querySelector<HTMLButtonElement>('button')!.click();expect(filter.filter(variants)).toEqual(variants);
});
it('keeps exclusions during rereads and newly discovered seasons, resets for another source',()=>{
 const root=document.createElement('div');document.body.append(root);const filter=new SeasonFilter(root,()=>{});filter.update('a',[{season:1},{season:2}]);root.querySelector<HTMLInputElement>('input')!.click();
 filter.update('a',[{season:1},{season:2},{season:3}]);expect(filter.filter([{season:1},{season:2},{season:3}])).toEqual([{season:2},{season:3}]);
 filter.update('b',[{season:1},{season:2}]);expect(filter.filter([{season:1},{season:2}])).toHaveLength(2);
});
it('handles unknown seasons explicitly and keeps movies unchanged',()=>{
 const root=document.createElement('div');document.body.append(root);const filter=new SeasonFilter(root,()=>{});const unknown={key:'unknown'};filter.update('film',[unknown]);expect(root.hidden).toBe(true);expect(filter.filter([unknown])).toEqual([unknown]);
 filter.update('series',[{season:1},unknown]);expect(root.textContent).toContain('Non identificata');
 root.querySelector<HTMLInputElement>('[data-season="unknown"]')!.click();expect(filter.filter([{season:1},unknown])).toEqual([{season:1}]);
 expect(seasonOf({season:0})).toBe(0);expect(seasonOf({season:NaN})).toBeNull();
});
it('disables the filter during submission and retains focus across unchanged renders',()=>{
 const root=document.createElement('div');document.body.append(root);const filter=new SeasonFilter(root,()=>{});filter.update('a',[{season:1},{season:2}]);const box=root.querySelector<HTMLInputElement>('input')!;box.focus();
 filter.update('a',[{season:1},{season:2}]);expect(document.activeElement).toBe(box);
 filter.update('a',[{season:1},{season:2}],true);expect(root.querySelector('fieldset')?.disabled).toBe(true);root.remove();
});

it('exports exclusions and restores them before the destination session receives its first results',()=>{
 const source=new SeasonFilter(document.createElement('div'),()=>{}),items=[{season:1},{season:2}];
 const root=document.createElement('div');document.body.append(root);const origin=new SeasonFilter(root,()=>{});origin.update('article',items);root.querySelector<HTMLInputElement>('[data-season="1"]')!.click();
 const excluded=origin.getExclusions();expect(excluded).toEqual([1]);source.restore('search',excluded);
 source.update('search',[]);source.update('search',items);expect(source.filter(items)).toEqual([{season:2}]);
 source.update('search',[...items,{season:3}]);expect(source.filter([...items,{season:3}])).toEqual([{season:2},{season:3}]);
 source.update('another-search',items);expect(source.filter(items)).toEqual(items);
});

it('validates transferred season exclusions including specials and unidentified seasons',async()=>{
 const {readSeasonExclusions}=await import('../../src/domain/season-filter');
 expect(readSeasonExclusions([0,2,null,2])).toEqual([0,2,null]);expect(readSeasonExclusions(undefined)).toEqual([]);
 for(const value of ['1',[false],[-1],[1.5],[NaN],{}])expect(()=>readSeasonExclusions(value)).toThrow(/non valido/);
});
