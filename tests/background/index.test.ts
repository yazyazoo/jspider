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
      {key:'opaque-4k',packageName:'4K',password:'',links:['https://terabytez.org/aaaaaaaaaaaa/e5.rar'],collectors:['https://lficrypt.org/A2F675AE7C.html'],linksLoaded:true,season:2,technical:technical(2160)},
      {key:'opaque-1080',packageName:'1080',password:'',links:['https://terabytez.org/bbbbbbbbbbbb/e5.rar'],linksLoaded:true,season:2,technical:technical(1080)},
    ];
    values['jspider.collection.collection-1']={id:'collection-1',query:{title:'Series',year:'2025',mediaKind:'tv',season:2,profile:'4k1080',limitMbps:0},offers:[
      {id:'opaque-4k',siteId:'site-a',siteName:'A',articleUrl:'https://a.example/show',sourceKey:'release-a',snapshot:{title:'Series',year:'2025',mediaKind:'tv',imdbId:''},variant:{...variants[0],key:'release-a'},host:'available'},
      {id:'opaque-1080',siteId:'site-b',siteName:'B',articleUrl:'https://b.example/show',sourceKey:'release-b',snapshot:{title:'Series',year:'2025',mediaKind:'tv',imdbId:''},variant:{...variants[1],key:'release-b'},host:'locked'},
    ]};
    await expect(send('taskflow.follow.sources',{collectionId:'collection-1',variants,resolvedPaths:{
      'opaque-1080':{type:'controlc',entryUrl:'https://controlc.com/one',lastUnlockedUrl:'https://controlc.com/one'},
    }})).resolves.toMatchObject({ok:true,data:[
      {key:'opaque-4k',siteId:'site-a',articleUrl:'https://a.example/show',sourceVariantKey:'release-a',quality:'2160p',deliveryPath:{type:'lficrypt',entryUrl:'https://lficrypt.org/A2F675AE7C.html'}},
      {key:'opaque-1080',siteId:'site-b',articleUrl:'https://b.example/show',sourceVariantKey:'release-b',quality:'1080p',deliveryPath:{type:'controlc'}},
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

  it.each(['created', 'retried', 'conflict', 'read-start', 'missing-start'] as const)('handles a %s Follow registration after Start', async outcome => {
    const paths: string[] = [];
    const registrations: string[] = [];
    const workflowId = '0012345';
    const startedAt = '2026-12-05T13:00:00.000+01:00';
    const needsStartRead = outcome === 'read-start' || outcome === 'missing-start';
    const created = outcome === 'created' || outcome === 'read-start';
    const submittedLinks = ['https://terabytez.org/a/show.S02E01.part1.rar'];
    const input = remoteQuickWorkflowData();
    if (outcome === 'retried') submittedLinks.push('https://terabytez.org/a/unknown.part1.rar');
    (input.variants as Array<{ links: string[] }>)[0]!.links = submittedLinks;
    vi.mocked(fetch).mockImplementation(async request => {
      const outbound = request instanceof Request ? request : new Request(request);
      const url = new URL(outbound.url);
      paths.push(`${outbound.method} ${url.pathname}`);
      if (outbound.url === 'chrome-extension://jspider/config.local.json') return json({
        taskflowBaseUrl: 'https://taskflow.example', taskflowToken: 'task-token',
        followBaseUrl: 'https://follow.redprimrose.mov', followToken: 'follow-token',
        followCollaborator: '@tester',
        tcsFollowBaseUrl: 'https://old-tcs.example', tcsFollowToken: 'old-token',
      });
      if (url.pathname.endsWith('/api/v1/integrations')) return json([{id:'jd',type:'jdownloader',enabled:true}]);
      if (url.pathname.endsWith('/submission')) {
        expect(await outbound.json()).toMatchObject({packages:[{links:submittedLinks}]});
        return json([{name:'Show S02 1080p',jd_id:'jd-1',taskflow_id:'package-1'}]);
      }
      if (url.pathname.endsWith('/api/v1/workflows')) return json({id:workflowId,status:'created'},201);
      if (url.pathname.endsWith(`/api/v1/workflows/${workflowId}/start`)) {
        return json({id:workflowId,status:'waiting_packages',...(!needsStartRead ? {startedAt} : {})});
      }
      if (url.pathname === `/api/v1/workflows/${workflowId}` && outbound.method === 'GET') {
        return json({id:workflowId,status:'waiting_packages',...(outcome === 'read-start' ? {started_at:startedAt} : {})});
      }
      if (url.pathname.endsWith('/api/follow/follows')) {
        expect(url.href).toBe('https://follow.redprimrose.mov/api/follow/follows');
        expect(outbound.method).toBe('POST');
        expect(outbound.headers.get('authorization')).toBe('Bearer follow-token');
        expect(outbound.headers.get('content-type')).toBe('application/json');
        registrations.push(await outbound.text());
        if (outcome === 'conflict') return json({error:'registration_conflict'},409);
        if (outcome === 'retried' && registrations.length === 1) throw new TypeError('Network error');
        return json({rootWorkflowId:workflowId,created,followEnabled:true,status:created?'waiting_emby':'active',lastError:null},created?201:200);
      }
      return json({},404);
    });

    await expect(send('taskflow.quickWorkflow', input)).resolves.toMatchObject({ok:true,data:{
      startedWorkflow:{id:workflowId},
      ...(outcome === 'conflict' ? {followRegistrationError:expect.stringContaining('409: registration_conflict')}
        : outcome === 'missing-start' ? {followRegistrationError:expect.stringContaining('orario di Start')}
        : {followRegistration:{created}}),
    }});
    expect(paths.filter(path=>path.endsWith('/submission'))).toHaveLength(1);
    expect(paths.filter(path=>path==='POST /api/v1/workflows')).toHaveLength(1);
    expect(paths.filter(path=>path.endsWith('/start'))).toHaveLength(1);
    expect(paths.filter(path=>path === `GET /api/v1/workflows/${workflowId}`)).toHaveLength(needsStartRead ? 1 : 0);
    if (outcome === 'missing-start') {
      expect(registrations).toHaveLength(0);
      expect(paths.some(path=>path.includes('/api/follow/'))).toBe(false);
      return;
    }
    const registrationPath = 'POST /api/follow/follows';
    expect(paths.indexOf(registrationPath)).toBeGreaterThan(paths.indexOf(`POST /api/v1/workflows/${workflowId}/start`));
    expect(registrations).toHaveLength(outcome === 'retried' ? 2 : 1);
    expect(paths.filter(path=>path.includes('/api/follow/'))).toEqual(registrations.map(()=>registrationPath));
    expect(new Set(registrations).size).toBe(1);
    const followRegistration = JSON.parse(registrations[0]!);
    expect(followRegistration).toMatchObject({schemaVersion:1,rootWorkflowId:workflowId,rarLinks:submittedLinks});
    if (outcome === 'retried') expect(followRegistration).not.toHaveProperty('submittedEpisodes');
    else expect(followRegistration).toMatchObject({submittedEpisodes:[1]});
    expect(JSON.stringify(values)).not.toContain('follow-token');
    expect(JSON.stringify(values)).not.toContain('old-token');
    if (outcome === 'conflict') return;
    expect(values['jspider.quickWorkflowLog']).toMatchObject({
      workflowName: 'Show_S02',
      followRegistration: {
        request: {
          rootWorkflowId: workflowId, tmdbId: 12345, seasonNumber: 2, collaborator: '@tester',
          selectedQualities: ['1080p'], hosts: ['terabytez.org'],
          versions: [{siteId: 'titanhd', sourceVariantKey: '1080p',
            videoCodec: 'HEVC/H.265', packageName: 'Show S02 1080p',
            articleUrl: 'https://titanhd.space/catalogo/11218',
            landingUrl: 'https://titanhd.space/catalogo/11218',
            deliveryPath: {type: 'direct', entryUrl: 'https://titanhd.space/catalogo/11218',
              lastUnlockedUrl: 'https://titanhd.space/catalogo/11218'}}],
          rarLinks: submittedLinks,
          startedAt,
        },
        response: {rootWorkflowId: workflowId, created, followEnabled: true, lastError: null},
      },
    });
  });

  it('never sends a registration using a legacy TCS configuration', async () => {
    const paths: string[] = [];
    vi.mocked(fetch).mockImplementation(async request => {
      const outbound=request instanceof Request?request:new Request(request);
      const url=new URL(outbound.url);paths.push(`${outbound.method} ${url.pathname}`);
      if(outbound.url==='chrome-extension://jspider/config.local.json')return json({taskflowBaseUrl:'https://taskflow.example',taskflowToken:'task-token',tcsFollowBaseUrl:'https://tcs.example',tcsFollowToken:'old-token'});
      return json({},404);
    });

    await expect(send('taskflow.quickWorkflow',remoteQuickWorkflowData())).resolves.toMatchObject({
      ok:false,error:{message:expect.stringContaining('URL Follow')},
    });
    expect(paths).toEqual(['GET /config.local.json']);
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
      links: ['https://terabytez.org/a/show.S02E01.part1.rar'] }],
    hosts: ['terabytez.org'], autodownload: true,
    remoteFollow: {
      show: { tmdbId: 12345, title: 'Show', year: 2026, season: 2 },
      sources: [{ sourceId, siteId: 'titanhd', articleUrl: 'https://titanhd.space/catalogo/11218',
        versions: [{ sourceVariantKey: '1080p', deliveryPaths: [{ type: 'direct',
          entryUrl: 'https://titanhd.space/catalogo/11218',
          lastUnlockedUrl: 'https://titanhd.space/catalogo/11218' }] }] }],
      selection: { hosts: ['terabytez.org'], versions: [{
        key: '1080p', sourceId, sourceVariantKey: '1080p', quality: '1080p',
        packageName: 'Show S02 1080p', videoCodec: 'HEVC/H.265',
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
