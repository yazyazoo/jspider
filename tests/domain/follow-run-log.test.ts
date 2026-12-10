import { describe, expect, it } from 'vitest';
import { createFollowRunLog, advanceFollowRunLog, submittedEpisodeNumbers } from '../../src/domain/follow-run-log';
import { prepareFollowVariants, readProcessedFollowLinks, type FollowSeasonLogContext } from '../../src/domain/follow-season';
const sourceUrl='https://laforestaincantata.me/index.php?newsid=505040';
const context:FollowSeasonLogContext={mediaKind:'tv',tmdbId:12345,season:1,title:'La famiglia Panini',sourceUrl,hosts:['terabytez.org']};
const url=(episode:number)=>'https://terabytez.org/aaaaaaaaaaaa/LafamigliaPaniniS01E0'+episode+'.part1.rar';
const variant=(links:string[],key='1080p')=>({key,packageName:'La famiglia Panini - Stagione 1',password:'page-password',links,season:1,articleUrl:sourceUrl,articleId:'505040'});
const workflow={workflowName:'Panini_S01',preset:'default-with-cleanup',password:'manual-password',cleanupOnSuccess:true,metadata:{mode:'validated' as const,id:12345,mediaKind:'tv' as const}};
const make=()=>createFollowRunLog(context,{
 variants:[variant([url(2)])],workflow,
 selection:{siteId:'laforestaincantata',siteName:'La Foresta Incantata',variants:[variant([url(1),url(2)]),variant([url(1)],'2160p')],
 recommendationProfile:'4k1080',maxOverallBitrateMbps:35,protectedExecution:true},
});
describe('Follow run log snapshot',()=>{
 it('keeps opaque package-derived episodes identified but not confirmed as processed RAR',()=>{
   const opaque={key:'1080p',packageName:'Panini.S01E01',password:'',links:['https://terabytez.org/aaaaaaaaaaaa'],season:1};
   const log=createFollowRunLog(context,{variants:[opaque],workflow});
   const started=advanceFollowRunLog(log,{phase:'start',kind:'response',payload:{id:'wf-1'}},'2026-11-29T19:00:02Z');
   expect(started.versions[0]!.groups[0]).toMatchObject({identifiedBy:'package_name',episodes:[{number:1}]});
   expect(started.progress.processedEpisodes).toEqual([]);
   expect(started.counts.submittedEpisodes).toBe(0);
 });

 it('counts an episode once while retaining both selected video versions',()=>{
   const one=variant([url(2)],'1080p');
   const two=variant([url(2).replace('aaaaaaaaaaaa','bbbbbbbbbbbb')],'2160p');
   const log=createFollowRunLog(context,{variants:[one,two],workflow});
   expect(log.counts.submittedEpisodes).toBe(1);
   expect(log.counts.submittedEpisodeVersions).toBe(2);
   const started=advanceFollowRunLog(log,{phase:'start',kind:'response',payload:{id:'wf-1'}},'2026-11-29T19:00:02Z');
   expect(started.progress.processedEpisodes).toEqual([{versionKey:'1080p',season:1,episode:2},{versionKey:'2160p',season:1,episode:2}]);
 });

 it('returns sorted unique episode numbers from only the current submission',()=>{
   const current1080=variant([url(2),url(1)],'1080p');
   const current2160=variant([
     url(1).replace('aaaaaaaaaaaa','bbbbbbbbbbbb'),
     url(3).replace('aaaaaaaaaaaa','bbbbbbbbbbbb'),
   ],'2160p');
   const selected1080=variant([url(1),url(2),url(4)],'1080p');
   const log=createFollowRunLog(context,{
     variants:[current1080,current2160],workflow,
     selection:{siteId:'laforestaincantata',siteName:'La Foresta Incantata',
       variants:[selected1080,current2160]},
   });
   expect(submittedEpisodeNumbers(log)).toEqual([1,2,3]);
 });

 it('omits selected episodes whose archives are not in the current submission',()=>{
   expect(submittedEpisodeNumbers(make())).toEqual([2]);
 });

 it('records the complete selection separately from the submitted delta',()=>{
   const log=make();
   expect(log.schemaVersion).toBe(1);
   expect(log.sourceSite).toEqual({id:'laforestaincantata',name:'La Foresta Incantata'});
   expect(log.preferences).toMatchObject({preset:'default-with-cleanup',password:'manual-password',cleanupOnSuccess:true,autodownload:true,protectedExecution:true,recommendationProfile:'4k1080',maxOverallBitrateMbps:35});
   expect(log.season).toEqual({number:1,status:'active',expectedEpisodeCount:null,nextOnAirDate:null,completedAt:null});
   expect(log.counts).toMatchObject({availableLinks:3,submittedLinks:1,skippedLinks:2});
   expect(log.versions.map(v=>v.key)).toEqual(['1080p','2160p']);
   expect(log.versions[1]!.groups[0]!.files.every(f=>!f.inCurrentSubmission)).toBe(true);
   expect(log.progress).toMatchObject({phase:'prepared',status:'pending',workflowId:null,processedAt:null,processedEpisodes:[]});
 });
 it('marks only this run’s submitted episode/version after Start is accepted',()=>{
   const base=make();
   const created=advanceFollowRunLog(base,{phase:'create',kind:'response',payload:{id:'wf-1'}},'2026-11-29T19:00:00Z');
   const failed=advanceFollowRunLog(created,{phase:'start',kind:'error',payload:{message:'timeout'}},'2026-11-29T19:00:01Z');
   expect(failed.progress).toMatchObject({phase:'start',status:'failed',workflowId:'wf-1',processedAt:null,processedEpisodes:[]});
   const started=advanceFollowRunLog(created,{phase:'start',kind:'response',payload:{id:'wf-1',status:'waiting_packages'}},'2026-11-29T19:00:02Z');
   expect(started.progress).toEqual({phase:'start',status:'succeeded',workflowId:'wf-1',processedAt:'2026-11-29T19:00:02Z',processedEpisodes:[{versionKey:'1080p',season:1,episode:2}]});
   expect(base.progress.processedAt).toBeNull();
 });
 it('retains exact-URL Follow subtraction for a successful first run',()=>{
   const first=variant([url(1),url(2)]);
   const previous={runId:'old',workflowName:'Panini',fileName:'old.json',sourceUrl,startedAt:'2026-11-29T19:00:00Z',updatedAt:'2026-11-29T19:00:02Z',entries:[
    {phase:'submission',kind:'request',payload:{packages:[{name:'Panini',links:first.links}]}},
    {phase:'start',kind:'response',payload:{id:'wf-1'}},
   ]};
   const next=prepareFollowVariants([variant([url(1),url(2),url(3)]) as never],context.hosts,readProcessedFollowLinks([previous]));
   expect(next).toMatchObject({currentCount:3,processedCount:2,newCount:1});
   expect(next.variants[0]!.links).toEqual([url(3)]);
 });
 it('never interprets REV-only additions as another newly processed episode',()=>{
   const rev=url(2).replace('.rar','.rev');
   const log=createFollowRunLog(context,{variants:[variant([rev])],workflow});
   const started=advanceFollowRunLog(log,{phase:'start',kind:'response',payload:{id:'wf-2'}},'2026-11-29T19:00:02Z');
   expect(started.progress.processedEpisodes).toEqual([]);
 });
});
