import { createFollowRunLog } from '../../src/domain/follow-run-log';
import { describe, expect, it } from 'vitest';
import {
  handleQuickWorkflowLogAction,
  QuickWorkflowLogStore,
  type QuickWorkflowLogDocument,
  type QuickWorkflowLogStorage,
} from '../../src/background/quick-workflow-log';
import { createWorkflowLogFilename } from '../../src/background/log-directory';
import type { FollowSeasonLogContext } from '../../src/domain/follow-season';

const sourceUrl = 'https://titanhd.space/catalogo/11218';

function memoryStorage(): QuickWorkflowLogStorage & { values: Record<string, unknown> } {
  const values: Record<string, unknown> = {};
  return {
    values,
    async get(key) { return { [key]: values[key] }; },
    async set(items) { Object.assign(values, items); },
    async remove(key) { delete values[key]; },
  };
}

describe('QuickWorkflowLogStore', () => {
  it('stores collection provenance once while preserving each phase payload', async () => {
    const store = new QuickWorkflowLogStore(memoryStorage());
    const sources = [{ key: 'offer-a', siteId: 'titanhd', articleUrl: sourceUrl, sourceVariantKey: 'release-a' }];
    const id = await store.start('Collection', sourceUrl, undefined, undefined, sources);
    await store.append({ phase: 'submission', kind: 'request', payload: { packages: [{ name: 'Alien', links: ['link'] }] } }, id);
    await store.append({ phase: 'create', kind: 'request', payload: { preset: 'default' } }, id);
    const log = await store.read();
    expect(log?.sources).toEqual(sources);
    expect(log?.entries.map(entry => entry.payload)).toEqual([{ packages: [{ name: 'Alien', links: ['link'] }] }, { preset: 'default' }]);
    expect(log?.entries.every(entry => !Object.hasOwn(entry, 'sources'))).toBe(true);
  });
  it('mirrors enriched Follow metadata and updates processing only on accepted Start', async () => {
    const storage=memoryStorage();const written:QuickWorkflowLogDocument[]=[];
    const context:FollowSeasonLogContext={mediaKind:'tv',tmdbId:12345,season:1,hosts:['terabytez.org'],title:'Panini',sourceUrl};
    const details=createFollowRunLog(context,{variants:[{key:'1080p',packageName:'Panini',password:'',links:['https://terabytez.org/aaaaaaaaaaaa/PaniniS01E01.part01.rar']}],
      workflow:{workflowName:'Panini',preset:'default-with-cleanup',password:'test',cleanupOnSuccess:true,metadata:{mode:'validated',id:12345,mediaKind:'tv'}}});
    const store=new QuickWorkflowLogStore(storage,()=> '2026-11-29T19:00:00.000Z',()=> 'run-follow',{async write(document){written.push(structuredClone(document));}});
    const run=await store.start('Panini',sourceUrl,context,details);
    await store.append({phase:'create',kind:'response',payload:{id:'wf-1'}},run);
    expect((await store.read())?.followRun?.progress.processedAt).toBeNull();
    await store.append({phase:'start',kind:'response',payload:{id:'wf-1'}},run);
    await store.flushHistory();
    const log=await store.read();
    expect(log?.followRun?.progress).toMatchObject({phase:'start',status:'succeeded',workflowId:'wf-1',processedEpisodes:[{versionKey:'1080p',season:1,episode:1}]});
    expect(written.at(-1)).toEqual(log);
    expect(written[0]?.followRun?.progress.processedAt).toBeNull();
  });

  it('stores the complete TCS Follow registration request and response', async () => {
    const store = new QuickWorkflowLogStore(memoryStorage(),
      () => '2026-12-15T10:00:00.000Z', () => 'run-follow');
    const runId = await store.start('Show_S02', sourceUrl);
    await store.recordFollowRegistration(runId, {
      schemaVersion: 1, tmdbId: 12345, seasonNumber: 2, title: 'Show', year: 2026,
      collaborator: '@tester',
      rootWorkflowId: '8247698', submittedEpisodes: [1], selectedQualities: ['1080p'],
      hosts: ['terabytez.org'], versions: [{
        videoCodec: 'HEVC/H.265',
        quality: '1080p', packageName: 'Show S02 1080p', siteId: 'hditaliabits',
        sourceVariantKey: 'hditaliabits:595705:s02:1080p',
        articleUrl: 'https://hditaliabits.online/595705-show.html',
        landingUrl: 'https://hditaliabits.online/595705-show.html',
        deliveryPath: {type: 'direct', entryUrl: 'https://hditaliabits.online/595705-show.html',
          lastUnlockedUrl: 'https://hditaliabits.online/595705-show.html'},
      }], rarLinks: ['https://terabytez.org/a/show.S02E01.part1.rar'],
      startedAt: '2026-12-15T09:59:59.000Z',
    }, {rootWorkflowId: '8247698', created: true, followEnabled: true,
      status: 'active', lastError: null});

    expect(await store.read()).toMatchObject({followRegistration: {
      recordedAt: '2026-12-15T10:00:00.000Z',
      request: {
        rootWorkflowId: '8247698', tmdbId: 12345, seasonNumber: 2, submittedEpisodes: [1],
        versions: [{sourceVariantKey: 'hditaliabits:595705:s02:1080p',
          deliveryPath: {type: 'direct'}}],
      },
      response: {rootWorkflowId: '8247698', created: true, followEnabled: true,
        status: 'active', lastError: null},
    }});
  });


  it('persists the source URL in normal file and storage logs', async () => {
    const written: unknown[] = [];
    const store = new QuickWorkflowLogStore(memoryStorage(), undefined, undefined, {
      async write(document) { written.push(structuredClone(document)); },
    });
    const id = await store.start('Film', sourceUrl);
    await store.append({ phase: 'start', kind: 'response', payload: { id: 'wf-1' } }, id);
    await store.flushHistory();
    expect(await store.read()).toMatchObject({ sourceUrl });
    expect(written).toHaveLength(2);
    expect(written.every((document) => (document as { sourceUrl: string }).sourceUrl === sourceUrl)).toBe(true);
  });

  it('clears the old latest log without a source URL', async () => {
    const storage = memoryStorage();
    storage.values['jspider.quickWorkflowLog'] = {
      runId: 'old', workflowName: 'Old', fileName: 'old.json',
      startedAt: '2026-11-17T16:00:00.000Z', updatedAt: '2026-11-17T16:00:00.000Z', entries: [],
    };
    expect(await new QuickWorkflowLogStore(storage).read()).toBeNull();
    expect(storage.values['jspider.quickWorkflowLog']).toBeUndefined();
  });

  it('uses the indexed Follow filename only when a Follow context is supplied', async () => {
    const storage = memoryStorage();
    const follow: FollowSeasonLogContext = {
      mediaKind: 'tv', tmdbId: 12345, season: 10,
      hosts: ['terabytez.org'], title: 'MasterChef', sourceUrl,
    };
    const store = new QuickWorkflowLogStore(
      storage, () => '2026-11-23T13:32:11.004Z', () => 'run-follow',
    );

    await store.start('MasterChef S10', sourceUrl, follow);

    expect(await store.read()).toMatchObject({
      sourceUrl, follow,
      fileName: expect.stringMatching(/_follow_tmdb-tv-12345_host-terabytez_MasterChef_S10\.json$/),
    });
  });

  it('replaces the previous run and appends timestamped JSON entries in order', async () => {
    const storage = memoryStorage();
    const times = [
      '2026-11-17T16:00:00.000Z',
      '2026-11-17T16:00:01.000Z',
      '2026-11-17T16:00:02.000Z',
      '2026-11-17T17:00:00.000Z',
    ];
    const written: unknown[] = [];
    const store = new QuickWorkflowLogStore(
      storage,
      () => times.shift()!,
      () => 'run-1',
      { async write(document) { written.push(structuredClone(document)); } },
    );

    const runId = await store.start('Film / Test', sourceUrl);
    await store.append({
      phase: 'submission', kind: 'request',
      payload: { autodownload: true, packages: [{ name: 'Film', links: ['https://host/file.rar'] }] },
    }, runId);
    await store.flushHistory();
    await store.append({
      phase: 'submission', kind: 'response',
      payload: [{ jd_id: 'jd', taskflow_id: '1234567' }],
    }, runId);
    await store.flushHistory();

    expect(await store.read()).toEqual({
      workflowName: 'Film / Test', sourceUrl,
      fileName: createWorkflowLogFilename('Film / Test', '2026-11-17T16:00:00.000Z'),
      startedAt: '2026-11-17T16:00:00.000Z',
      updatedAt: '2026-11-17T16:00:02.000Z',
      runId: 'run-1',
      entries: [
        {
          timestamp: '2026-11-17T16:00:01.000Z', phase: 'submission', kind: 'request',
          payload: { autodownload: true, packages: [{ name: 'Film', links: ['https://host/file.rar'] }] },
        },
        {
          timestamp: '2026-11-17T16:00:02.000Z', phase: 'submission', kind: 'response',
          payload: [{ jd_id: 'jd', taskflow_id: '1234567' }],
        },
      ],
    });
    expect(written).toHaveLength(3);
    expect(written.at(-1)).toEqual(await store.read());

    await store.start('Secondo film', sourceUrl);
    expect(await store.read()).toEqual({
      workflowName: 'Secondo film', sourceUrl,
      fileName: createWorkflowLogFilename('Secondo film', '2026-11-17T17:00:00.000Z'),
      startedAt: '2026-11-17T17:00:00.000Z',
      updatedAt: '2026-11-17T17:00:00.000Z',
      runId: 'run-1',
      entries: [],
    });
  });

  it('keeps storage logging operational when file history cannot be written', async () => {
    const storage = memoryStorage();
    const store = new QuickWorkflowLogStore(
      storage,
      () => '2026-11-17T16:00:00.000Z',
      () => 'run-1',
      { async write() { throw new Error('folder unavailable'); } },
    );

    const runId = await store.start('Film', sourceUrl);
    await store.append({ phase: 'submission', kind: 'error', payload: { message: 'failed' } }, runId);

    await expect(store.read()).resolves.toMatchObject({
      workflowName: 'Film', entries: [{ payload: { message: 'failed' } }],
    });
  });

  it('can require one exact run to be durably mirrored for remote Follow', async () => {
    const storage = memoryStorage();
    const written: QuickWorkflowLogDocument[] = [];
    const store = new QuickWorkflowLogStore(storage, () => '2026-12-05T12:00:00.000Z', undefined, {
      async write(document) { written.push(structuredClone(document)); return true; },
    });
    const requestedRunId = '8f29f506-e4a1-4f85-bf30-7ad68994cafa';
    const runId = await store.start('Show', sourceUrl, undefined, undefined, undefined, requestedRunId);
    await expect(store.persistHistory(runId)).resolves.toMatchObject({ runId: requestedRunId });
    expect(written.at(-1)).toMatchObject({ runId: requestedRunId });

    const failing = new QuickWorkflowLogStore(storage, undefined, undefined, {
      async write() { throw new Error('disk full'); },
    });
    const failedRun = await failing.start('Show', sourceUrl);
    await expect(failing.persistHistory(failedRun)).rejects.toThrow('disk full');

    const unavailable = new QuickWorkflowLogStore(storage, undefined, undefined, {
      async write() { return false; },
    });
    const unavailableRun = await unavailable.start('Show', sourceUrl);
    await expect(unavailable.persistHistory(unavailableRun))
      .rejects.toThrow('Persistenza del log TCS Follow non riuscita.');
  });

  it('does not block Quick Workflow when a filesystem write never settles', async () => {
    const storage = memoryStorage();
    const store = new QuickWorkflowLogStore(
      storage,
      () => '2026-11-17T16:00:00.000Z',
      () => 'run-1',
      { write: () => new Promise(() => undefined) },
    );

    const outcome = await Promise.race([
      store.start('Film', sourceUrl).then(() => 'started'),
      new Promise<string>((resolve) => setTimeout(() => resolve('blocked'), 25)),
    ]);

    expect(outcome).toBe('started');
  });

  it('rejects stale events from an older run and serializes concurrent appends', async () => {
    const storage = memoryStorage();
    const history: Array<{ runId: string; entries: unknown[] }> = [];
    const ids = ['run-old', 'run-new'];
    let tick = 0;
    const store = new QuickWorkflowLogStore(
      storage,
      () => `2026-11-17T16:00:0${tick++}.000Z`,
      () => ids.shift()!,
      { async write(document) { history.push(structuredClone(document)); } },
    );
    const oldRun = await store.start('Quick Workflow', sourceUrl);
    const newRun = await store.start('Quick Workflow', sourceUrl);

    await Promise.all([
      store.append({ phase: 'submission', kind: 'response', payload: { old: true } }, oldRun),
      store.append({ phase: 'submission', kind: 'request', payload: { first: true } }, newRun),
      store.append({ phase: 'submission', kind: 'response', payload: { second: true } }, newRun),
    ]);
    await store.flushHistory();

    expect(await store.read()).toMatchObject({
      runId: 'run-new',
      entries: [
        { payload: { first: true } },
        { payload: { second: true } },
      ],
    });
    expect(history.filter((document) => document.runId === 'run-old').at(-1)?.entries)
      .toEqual([expect.objectContaining({ payload: { old: true } })]);
  });

  it('continues the historical file after the latest sidebar log is cleared', async () => {
    const storage = memoryStorage();
    const history: QuickWorkflowLogDocument[] = [];
    const store = new QuickWorkflowLogStore(
      storage,
      () => '2026-11-17T16:00:00.000Z',
      () => 'run-1',
      { async write(document) { history.push(structuredClone(document)); } },
    );
    const runId = await store.start('Film', sourceUrl);

    await store.clear();
    await store.append({ phase: 'submission', kind: 'response', payload: { accepted: true } }, runId);
    await store.flushHistory();

    await expect(store.read()).resolves.toBeNull();
    expect(history.at(-1)?.entries).toEqual([
      expect.objectContaining({ payload: { accepted: true } }),
    ]);
  });

  it('turns circular and bigint values into storable JSON without failing the workflow log', async () => {
    const storage = memoryStorage();
    const store = new QuickWorkflowLogStore(storage, () => '2026-11-17T16:00:00.000Z');
    const payload: Record<string, unknown> = { count: 3n };
    payload.self = payload;

    await store.start('Quick Workflow', sourceUrl);
    await store.append({ phase: 'create', kind: 'error', payload });

    expect((await store.read())?.entries[0]?.payload).toEqual({
      count: '3', self: '[Circular]',
    });
  });

  it('serves get and clear actions without exposing another storage key', async () => {
    const storage = memoryStorage();
    const store = new QuickWorkflowLogStore(storage, () => '2026-11-17T16:00:00.000Z');
    await store.start('Quick Workflow', sourceUrl);

    await expect(handleQuickWorkflowLogAction('taskflow.quickWorkflowLog.get', store))
      .resolves.toMatchObject({ entries: [] });
    await expect(handleQuickWorkflowLogAction('taskflow.quickWorkflowLog.clear', store))
      .resolves.toEqual({ cleared: true });
    await expect(store.read()).resolves.toBeNull();
    await expect(handleQuickWorkflowLogAction('unknown', store)).resolves.toBeUndefined();
  });
});
