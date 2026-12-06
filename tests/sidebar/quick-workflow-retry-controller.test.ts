import {expect,it,vi} from 'vitest';
import {QuickWorkflowRetry} from '../../src/sidebar/quick-workflow-retry';

it('keeps the original nested request across repeated manual failures and clears it on success',async()=>{
 const failed=Object.assign(new Error('Offline'),{quickWorkflowPhase:'submission',retrySubmission:true});
 let attempts=0;
 const execute=vi.fn(async(request:Record<string,unknown>)=>{if(++attempts<3)throw failed;return request;});
 const controller=new QuickWorkflowRetry(execute,()=>{});
 const original={variants:[{links:['https://terabytez.org/a/ep.rar']}],follow:{season:1},workflow:{preset:'default'}};
 const expected=structuredClone(original);
 await expect(controller.start(original)).rejects.toThrow('Offline');
 original.variants[0]!.links.push('https://terabytez.org/b/ep.rar');original.follow.season=2;
 expect(attempts).toBe(1);expect(controller.available).toBe(true);
 await expect(controller.resume()).rejects.toThrow('Offline');
 expect(controller.available).toBe(true);expect(attempts).toBe(2);
 await expect(controller.resume()).resolves.toEqual(expected);
 expect(execute.mock.calls.map(args=>args[0])).toEqual([expected,expected,expected]);
 expect(controller.available).toBe(false);expect(controller.busy).toBe(false);
 await expect(controller.resume()).rejects.toThrow('non riprendibile');
 expect(attempts).toBe(3);
});
