import { beforeEach, describe, expect, it, vi } from 'vitest';

type MessageListener = (
  message: Record<string, unknown>,
  sender: Record<string, unknown>,
  sendResponse: (response: unknown) => void,
) => boolean | undefined;

describe('background Quick Workflow log actions', () => {
  let listener: MessageListener | undefined;
  let values: Record<string, unknown>;
  let failLogSet: boolean;
  let logDirectoryHandle: unknown;

  beforeEach(async () => {
    vi.resetModules();
    values = {};
    failLogSet = false;
    logDirectoryHandle = null;
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })));
    vi.stubGlobal('chrome', {
      action: { onClicked: { addListener: vi.fn() } },
      permissions: { contains: vi.fn(async () => true) },
      tabs: { sendMessage: vi.fn() },
      runtime: {
        getURL: (path: string) => `chrome-extension://jspider/${path}`,
        onMessage: { addListener: (candidate: MessageListener) => { listener = candidate; } },
      },
      storage: {
        local: {
          async get(key: string) { return { [key]: values[key] }; },
          async set(items: Record<string, unknown>) {
            if (failLogSet && Object.hasOwn(items, 'jspider.quickWorkflowLog')) {
              throw new Error('storage unavailable');
            }
            Object.assign(values, items);
          },
          async remove(key: string) { delete values[key]; },
        },
        session: {
          async get(key: string) { return { [key]: values[key] }; },
          async set(items: Record<string, unknown>) { Object.assign(values, items); },
        },
      },
    });
    const { LogDirectoryRepository } = await import('../../src/background/log-directory');
    vi.spyOn(LogDirectoryRepository.prototype, 'load')
      .mockImplementation(async () => logDirectoryHandle as never);
    await import('../../src/background/index');
  });

  async function send(action: string, data: Record<string, unknown> = {}): Promise<unknown> {
    if (action === 'taskflow.quickWorkflow' || action === 'taskflow.loadPackages') {
      const { handle, serializeError } = await import('../../src/background/application');
      try { return { ok: true, data: await handle({ target: 'background', action, sourceUrl: 'https://titanhd.space/catalogo/11218', ...data }, {}) }; }
      catch (reason) { return { ok: false, error: serializeError(reason) }; }
    }
    return new Promise((resolve) => {
      expect(listener?.({ target: 'background', action, ...data }, {}, resolve)).toBe(true);
    });
  }

  it('uses the resolved TV kind for genres even when the ID lookup starts with Film selected', async () => {
    values['jspider.settings'] = { tmdbCredential: 'test-credential' };
    const paths: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (request: Request | string) => {
      const url = new URL(typeof request === 'string' ? request : request.url);
      if (url.protocol === 'chrome-extension:') return new Response(JSON.stringify({ tmdbCredential: 'test-credential' }), { status: 200 });
      paths.push(url.pathname);
      return new Response(JSON.stringify(url.pathname.endsWith('/genre/tv/list')
        ? { genres: [{ id: 18, name: 'Dramma' }] }
        : { tv_results: [{ id: 42, name: 'Serie', first_air_date: '2025-01-01', overview: 'Trama', genre_ids: [18] }] }), { status: 200 });
    }));
    expect(await send('tmdb.search', { input: { title: '', year: '', mediaKind: 'movie', imdbId: '', mode: 'title', identifier: 'tt1234567' } }))
      .toMatchObject({ ok: true, data: { candidates: [{ mediaKind: 'tv', genres: ['Dramma'] }] } });
    expect(paths).toEqual(['/3/find/tt1234567', '/3/genre/tv/list']);
  });

  it('serves and clears the local log without requiring TaskFlow settings', async () => {
    await expect(send('taskflow.quickWorkflowLog.get'))
      .resolves.toEqual({ ok: true, data: null });
    await expect(send('taskflow.quickWorkflowLog.clear'))
      .resolves.toEqual({ ok: true, data: { cleared: true } });
  });

  it('returns authoritative per-article Follow sources for a global collection', async () => {
    const technical=(resolution:number)=>({resolution,codec:'HEVC',bitDepth:10,videoBitrate:1,overallBitrate:2,videoBytes:3,totalBytes:4,duration:5,width:resolution===2160?3840:1920,height:resolution,fps:24,hdr:'',bitrateEstimated:false});
    const variants=[
      {key:'opaque-4k',packageName:'4K',password:'',links:['https://terabytez.org/aaaaaaaaaaaa/e5.rar'],linksLoaded:true,season:2,technical:technical(2160)},
      {key:'opaque-1080',packageName:'1080',password:'',links:['https://terabytez.org/bbbbbbbbbbbb/e5.rar'],linksLoaded:true,season:2,technical:technical(1080)},
    ];
    values['jspider.collection.collection-1']={id:'collection-1',query:{title:'Series',year:'2025',mediaKind:'tv',season:2,profile:'4k1080',limitMbps:0},offers:[
      {id:'opaque-4k',siteId:'site-a',siteName:'A',articleUrl:'https://a.example/show',sourceKey:'release-a',snapshot:{title:'Series',year:'2025',mediaKind:'tv',imdbId:''},variant:{...variants[0],key:'release-a'},host:'available'},
      {id:'opaque-1080',siteId:'site-b',siteName:'B',articleUrl:'https://b.example/show',sourceKey:'release-b',snapshot:{title:'Series',year:'2025',mediaKind:'tv',imdbId:''},variant:{...variants[1],key:'release-b'},host:'locked'},
    ]};
    await expect(send('taskflow.follow.sources',{collectionId:'collection-1',variants,resolvedPaths:{
      'opaque-1080':{type:'keeplinks',entryUrl:'https://keeplinks.org/p/one',lastUnlockedUrl:'https://keeplinks.org/p/unlocked'},
    }})).resolves.toMatchObject({ok:true,data:[
      {key:'opaque-4k',siteId:'site-a',articleUrl:'https://a.example/show',sourceVariantKey:'release-a',quality:'2160p',deliveryPath:{type:'direct'}},
      {key:'opaque-1080',siteId:'site-b',articleUrl:'https://b.example/show',sourceVariantKey:'release-b',quality:'1080p',deliveryPath:{type:'keeplinks'}},
    ]});
  });

  it('supports the original message channel when protected execution is disabled', async () => {
    const result = await new Promise(resolve => {
      expect(listener?.({ target: 'background', action: 'taskflow.quickWorkflow' }, {}, resolve)).toBe(true);
    });
    expect(result).toMatchObject({ ok: false, error: { message: 'URL articolo di origine non valido.' } });
  });


  it.each([null, 'jd-accepted'])('preserves submission retry metadata over the background channel (JD ID: %s)', async jdId => {
    configureSuccessfulTaskFlow();
    const {TaskFlowClient}=await import('../../src/background/taskflow-client');
    vi.spyOn(TaskFlowClient.prototype,'submitPackages').mockResolvedValue([{name:'Film',error:'JD offline',jd_id:jdId,taskflow_id:null}]);
    expect(await send('taskflow.quickWorkflow',{
      variants:[{key:'1080',packageName:'Film',password:'',links:['https://terabytez.org/a/film.rar']}],hosts:['terabytez.org'],autodownload:true,
      workflow:{workflowName:'Film',preset:'default',metadata:{mode:'validated',id:42,mediaKind:'movie'},password:'',cleanupOnSuccess:true},
    })).toMatchObject({ok:false,error:{quickWorkflowPhase:'submission',retrySubmission:jdId===null,analysis:{failures:[{inputName:'Film',error:'JD offline'}]}}});
  });

  it('allows manual retry after integration discovery fails before sending packages',async()=>{
    configureSuccessfulTaskFlow();
    const {TaskFlowClient}=await import('../../src/background/taskflow-client');
    vi.spyOn(TaskFlowClient.prototype,'discoverJDownloaderIntegration').mockRejectedValue(new Error('JD offline'));
    const submit=vi.spyOn(TaskFlowClient.prototype,'submitPackages');
    expect(await send('taskflow.quickWorkflow',{
      variants:[{key:'1080',packageName:'Film',password:'',links:['https://terabytez.org/a/film.rar']}],hosts:['terabytez.org'],autodownload:true,
      workflow:{workflowName:'Film',preset:'default',metadata:{mode:'validated',id:42,mediaKind:'movie'},password:'',cleanupOnSuccess:true},
    })).toMatchObject({ok:false,error:{quickWorkflowPhase:'submission',retrySubmission:true}});
    expect(submit).not.toHaveBeenCalled();
  });

  it('continues Quick Workflow when local diagnostic storage is unavailable', async () => {
    values['jspider.settings'] = {
      taskflowBaseUrl: 'https://taskflow.example', taskflowToken: 'token',
      tmdbCredential: '', omdbApiKey: '', mdblistApiKey: '',
    };
    failLogSet = true;
    configureSuccessfulTaskFlow();

    await expect(send('taskflow.quickWorkflow', {
      variants: [{ key: '4k', packageName: 'Film', password: '', links: ['https://terabytez.org/a/film.rar'] }],
      hosts: ['terabytez.org'], autodownload: true,
      workflow: {
        workflowName: 'Film', preset: 'movie-standard',
        metadata: { mode: 'validated', id: 42, mediaKind: 'movie' },
        password: '', cleanupOnSuccess: true,
      },
    })).resolves.toMatchObject({
      ok: true,
      data: { createdWorkflow: { id: '7654321' }, startedWorkflow: { status: 'waiting_packages' } },
    });
  });

  it('names the persisted log after the Quick Workflow', async () => {
    values['jspider.settings'] = {
      taskflowBaseUrl: 'https://taskflow.example', taskflowToken: 'token',
      tmdbCredential: '', omdbApiKey: '', mdblistApiKey: '',
    };
    configureSuccessfulTaskFlow();

    await send('taskflow.quickWorkflow', {
      variants: [{ key: '4k', packageName: 'Film', password: '', links: ['https://terabytez.org/a/film.rar'] }],
      hosts: ['terabytez.org'], autodownload: true,
      workflow: {
        workflowName: 'Film', preset: 'movie-standard',
        metadata: { mode: 'validated', id: 42, mediaKind: 'movie' },
        password: '', cleanupOnSuccess: true,
      },
    });

    expect(values['jspider.quickWorkflowLog']).toMatchObject({
      workflowName: 'Film', sourceUrl: 'https://titanhd.space/catalogo/11218', fileName: expect.stringMatching(/^\d{4}-\d{2}-\d{2}_.*_Film\.json$/),
    });
  });

  it('prepares Follow variants from only successfully started indexed history', async () => {
    const matching = '2026-11-16_10-00-00-000_follow_tmdb-tv-12345_host-terabytez_MasterChef_S10.json';
    const unrelated = '2026-11-15_10-00-00-000_follow_tmdb-tv-999_host-terabytez_Other_S01.json';
    const files: Record<string, string> = {
      [matching]: JSON.stringify({
        runId: 'old', workflowName: 'MasterChef', fileName: matching, sourceUrl: 'https://titanhd.space/catalogo/11218',
        startedAt: '2026-11-16T09:00:00.000Z', updatedAt: '2026-11-16T09:01:00.000Z',
        entries: [
          { phase: 'submission', kind: 'request', payload: { packages: [{
            name: 'S10', links: ['https://terabytez.org/aaaaaaaaaaaa'],
          }] } },
          { phase: 'start', kind: 'response', payload: { id: 'workflow-old' } },
        ],
      }),
      [unrelated]: '{ broken but unrelated',
    };
    const opened: string[] = [];
    logDirectoryHandle = {
      name: 'log', async queryPermission() { return 'granted' as PermissionState; },
      async *entries() {
        for (const name of Object.keys(files)) yield [name, { kind: 'file', name }];
      },
      async getFileHandle(name: string) {
        opened.push(name);
        return { async getFile() { return { async text() { return files[name]; } }; } };
      },
    };

    await expect(send('taskflow.followSeason.prepare', {
      follow: {
        mediaKind: 'tv', tmdbId: 12345, season: 10,
        hosts: ['terabytez.org'], title: 'MasterChef', sourceUrl: 'https://titanhd.space/catalogo/11218',
      },
      variants: [{
        key: 's10', packageName: 'MasterChef S10', password: '', season: 10,
        links: [
          'https://terabytez.org/aaaaaaaaaaaa',
          'https://terabytez.org/bbbbbbbbbbbb',
        ],
      }],
    })).resolves.toMatchObject({
      ok: true,
      data: {
        matchedFiles: 1, currentCount: 2, processedCount: 1, newCount: 1,
        historicalHosts: ['terabytez.org'],
        variants: [{ links: ['https://terabytez.org/bbbbbbbbbbbb'] }],
      },
    });
    expect(opened).toEqual([matching]);
  });

  it('rejects Follow preparation when variants do not belong to its single season', async () => {
    await expect(send('taskflow.followSeason.prepare', {
      follow: {
        mediaKind: 'tv', tmdbId: 12345, season: 10,
        hosts: ['terabytez.org'], title: 'MasterChef', sourceUrl: 'https://titanhd.space/catalogo/11218',
      },
      variants: [{ key: 's09', packageName: 'S09', password: '', season: 9, links: [] }],
    })).resolves.toMatchObject({
      ok: false, error: { message: 'Le versioni Segui devono appartenere a una sola stagione.' },
    });
  });

  it('rejects a different source before any submission even without sidebar preparation', async () => {
    const name = '2026-11-16_10-00-00-000_follow_tmdb-tv-12345_host-terabytez_MasterChef_S10.json';
    const original = 'https://titanhd.space/catalogo/99999';
    logDirectoryHandle = {
      async queryPermission() { return 'granted'; },
      async *entries() { yield [name, { kind: 'file' }]; },
      async getFileHandle() { return { async getFile() { return { async text() { return JSON.stringify({
        runId: 'old', workflowName: 'MasterChef', fileName: name, sourceUrl: original,
        startedAt: '2026-11-16T09:00:00.000Z', updatedAt: '2026-11-16T09:01:00.000Z',
        entries: [{ phase: 'start', kind: 'response', payload: {} }],
      }); } }; } }; },
    };
    const result = await send('taskflow.quickWorkflow', {
      variants: [{ key: 's10', packageName: 'Serie', password: '', season: 10,
        links: ['https://terabytez.org/aaaaaaaaaaaa'] }],
      hosts: ['terabytez.org'], autodownload: true,
      follow: { mediaKind: 'tv', tmdbId: 12345, season: 10, hosts: ['terabytez.org'],
        title: 'MasterChef', sourceUrl: 'https://titanhd.space/catalogo/11218' },
      workflow: { workflowName: 'MasterChef_S10', preset: 'tv-standard',
        metadata: { mode: 'validated', id: 12345, mediaKind: 'tv' }, password: '', cleanupOnSuccess: true },
    });
    expect(result).toMatchObject({ ok: false, error: { message: expect.stringContaining(original) } });
    expect(fetch).not.toHaveBeenCalled();
    expect(values['jspider.quickWorkflowLog']).toMatchObject({
      sourceUrl: 'https://titanhd.space/catalogo/11218',
      entries: [{ phase: 'submission', kind: 'error', payload: { message: expect.stringContaining(original) } }],
    });
  });

  it('uses a Follow filename for a validated TV Quick Workflow and keeps normal logs unchanged', async () => {
    values['jspider.settings'] = {
      taskflowBaseUrl: 'https://taskflow.example', taskflowToken: 'token',
      tmdbCredential: '', omdbApiKey: '', mdblistApiKey: '',
    };
    configureSuccessfulTaskFlow();
    logDirectoryHandle = { async queryPermission() { return 'granted'; }, async *entries() {} };

    await send('taskflow.quickWorkflow', {
      variants: [{
        key: 's10', packageName: 'Film', password: '', season: 10,
        links: ['https://terabytez.org/aaaaaaaaaaaa/Show.S10E02.part1.rar'],
      }],
      hosts: ['terabytez.org'], autodownload: true,
      follow: {
        mediaKind: 'tv', tmdbId: 12345, season: 10,
        hosts: ['terabytez.org'], title: 'MasterChef', sourceUrl: 'https://titanhd.space/catalogo/11218',
      },
      followSelection: { siteId: 'titanhd', siteName: 'TitanHD', protectedExecution: true,
        recommendationProfile: '4k1080', maxOverallBitrateMbps: 35, variants: [
          { key: 's10', packageName: 'Film', password: '', season: 10, links: ['https://terabytez.org/aaaaaaaaaaaa/Show.S10E01.part1.rar', 'https://terabytez.org/aaaaaaaaaaaa/Show.S10E02.part1.rar'] },
          { key: 's10-4k', packageName: 'Film 4K', password: '', season: 10, links: ['https://terabytez.org/bbbbbbbbbbbb/Show.S10E01.part1.rar'] },
        ] },
      workflow: {
        workflowName: 'MasterChef_S10', preset: 'tv-standard',
        metadata: { mode: 'validated', id: 12345, mediaKind: 'tv' },
        password: '', cleanupOnSuccess: true,
      },
    });

    expect(values['jspider.quickWorkflowLog']).toMatchObject({
      fileName: expect.stringMatching(/_follow_tmdb-tv-12345_host-terabytez_MasterChef_S10\.json$/),
      followRun: { schemaVersion: 1, preferences: { preset: 'tv-standard', cleanupOnSuccess: true, autodownload: true },
        progress: { phase: 'start', status: 'succeeded', workflowId: '7654321', processedAt: expect.any(String) } },
    });
    const log = values['jspider.quickWorkflowLog'] as { followRun: { versions: unknown[]; counts: unknown; progress: unknown }; entries: Array<{phase: string;kind: string;metadata?:unknown}> };
    expect(log.followRun.versions).toHaveLength(2);
    expect(log.followRun.counts).toMatchObject({ availableLinks: 3, submittedLinks: 1, skippedLinks: 2 });
    expect(log.followRun.progress).toMatchObject({ processedEpisodes: [{ versionKey: 's10', season: 10, episode: 2 }] });
    expect(log.entries[0]!.metadata).toMatchObject({ taskflowBaseUrl: 'https://taskflow.example', integrationId: '2510505' });
    const request = vi.mocked(fetch).mock.calls.map(([request])=>request).find(request=>request instanceof Request && request.url.endsWith('/submission')) as Request;
    expect(await request.clone().json()).toEqual({ autodownload: true, packages: [{ name: 'Film', links: ['https://terabytez.org/aaaaaaaaaaaa/Show.S10E02.part1.rar'] }] });
  });

  it('rejects extra Quick Workflow hosts not present in the Follow chain', async () => {
    await expect(send('taskflow.quickWorkflow', {
      variants: [{
        key: 's10', packageName: 'Film', password: '', season: 10,
        links: ['https://terabytez.org/a/film.rar'],
      }],
      hosts: ['terabytez.org', 'unknown.example'], autodownload: true,
      follow: {
        mediaKind: 'tv', tmdbId: 12345, season: 10,
        hosts: ['terabytez.org'], title: 'MasterChef', sourceUrl: 'https://titanhd.space/catalogo/11218',
      },
      workflow: {
        workflowName: 'MasterChef_S10', preset: 'tv-standard',
        metadata: { mode: 'validated', id: 12345, mediaKind: 'tv' },
        password: '', cleanupOnSuccess: true,
      },
    })).resolves.toMatchObject({
      ok: false, error: { message: 'Gli host Segui non corrispondono agli host Quick Workflow.' },
    });
  });

  it('persists and registers a remote Follow after Start, then retries only TCS', async () => {
    const files = new Map<string, string>();
    logDirectoryHandle = {
      name: 'logs',
      async queryPermission() { return 'granted' as PermissionState; },
      async *entries() {
        for (const name of files.keys()) yield [name, { kind: 'file', name }];
      },
      async getFileHandle(name: string, options?: { create?: boolean }) {
        if (!files.has(name) && !options?.create) throw new DOMException('missing', 'NotFoundError');
        if (!files.has(name)) files.set(name, '');
        return {
          async getFile() { return { async text() { return files.get(name) ?? ''; } }; },
          async createWritable() {
            let next = '';
            return {
              async write(value: string) { next = value; },
              async close() { files.set(name, next); },
            };
          },
        };
      },
      async removeEntry(name: string) { files.delete(name); },
    };
    let tcsAvailable = false;
    const paths: string[] = [];
    vi.mocked(fetch).mockImplementation(async request => {
      const outbound = request instanceof Request ? request : new Request(request);
      const url = new URL(outbound.url);
      paths.push(`${outbound.method} ${url.pathname}`);
      if (outbound.url === 'chrome-extension://jspider/config.local.json') return json({
        taskflowBaseUrl: 'https://taskflow.example', taskflowToken: 'task-token',
        tcsFollowBaseUrl: 'https://tcs.example', tcsFollowToken: 'tcs-token',
        tcsFollowCollaborator: '@tester',
      });
      if (url.pathname.endsWith('/api/v1/integrations')) {
        return json([{ id: '2510505', type: 'jdownloader', enabled: true }]);
      }
      if (url.pathname.endsWith('/submission')) {
        return json([{ name: 'Show S02 1080p', jd_id: 'jd-1', taskflow_id: 'package-1' }]);
      }
      if (url.pathname.endsWith('/api/v1/workflows')) return json({ id: 'workflow-1', status: 'created' }, 201);
      if (url.pathname.endsWith('/api/v1/workflows/workflow-1/start')) {
        return json({ id: 'workflow-1', status: 'waiting_packages', started_at: '2026-12-05T12:00:00.000Z' });
      }
      if (url.pathname.endsWith('/follow-api/v1/follows')) {
        return tcsAvailable
          ? json({ rootWorkflowId: 'workflow-1', created: true, followEnabled: true }, 201)
          : json({ error: 'temporary' }, 503);
      }
      return json({}, 404);
    });
    const registrationId = '8f29f506-e4a1-4f85-bf30-7ad68994cafa';
    const run = await send('taskflow.quickWorkflow', remoteQuickWorkflowData());
    expect(run).toMatchObject({ ok: true, data: {
      startedWorkflow: { id: 'workflow-1' },
      followOutbox: { document: { state: 'pending', registrationId } },
    } });
    const outboxName = [...files.keys()].find(name => name.endsWith('.tcs.json'))!;
    expect(outboxName).toBeTruthy();
    expect(JSON.parse(files.get(outboxName) ?? '')).toMatchObject({
      state: 'pending', request: { workflowId: 'workflow-1', registrationId,
        tcs: { collaborator: '@tester' } },
    });
    expect(paths.filter(path => path.endsWith('/submission'))).toHaveLength(1);
    expect(paths.filter(path => path.endsWith('/api/v1/workflows'))).toHaveLength(1);
    expect(paths.filter(path => path.endsWith('/start'))).toHaveLength(1);

    tcsAvailable = true;
    await expect(send('taskflow.follow.retryRegistration', { fileName: outboxName }))
      .resolves.toMatchObject({ ok: true, data: { state: 'registered' } });
    expect(paths.filter(path => path.endsWith('/submission'))).toHaveLength(1);
    expect(paths.filter(path => path.endsWith('/api/v1/workflows'))).toHaveLength(1);
    expect(paths.filter(path => path.endsWith('/start'))).toHaveLength(1);
    expect(paths.filter(path => path.endsWith('/follow-api/v1/follows'))).toHaveLength(2);
  });

  it('checkpoints Follow after Create when outbox preparation fails and recovers without another Submission or Create', async () => {
    const files = new Map<string, string>();
    let rejectOutbox = true;
    logDirectoryHandle = {
      name: 'logs',
      async queryPermission() { return 'granted' as PermissionState; },
      async *entries() { for (const name of files.keys()) yield [name, { kind: 'file', name }]; },
      async getFileHandle(name: string, options?: { create?: boolean }) {
        if (rejectOutbox && name.includes('.tcs.json')) throw new Error('outbox unavailable');
        if (!files.has(name) && !options?.create) throw new DOMException('missing', 'NotFoundError');
        if (!files.has(name)) files.set(name, '');
        return {
          async getFile() { return { async text() { return files.get(name) ?? ''; } }; },
          async createWritable() {
            let next = '';
            return { async write(value: string) { next = value; }, async close() { files.set(name, next); } };
          },
        };
      },
      async removeEntry(name: string) { files.delete(name); },
    };
    const paths: string[] = [];
    vi.mocked(fetch).mockImplementation(async request => {
      const outbound = request instanceof Request ? request : new Request(request);
      const url = new URL(outbound.url); paths.push(`${outbound.method} ${url.pathname}`);
      if (outbound.url === 'chrome-extension://jspider/config.local.json') return json({
        taskflowBaseUrl: 'https://taskflow.example', taskflowToken: 'task-token',
        tcsFollowBaseUrl: 'https://tcs.example', tcsFollowToken: 'tcs-token',
      });
      if (url.pathname.endsWith('/api/v1/integrations')) return json([{id:'jd',type:'jdownloader',enabled:true}]);
      if (url.pathname.endsWith('/submission')) return json([{name:'Show S02 1080p',jd_id:'jd-1',taskflow_id:'package-1'}]);
      if (url.pathname.endsWith('/api/v1/workflows')) return json({id:'workflow-checkpoint',status:'created'},201);
      if (url.pathname.endsWith('/api/v1/workflows/workflow-checkpoint')) return json({id:'workflow-checkpoint',status:'created'});
      if (url.pathname.endsWith('/api/v1/workflows/workflow-checkpoint/start')) return json({id:'workflow-checkpoint',status:'waiting_packages',started_at:'2026-12-05T12:00:00.000Z'});
      if (url.pathname.endsWith('/follow-api/v1/follows')) return json({rootWorkflowId:'workflow-checkpoint',created:true,followEnabled:true},201);
      return json({},404);
    });

    const first = await send('taskflow.quickWorkflow', remoteQuickWorkflowData());
    expect(first).toMatchObject({ok:true,data:{
      createdWorkflow:{id:'workflow-checkpoint'},startedWorkflow:null,
      followCheckpoint:{state:'preparation_pending',registrationId:'8f29f506-e4a1-4f85-bf30-7ad68994cafa'},
    }});
    expect(paths.filter(path=>path.endsWith('/submission'))).toHaveLength(1);
    expect(paths.filter(path=>path==='POST /api/v1/workflows')).toHaveLength(1);
    expect(paths.filter(path=>path.endsWith('/start'))).toHaveLength(0);
    const persisted = JSON.stringify(values['jspider.remoteFollowCheckpoints.v1']);
    expect(persisted).not.toContain('task-token');
    expect(persisted).not.toContain('tcs-token');
    expect(persisted).not.toContain('Authorization');
    const pending = await send('taskflow.follow.pending') as {ok:boolean;data:Array<Record<string,unknown>>};
    expect(pending.data).toEqual([expect.objectContaining({
      kind:'checkpoint',state:'preparation_pending',fileName:expect.stringMatching(/\.tcs\.json$/),
      registrationId:'8f29f506-e4a1-4f85-bf30-7ad68994cafa',
    })]);
    expect(JSON.stringify(pending.data)).not.toContain('https://');

    rejectOutbox = false;
    const item = pending.data[0]!;
    await expect(send('taskflow.follow.retryPreparation', {
      registrationId:item.registrationId,fileName:item.fileName,
    })).resolves.toMatchObject({ok:true,data:{state:'registered'}});
    expect(paths.filter(path=>path.endsWith('/submission'))).toHaveLength(1);
    expect(paths.filter(path=>path==='POST /api/v1/workflows')).toHaveLength(1);
    expect(paths.filter(path=>path==='GET /api/v1/workflows/workflow-checkpoint')).toHaveLength(1);
    expect(paths.filter(path=>path.endsWith('/start'))).toHaveLength(1);
    expect(paths.filter(path=>path.endsWith('/follow-api/v1/follows'))).toHaveLength(1);
    expect(JSON.stringify(values['jspider.remoteFollowCheckpoints.v1'])).not.toContain('8f29f506');
  });

  it('recovers a checkpoint whose TaskFlow workflow already started using only GET and TCS', async () => {
    const registrationId = '8f29f506-e4a1-4f85-bf30-7ad68994cafa';
    const pairedLogFileName = '2026-12-05_follow_show.json';
    const sourceId = 'a'.repeat(64);
    values['jspider.remoteFollowCheckpoints.v1'] = {schemaVersion:1,entries:{[registrationId]:{
      schemaVersion:1,kind:'remote-follow-preparation',registrationId,pairedLogFileName,
      workflowId:'workflow-started',draft:{
        show:{tmdbId:12345,title:'Show',season:2},tcs:{},
        sources:[{sourceId,siteId:'titanhd',articleUrl:'https://titanhd.space/catalogo/11218',versions:[{sourceVariantKey:'1080p',deliveryPaths:[{type:'direct',entryUrl:'https://titanhd.space/catalogo/11218',lastUnlockedUrl:'https://titanhd.space/catalogo/11218'}]}]}],
        selection:{hosts:['terabytez.org'],versions:[{key:'1080p',sourceId,sourceVariantKey:'1080p',quality:'1080p',packageName:'Show S02 1080p'}]},
        submittedLinks:['https://terabytez.org/a/show.part1.rar'],
      },
    }}};
    const files = new Map([[pairedLogFileName,JSON.stringify({fileName:pairedLogFileName,runId:registrationId})]]);
    logDirectoryHandle = {
      async queryPermission(){return 'granted';}, async *entries(){for(const name of files.keys())yield[name,{kind:'file',name}];},
      async getFileHandle(name:string,options?:{create?:boolean}){if(!files.has(name)&&!options?.create)throw new DOMException('missing','NotFoundError');if(!files.has(name))files.set(name,'');return{async getFile(){return{async text(){return files.get(name)??'';}};},async createWritable(){let next='';return{async write(value:string){next=value;},async close(){files.set(name,next);}};}};},
      async removeEntry(name:string){files.delete(name);},
    };
    const paths:string[]=[];
    vi.mocked(fetch).mockImplementation(async request=>{const outbound=request instanceof Request?request:new Request(request);const url=new URL(outbound.url);paths.push(`${outbound.method} ${url.pathname}`);
      if(outbound.url==='chrome-extension://jspider/config.local.json')return json({taskflowBaseUrl:'https://taskflow.example',taskflowToken:'task-token',tcsFollowBaseUrl:'https://tcs.example',tcsFollowToken:'tcs-token'});
      if(url.pathname.endsWith('/api/v1/workflows/workflow-started'))return json({id:'workflow-started',status:'waiting_packages',started_at:'2026-12-05T12:00:00.000Z'});
      if(url.pathname.endsWith('/follow-api/v1/follows'))return json({rootWorkflowId:'workflow-started',created:true,followEnabled:true},201);
      return json({},404);
    });
    await expect(send('taskflow.follow.retryPreparation',{registrationId,fileName:'2026-12-05_follow_show.tcs.json'}))
      .resolves.toMatchObject({ok:true,data:{state:'registered'}});
    expect(paths).toEqual([
      'GET /config.local.json','GET /api/v1/workflows/workflow-started','POST /follow-api/v1/follows',
    ]);
  });

  it('lists malformed checkpoint data as manual action without reflecting secret fields', async () => {
    values['jspider.remoteFollowCheckpoints.v1'] = {schemaVersion:1,entries:{
      'not-a-safe-id':{token:'do-not-reflect',headers:{Authorization:'secret'},cookie:'secret'},
    }};
    logDirectoryHandle = {async queryPermission(){return 'granted';},async *entries(){}};
    const pending = await send('taskflow.follow.pending') as {ok:boolean;data:unknown};
    expect(pending).toEqual({ok:true,data:[{
      kind:'checkpoint',checkpointId:'invalid-1',registrationId:null,fileName:null,
      workflowId:null,state:'manual_action_required',chain:null,
    }]});
    expect(JSON.stringify(pending)).not.toContain('do-not-reflect');
    expect(JSON.stringify(pending)).not.toContain('secret');
  });

  it('blocks remote Follow before Submission when the paired log cannot be persisted', async () => {
    const { QuickWorkflowFileWriter } = await import('../../src/background/log-directory');
    vi.spyOn(QuickWorkflowFileWriter.prototype, 'write').mockResolvedValue(false);
    const { TaskFlowClient } = await import('../../src/background/taskflow-client');
    const submit = vi.spyOn(TaskFlowClient.prototype, 'submitPackages');
    const create = vi.spyOn(TaskFlowClient.prototype, 'createWorkflow');
    const start = vi.spyOn(TaskFlowClient.prototype, 'startWorkflow');

    await expect(send('taskflow.quickWorkflow', remoteQuickWorkflowData()))
      .resolves.toMatchObject({
        ok: false, error: { message: 'Persistenza del log TCS Follow non riuscita.' },
      });
    expect(submit).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });

  it('loads episode one for a selected Emby season', async () => {
    vi.mocked(fetch).mockImplementation(async (request) => {
      const url = request instanceof Request ? request.url : request.toString();
      if (url === 'chrome-extension://jspider/config.local.json') {
        return json({ embyBaseUrl: 'https://emby.example', embyToken: 'emby-token' });
      }
      if (url.includes('/emby/Shows/series-1/Episodes')) {
        return json({
          Items: [{
            Id: 'episode-1', Name: 'Episode 1', Type: 'Episode', IndexNumber: 1,
            Path: '/series/Show/Season 02/Show.S02E01.1080p.mkv',
          }],
          TotalRecordCount: 1,
        });
      }
      return json({}, 404);
    });

    await expect(send('emby.season', { seriesId: 'series-1', seasonId: 'season-2' }))
      .resolves.toEqual({
        ok: true,
        data: { seasonId: 'season-2', files: ['Show.S02E01.1080p'] },
      });
  });

  it('rejects empty Emby season identifiers', async () => {
    vi.mocked(fetch).mockImplementation(async (request) => {
      const url = request instanceof Request ? request.url : request.toString();
      return url === 'chrome-extension://jspider/config.local.json'
        ? json({ embyBaseUrl: 'https://emby.example', embyToken: 'emby-token' })
        : json({}, 404);
    });

    await expect(send('emby.season', { seriesId: '', seasonId: 'season-2' }))
      .resolves.toMatchObject({
        ok: false,
        error: { message: 'Identificatore Emby non valido.' },
      });
  });

  it('serves a keyless JustWatch lookup without loading saved settings', async () => {
    vi.mocked(fetch).mockImplementation(async (request) => {
      const url = request instanceof Request ? request.url : request.toString();
      if (url === 'https://apis.justwatch.com/graphql') {
        return json({ data: { popularTitles: { edges: [{ node: {
          id: 'tm72398', objectType: 'MOVIE', content: {
            title: 'Alien', originalReleaseYear: 1979, fullPath: '/it/film/alien',
            externalIds: { imdbId: 'tt0078748' }, scoring: { jwRating: 0.970576782193 },
          },
        } }] } } });
      }
      return json({}, 404);
    });

    await expect(send('justwatch.lookup', { input: {
      tmdbId: 348, mediaKind: 'movie', title: 'Alien', year: '1979', imdbId: 'tt0078748',
    } })).resolves.toMatchObject({
      ok: true,
      data: { source: 'justwatch', value: '97%', url: 'https://www.justwatch.com/it/film/alien' },
    });
  });

  it('serves OMDb awards using the configured key', async () => {
    values['jspider.settings'] = {
      taskflowBaseUrl: 'https://taskflow.example', taskflowToken: '',
      tmdbCredential: '', omdbApiKey: 'omdb-secret', mdblistApiKey: '',
    };
    vi.mocked(fetch).mockImplementation(async (request) => {
      const url = new URL(request instanceof Request ? request.url : request.toString());
      if (url.protocol === 'chrome-extension:') return json({ omdbApiKey: 'omdb-secret' });
      if (url.origin === 'https://www.omdbapi.com') {
        expect(url.searchParams.get('apikey')).toBe('omdb-secret');
        expect(url.searchParams.get('i')).toBe('tt15398776');
        return json({ Response: 'True', Awards: 'Won 7 Oscars' });
      }
      return json({}, 404);
    });

    await expect(send('omdb.awards', { imdbId: 'tt15398776' })).resolves.toEqual({
      ok: true,
      data: { text: 'Won 7 Oscars', url: 'https://www.imdb.com/title/tt15398776/awards/' },
    });
  });
});

