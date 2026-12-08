// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {installSidebarDiagnostics,sidebarDiagnosticSnapshot} from '../src/sidebar/diagnostics';

afterEach(()=>vi.unstubAllGlobals());

describe('sidebar diagnostics',()=>{
  it('returns visible statuses and collector state without sensitive controls',()=>{
    document.documentElement.innerHTML='<head><title>JSpider</title></head><body><p role="status">Filecrypt non risponde.</p><div class="collector-unlock"><strong>Filecrypt</strong><button>Riprova sblocco</button></div><input id="taskflow-token" value="secret-token"><textarea name="api_key">secret-key</textarea><script>secretScript</script></body>';
    const result=sidebarDiagnosticSnapshot(document,'chrome-extension://'+'a'.repeat(32)+'/sidebar.html?collection=one');
    expect(result).toMatchObject({source:'extension-dom',page:'sidebar',statuses:['Filecrypt non risponde.'],collectors:['FilecryptRiprova sblocco']});
    expect(result.html).toContain('Riprova sblocco');
    expect(result.html).not.toContain('secret');
    expect(result.html).not.toContain('taskflow-token');
    expect(result.html).not.toContain('api_key');
  });

  it('allows only the configured companion, exact sidebar tab and page-read action',async()=>{
    const id='a'.repeat(32),bridge='b'.repeat(32);
    let handler:Parameters<typeof chrome.runtime.onMessageExternal.addListener>[0]|undefined;
    const api={runtime:{id,getURL:(path:string)=>`chrome-extension://${id}/${path}`,onMessageExternal:{addListener:(value:typeof handler)=>{handler=value;}}},tabs:{getCurrent:async()=>({id:52})}} as unknown as typeof chrome;
    const root={location:{href:`chrome-extension://${id}/sidebar.html?collection=one`},documentElement:document.documentElement,title:'JSpider',querySelectorAll:document.querySelectorAll.bind(document)} as unknown as Document;
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({diagnosticBridgeExtensionId:bridge}))));
    installSidebarDiagnostics(api,root);
    const reply=vi.fn();
    handler!({action:'jspider.page.read',tabId:52},{id:bridge} as chrome.runtime.MessageSender,reply);
    await vi.waitFor(()=>expect(reply).toHaveBeenCalled());
    expect(reply.mock.calls[0]?.[0]).toMatchObject({ok:true,data:{page:'sidebar'}});
    const ignored=vi.fn();
    expect(handler!({action:'jspider.search.read',tabId:52},{id:bridge} as chrome.runtime.MessageSender,ignored)).toBeUndefined();
    expect(ignored).not.toHaveBeenCalled();
  });
});
