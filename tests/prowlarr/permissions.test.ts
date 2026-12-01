import {expect,it,vi} from 'vitest';
import {hasProwlarrAccess,requestProwlarrAccess} from '../../src/prowlarr/permissions';
it.each(['https://prowlarr.example/base','http://localhost:9696','http://127.0.0.1:9696'])('requests only the configured origin synchronously: %s',async base=>{
 const permissions={contains:vi.fn(async()=>true),request:vi.fn(async()=>true)};
 const promise=requestProwlarrAccess(base,permissions as never);
 expect(permissions.request).toHaveBeenCalledOnce();expect(permissions.contains).not.toHaveBeenCalled();await expect(promise).resolves.toBe(true);
 expect(await hasProwlarrAccess(base,permissions as never)).toBe(true);
 const url=new URL(base);expect(permissions.request).toHaveBeenCalledWith({origins:[url.protocol+'//'+url.hostname+'/*']});
});
it('explains unsupported remote HTTP without asking for undeclared access',()=>{
 const permissions={contains:vi.fn(),request:vi.fn()};
 expect(()=>requestProwlarrAccess('http://192.168.1.20:9696',permissions as never)).toThrow('HTTPS');expect(permissions.request).not.toHaveBeenCalled();
});