function configureSuccessfulTaskFlow(): void {
  vi.mocked(fetch).mockImplementation(async (request) => {
    const url = request instanceof Request ? request.url : request.toString();
    if (url === 'chrome-extension://jspider/config.local.json') {
      return json({ taskflowBaseUrl: 'https://taskflow.example', taskflowToken: 'token' });
    }
    if (url.endsWith('/api/v1/integrations')) {
      return json([{ id: '2510505', type: 'jdownloader', enabled: true }]);
    }
    if (url.endsWith('/submission')) {
      return json([{ name: 'Film', jd_id: 'jd', taskflow_id: '1234567' }]);
    }
    if (url.endsWith('/start')) return json({ id: '7654321', status: 'waiting_packages' });
    if (url.endsWith('/api/v1/workflows')) return json({ id: '7654321', status: 'created' }, 201);
    return json({}, 404);
  });
}

function remoteQuickWorkflowData(): Record<string, unknown> {
  const sourceId = 'a'.repeat(64);
  return {
    variants: [{ key: '1080p', packageName: 'Show S02 1080p', password: '', season: 2,
      links: ['https://terabytez.org/a/show.part1.rar'] }],
    hosts: ['terabytez.org'], autodownload: true,
    remoteFollow: {
      registrationId: '8f29f506-e4a1-4f85-bf30-7ad68994cafa',
      show: { tmdbId: 12345, title: 'Show', season: 2 },
      sources: [{ sourceId, siteId: 'titanhd', articleUrl: 'https://titanhd.space/catalogo/11218',
        versions: [{ sourceVariantKey: '1080p', deliveryPaths: [{ type: 'direct',
          entryUrl: 'https://titanhd.space/catalogo/11218',
          lastUnlockedUrl: 'https://titanhd.space/catalogo/11218' }] }] }],
      selection: { hosts: ['terabytez.org'], versions: [{
        key: '1080p', sourceId, sourceVariantKey: '1080p', quality: '1080p',
        packageName: 'Show S02 1080p',
      }] },
    },
    workflow: { workflowName: 'Show_S02', preset: 'tv-standard',
      metadata: { mode: 'validated', id: 12345, mediaKind: 'tv' },
      password: '', cleanupOnSuccess: true },
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json' },
  });
}
