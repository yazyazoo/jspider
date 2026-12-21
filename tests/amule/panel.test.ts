// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import markup from '../../src/search/search.html?raw';
import type {AmuleQuery} from '../../src/amule/contracts';
import {initializeAmulePanel} from '../../src/amule/panel';
let dispose:(()=>void)|undefined;
afterEach(()=>{dispose?.();dispose=undefined;});
function setup(allowed=true){
 document.documentElement.innerHTML=markup;
 (document.getElementById('search-controls') as HTMLFieldSetElement).disabled=false;
 const client={webUiUrl:'https://amule.example/#/search',connect:vi.fn(async()=>{})};
 const ports={readQuery:vi.fn(async()=>({title:'Alien',year:'1979',mediaKind:'movie' as const})),loadConnection:vi.fn(async()=>({amuleBaseUrl:'https://amule.example',amulePassword:'secret'})),hasAccess:vi.fn(async()=>allowed),requestAccess:vi.fn(async()=>true),createClient:vi.fn(()=>client),showWebUi:vi.fn(async(frame:HTMLIFrameElement,url:string,_query:string|null,_signal:AbortSignal)=>{frame.src=url;frame.hidden=false;})};
 dispose=initializeAmulePanel(document,ports).dispose;
 const click=(id:string)=>(document.getElementById(id) as HTMLButtonElement).click();
 return {ports,client,click,frame:document.getElementById('amule-frame') as HTMLIFrameElement,details:document.getElementById('amule-results') as HTMLDetailsElement};
}
it('does nothing on startup and lazily opens the original WebUI without requiring a title',async()=>{
 const {ports,client,click,frame}=setup();
 expect(ports.loadConnection).not.toHaveBeenCalled();expect(frame.hasAttribute('src')).toBe(false);
 click('amule-open');await vi.waitFor(()=>expect(client.connect).toHaveBeenCalledOnce());
 await vi.waitFor(()=>expect(frame.src).toBe(client.webUiUrl));
 expect(ports.readQuery).not.toHaveBeenCalled();expect(ports.showWebUi.mock.calls[0]?.[2]).toBeNull();
});
it('runs the editable query with the ITA toggle and shows the original iframe without rebuilding results',async()=>{
 const {ports,client,click,frame,details}=setup();
 const input=document.getElementById('amule-search-query') as HTMLInputElement;input.value='Alien Director Cut';
 (document.getElementById('amule-ita') as HTMLInputElement).checked=true;
 click('search-amule');await vi.waitFor(()=>expect(ports.showWebUi).toHaveBeenCalledOnce());
 expect(ports.showWebUi.mock.calls[0]?.[2]).toBe('Alien Director Cut ita');
 expect(document.getElementById('amule-query')?.textContent).toBe('Alien Director Cut ita');
 expect(details.open).toBe(true);expect(frame.src).toBe(client.webUiUrl);expect(frame.src).not.toContain('secret');
 await vi.waitFor(()=>expect((document.getElementById('search-amule') as HTMLButtonElement).disabled).toBe(false));
 (document.getElementById('amule-ita') as HTMLInputElement).checked=false;
 click('search-amule');await vi.waitFor(()=>expect(ports.showWebUi).toHaveBeenCalledTimes(2));
 expect(ports.showWebUi.mock.calls[1]?.[2]).toBe('Alien Director Cut');
 expect(ports.createClient).toHaveBeenCalledOnce();
 details.open=false;expect(frame.src).toBe(client.webUiUrl);
});
it('waits for a user permission click before authenticating or embedding',async()=>{
 const {ports,client,click,frame}=setup(false);click('search-amule');
 await vi.waitFor(()=>expect(document.getElementById('amule-authorize')?.hidden).toBe(false));
 expect(client.connect).not.toHaveBeenCalled();expect(frame.hasAttribute('src')).toBe(false);
 click('amule-authorize');expect(ports.requestAccess).toHaveBeenCalledOnce();
 await vi.waitFor(()=>expect(ports.showWebUi).toHaveBeenCalledOnce());
});
it('keeps the original interface available on an uncertain start and does not retry',async()=>{
 const {ports,client,click,frame}=setup();ports.showWebUi.mockImplementationOnce(async(frame,url)=>{frame.src=url;throw Error('Esito non verificato');});
 click('search-amule');await vi.waitFor(()=>expect(document.getElementById('amule-error')?.textContent).toContain('Esito non verificato'));
 expect(ports.showWebUi).toHaveBeenCalledOnce();expect(frame.src).toBe(client.webUiUrl);
 click('amule-open');await vi.waitFor(()=>expect(client.connect).toHaveBeenCalledTimes(2));
 expect(ports.showWebUi).toHaveBeenCalledTimes(2);expect(ports.showWebUi.mock.calls[1]?.[2]).toBeNull();
});
it('keeps Siti/Prowlarr state unchanged and handles denied permissions',async()=>{
 const {ports,client,click}=setup(false);const filter=document.getElementById('prowlarr-filter') as HTMLInputElement;filter.value='S01';
 ports.requestAccess.mockResolvedValueOnce(false);click('search-amule');
 await vi.waitFor(()=>expect(document.getElementById('amule-authorize')?.hidden).toBe(false));click('amule-authorize');
 await vi.waitFor(()=>expect(document.getElementById('amule-error')?.textContent).toContain('non concesso'));
 expect(ports.showWebUi).not.toHaveBeenCalled();expect(filter.value).toBe('S01');
});
