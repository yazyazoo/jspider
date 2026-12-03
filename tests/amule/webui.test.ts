// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {launchNativeAmuleSearch} from '../../src/amule/webui';
afterEach(()=>vi.useRealTimers());
function fixture(){document.body.innerHTML='<form class="search-form"><input name="query"><select name="search_type"><option value="global">Global</option><option value="all">All</option></select><button type="submit">Search</button></form><div role="tablist"><button role="tab" aria-selected="true" title="Older search · All">Older search</button></div>';}
it('uses the original form once and waits for the newly selected native tab',async()=>{
 fixture();const form=document.querySelector('form')!;const submit=vi.fn((e:Event)=>{e.preventDefault();const button=document.createElement('button');button.setAttribute('role','tab');button.setAttribute('aria-selected','true');button.title='Alien 1979 · Tutte le reti';document.querySelector('[aria-selected="true"]')!.setAttribute('aria-selected','false');document.querySelector('[role="tablist"]')!.append(button);});form.addEventListener('submit',submit);
 await launchNativeAmuleSearch(document,'Alien 1979');
 expect((document.querySelector('[name="query"]') as HTMLInputElement).value).toBe('Alien 1979');
 expect((document.querySelector('[name="search_type"]') as HTMLSelectElement).value).toBe('all');
 expect(submit).toHaveBeenCalledOnce();expect(document.querySelector('[aria-selected="true"]')?.getAttribute('title')).toBe('Alien 1979 · Tutte le reti');
});
it('does not claim success from an existing tab with the same query or retry an uncertain start',async()=>{
 vi.useFakeTimers();fixture();document.querySelector('[role="tab"]')!.setAttribute('title','Alien 1979 · Tutte le reti');
 const submit=vi.fn((e:Event)=>e.preventDefault());document.querySelector('form')!.addEventListener('submit',submit);
 const pending=launchNativeAmuleSearch(document,'Alien 1979',50);const check=expect(pending).rejects.toThrow('prima di ripetere');
 await vi.advanceTimersByTimeAsync(60);await check;expect(submit).toHaveBeenCalledOnce();
});
it('refuses guest, logged-out or incompatible UI without starting a search',async()=>{
 for(const body of ['<input id="login-password">','<body class="role-guest"></body>','<form class="search-form"><input name="query"><select name="search_type"><option value="global">Global</option></select><button type="submit">Search</button></form>']){
  vi.useFakeTimers();document.body.className='';document.body.innerHTML=body;if(body.includes('role-guest'))document.body.className='role-guest';
  const pending=launchNativeAmuleSearch(document,'Alien',50);const check=expect(pending).rejects.toThrow();await vi.advanceTimersByTimeAsync(60);await check;vi.useRealTimers();
 }
 document.body.className='';
});
