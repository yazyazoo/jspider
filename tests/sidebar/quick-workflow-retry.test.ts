// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import markup from '../../src/sidebar/sidebar.html?raw';
import stylesheet from '../../src/sidebar/sidebar.css?raw';
import {parseTechnicalReport} from '../../src/domain/technical';
let sent:Record<string,any>[]=[];
let failure:Record<string,unknown>;
let executions=0;
let startError:{message:string}|null=null;
beforeEach(async()=>{
 vi.resetModules();sent=[];executions=0;startError=null;
 failure={message:'JD offline',quickWorkflowPhase:'submission',retrySubmission:true};
 document.documentElement.innerHTML=markup;
 const style=document.createElement('style');style.textContent=stylesheet;document.head.append(style);
 const snapshot={siteId:'titanhd',siteName:'TitanHD',sourceUrl:'https://titanhd.space/catalogo/1',title:'Film',year:'2025',imdbId:'tt1234567',mediaKind:'movie',supportsThanks:false,thanksMode:'validate-selection',variants:[{key:'1080',packageName:'Film 1080p',password:'archive-test',links:['https://terabytez.org/abcdefghijkl/Film.rar'],linksLoaded:true,technical:{...parseTechnicalReport('','1080p HEVC'),resolution:1080,codec:'HEVC',videoBitrate:6e6,overallBitrate:7e6}}]};
 const settings={taskflowBaseUrl:'https://taskflow.example',taskflowToken:'test',tmdbCredential:'test',omdbApiKey:'',mdblistApiKey:'',seerrBaseUrl:'',seerrApiKey:'',prowlarrBaseUrl:'',prowlarrApiKey:'',amuleBaseUrl:'',amulePassword:'',embyBaseUrl:'',embyToken:'',logDirectoryConfig:'',configFileLinked:true,protectedExecution:false,taskflowConfigured:true,tmdbConfigured:true,omdbConfigured:false,mdblistConfigured:false,embyConfigured:false};
 vi.stubGlobal('chrome',{runtime:{getURL:(p:string)=>'chrome-extension://qa/'+p,sendMessage:vi.fn(async(m:Record<string,any>)=>{
  sent.push(structuredClone(m));
  if(m.action==='settings.get')return {ok:true,data:settings};
  if(m.action==='page.forward')return {ok:true,data:snapshot};
  if(m.action==='taskflow.catalog')return {ok:true,data:{presets:[{code:'default-with-cleanup',name:'Default w/cleanup',tasks:['tmdb','unrar'],cleanupOnSuccess:true}]}};
  if(m.action==='tmdb.search')return {ok:true,data:{method:'imdb',candidates:[{id:1,title:'Film',year:'2025',mediaKind:'movie',overview:'Overview',poster:'',voteAverage:null,voteCount:0,url:'https://www.themoviedb.org/movie/1',imdbUrl:''}]}};
  if(m.action==='taskflow.logDirectory.status')return {ok:true,data:{configured:false,name:null,permission:'missing'}};
  if(m.action==='taskflow.quickWorkflow'){
   if(++executions===1)return {ok:false,error:failure};
   return {ok:true,data:{submissionOnly:false,submission:{outcomes:[]},createdWorkflow:{id:'workflow-1'},startedWorkflow:{status:'running'},startError}};
  }
  return {ok:true,data:null};
 })},tabs:{create:vi.fn(async()=>({id:9}))},storage:{local:{get:async()=>({}),set:async()=>{}},onChanged:{addListener:vi.fn()}},permissions:{contains:async()=>true,request:async()=>true}});
 await import('../../src/sidebar/index');
 await vi.waitFor(()=>expect([...document.querySelectorAll<HTMLButtonElement>('#results button')].some(b=>b.textContent==='Valida questo titolo')).toBe(true));
 [...document.querySelectorAll<HTMLButtonElement>('#results button')].find(b=>b.textContent==='Valida questo titolo')!.click();
 await vi.waitFor(()=>expect((document.getElementById('quick-workflow') as HTMLButtonElement).disabled).toBe(false));
});
afterEach(()=>{window.dispatchEvent(new Event('pagehide'));vi.unstubAllGlobals();});
it('resumes the original failed submission without rereading the article or rebuilding the payload',async()=>{
 (document.getElementById('quick-workflow') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(executions).toBe(1));
 const resume=document.getElementById('quick-workflow-resume') as HTMLButtonElement;
 expect(resume).not.toBeNull();
 await vi.waitFor(()=>expect(resume.disabled).toBe(false));
 const before=sent.filter(m=>m.action==='taskflow.quickWorkflow')[0];
 const reads=sent.filter(m=>m.action==='page.forward').length;
 (document.getElementById('workflow-name') as HTMLInputElement).value='Changed after failure';
 resume.click();resume.click();
 await vi.waitFor(()=>expect(document.getElementById('status')!.textContent).toContain('workflow-1'));
 expect(sent.filter(m=>m.action==='taskflow.quickWorkflow')).toEqual([before,before]);
 expect(sent.filter(m=>m.action==='page.forward')).toHaveLength(reads);
 expect(document.getElementById('quick-workflow-retry')!.hidden).toBe(true);
 expect(getComputedStyle(document.getElementById('quick-workflow-retry')!).display).toBe('none');
});
it('does not offer submission replay after a Create failure',async()=>{
 failure={message:'Create rejected',quickWorkflowPhase:'create',retrySubmission:false};
 (document.getElementById('quick-workflow') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.getElementById('status')!.textContent).toContain('Create rejected'));
 expect(document.getElementById('quick-workflow-retry')).not.toBeNull();
 expect(document.getElementById('quick-workflow-retry')!.hidden).toBe(true);
 expect(executions).toBe(1);
});

it('hides submission Resume when a retry reaches Create but Start fails',async()=>{
 startError={message:'Start failed'};
 (document.getElementById('quick-workflow') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.getElementById('quick-workflow-retry')!.hidden).toBe(false));
 (document.getElementById('quick-workflow-resume') as HTMLButtonElement).click();
 await vi.waitFor(()=>expect(document.getElementById('status')!.textContent).toContain('Start failed'));
 expect(document.getElementById('quick-workflow-retry')!.hidden).toBe(true);
 expect(executions).toBe(2);
});
