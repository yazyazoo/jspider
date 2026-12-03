import config from './config.json';
function waitFor<T>(doc:Document,read:()=>T|null,deadline:number):Promise<T>{
  return new Promise((resolve,reject)=>{
    const timer=setInterval(check,config.pollMs);
    function check(){try{const value=read();if(value!==null){clearInterval(timer);resolve(value);}else if(Date.now()>=deadline){clearInterval(timer);reject(new Error('Esito della ricerca aMule non verificato. Controlla la WebUI prima di ripetere la ricerca.'));}}catch(reason){clearInterval(timer);reject(reason);}}
    check();
  });
}
export async function waitForAmuleInterface(doc:Document,timeoutMs=config.bridgeTimeoutMs):Promise<void>{
  await waitFor(doc,()=>doc.querySelector(config.selectors.form)||doc.querySelector(config.selectors.login),Date.now()+timeoutMs);
}
export async function launchNativeAmuleSearch(doc:Document,query:string,timeoutMs=config.bridgeTimeoutMs):Promise<void>{
  if(!query.trim()||query.length>config.maxQueryLength)throw new Error('Query aMule non valida.');
  const win=doc.defaultView!;const deadline=Date.now()+timeoutMs;
  if(win.location.hash!=='#/search')win.location.hash='#/search';
  const form=await waitFor(doc,()=>{
    if(doc.querySelector(config.selectors.login))throw new Error('La WebUI aMule richiede il login. Verifica la password e i cookie del browser, poi riapri la WebUI.');
    if(doc.body.classList.contains('role-guest'))throw new Error('aMule è in sola lettura: serve la password admin.');
    const form=doc.querySelector<HTMLFormElement>(config.selectors.form),type=form?.querySelector<HTMLSelectElement>(config.selectors.type),input=form?.querySelector<HTMLInputElement>(config.selectors.query);
    return form&&input&&type&&[...type.options].some(option=>option.value===config.searchType)?form:null;
  },deadline);
  const input=form.querySelector<HTMLInputElement>(config.selectors.query)!,type=form.querySelector<HTMLSelectElement>(config.selectors.type)!;
  const previous=new Set(doc.querySelectorAll(config.selectors.tab));
  input.value=query;input.dispatchEvent(new Event('input',{bubbles:true}));
  type.value=config.searchType;type.dispatchEvent(new Event('change',{bubbles:true}));
  // Preact updates the native submit handler after its controlled fields change.
  await new Promise(resolve=>win.setTimeout(resolve,0));
  form.requestSubmit();
  await waitFor(doc,()=>[...doc.querySelectorAll<HTMLElement>(config.selectors.selectedTab)].find(tab=>!previous.has(tab)&&tab.title.startsWith(query+' · '))??null,deadline);
}
