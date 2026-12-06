import {expect,it,vi} from 'vitest';
import {runQuickWorkflow} from '../../src/domain/taskflow-pipeline';
const variant={key:'1080',packageName:'Film',password:'',links:['https://terabytez.org/a/film.rar']};
const workflow={workflowName:'Film',preset:'default',metadata:{mode:'validated' as const,id:42,mediaKind:'movie' as const},password:'',cleanupOnSuccess:true};
async function attempt(response:unknown, submitError?:Error, createError?:Error, variants=[variant]) {
 const api={submitPackages:vi.fn(async()=>{if(submitError)throw submitError;return response;}),createWorkflow:vi.fn(async()=>{if(createError)throw createError;return {id:'created'};}),startWorkflow:vi.fn(async()=>({id:'started'}))};
 try {await runQuickWorkflow({api,integrationId:'jd',variants,hosts:['terabytez.org'],autodownload:true,workflow});throw new Error('expected failure');}
 catch(error){return {error,api};}
}
it('marks a rejected submission as manually retryable and stops before Create',async()=>{
 const {error,api}=await attempt([{name:'Film',error:'JD offline',jd_id:null,taskflow_id:null}]);
 expect(error).toMatchObject({quickWorkflowPhase:'submission',retrySubmission:true});
 expect(api.submitPackages).toHaveBeenCalledTimes(1);expect(api.createWorkflow).not.toHaveBeenCalled();expect(api.startWorkflow).not.toHaveBeenCalled();
});
it.each([
 [{name:'Film',error:'Unconfirmed',jd_id:'jd-1',taskflow_id:null}],
 [{name:'Film',error:'Unconfirmed',jd_id:null,taskflow_id:'tf-1'}],
 [{name:'Film'}],[],null,
].map(response=>[response]))('does not offer replay with accepted IDs or a malformed response: %j',async response=>{
 const {error}=await attempt(response);
 expect(error).toMatchObject({quickWorkflowPhase:'submission',retrySubmission:false});
});
it('does not replay a request with an unknown network outcome',async()=>{
 const {error}=await attempt(null,new Error('Failed to fetch'));
 expect(error).toMatchObject({quickWorkflowPhase:'submission',retrySubmission:false});
});
it('does not mark a Create failure as retryable submission',async()=>{
 const {error}=await attempt([{name:'Film',jd_id:'jd-1',taskflow_id:'tf-1'}],undefined,new Error('Create failed'));
 expect((error as Record<string,unknown>).retrySubmission).not.toBe(true);
});

it.each([
 {response:[{name:'Film',error:'Offline'},{name:'Film 4K',error:'Offline'}],retry:true},
 {response:[{name:'Film',error:'Offline'},{name:'Film 4K',jd_id:'jd-2',taskflow_id:'tf-2'}],retry:false},
 {response:[{name:'Film',error:'Offline'}],retry:false},
])('checks every package and expected response count before retry: %j',async({response,retry})=>{
 const {error,api}=await attempt(response,undefined,undefined,[variant,{...variant,key:'4k',packageName:'Film 4K'}]);
 expect(error).toMatchObject({quickWorkflowPhase:'submission',retrySubmission:retry});
 expect(api.createWorkflow).not.toHaveBeenCalled();
});
