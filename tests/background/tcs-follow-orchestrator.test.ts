import { describe, expect, it, vi } from 'vitest';
import {
  TcsFollowOrchestrator,
  type FollowOutboxStore,
  type FollowTaskFlowApi,
  type FollowTcsApi,
} from '../../src/background/tcs-follow-orchestrator';
import {
  createTcsFollowOutbox,
  createTcsFollowOutboxFilename,
  parseTcsFollowOutbox,
  type TcsFollowOutbox,
} from '../../src/domain/tcs-follow-registration';
import { TaskFlowHttpError, TaskFlowNetworkError } from '../../src/background/taskflow-client';
import { TcsFollowError } from '../../src/background/tcs-follow-client';
import type { WorkflowRecord } from '../../src/domain/taskflow-pipeline';

const registrationId = '8f29f506-e4a1-4f85-bf30-7ad68994cafa';
const pairedLogFileName = '2026-12-05_follow_show.json';
const fileName = createTcsFollowOutboxFilename(pairedLogFileName);

function initial(): TcsFollowOutbox {
  return createTcsFollowOutbox({
    registrationId,
    pairedLogFileName,
    draft: {
      workflowId: '4469927',
      show: { tmdbId: 12345, title: 'Show', season: 2 },
      tcs: { collaborator: '@tester' },
      sources: [{
        sourceId: 'a'.repeat(64), siteId: 'titanhd', articleUrl: 'https://titanhd.space/show',
        versions: [{ sourceVariantKey: '1080p', deliveryPaths: [{
          type: 'direct', entryUrl: 'https://titanhd.space/show', lastUnlockedUrl: 'https://titanhd.space/show',
        }] }],
      }],
      selection: { hosts: ['terabytez.org'], versions: [{
        key: '1080p', sourceId: 'a'.repeat(64), sourceVariantKey: '1080p',
        quality: '1080p', packageName: 'Show S02 1080p',
      }] },
      submittedLinks: ['https://terabytez.org/a/show.part1.rar'],
    },
  });
}

class MemoryStore implements FollowOutboxStore {
  readonly documents = new Map<string, TcsFollowOutbox>();
  async write(document: TcsFollowOutbox): Promise<void> {
    this.documents.set(fileName, structuredClone(document));
  }
  async read(name: string) { return structuredClone(this.documents.get(name) ?? null); }
  async update(name: string, change: (current: TcsFollowOutbox) => TcsFollowOutbox | Promise<TcsFollowOutbox>) {
    const current = this.documents.get(name);
    if (!current) throw new Error('missing');
    const updated = parseTcsFollowOutbox(await change(structuredClone(current)));
    this.documents.set(name, structuredClone(updated));
    return updated;
  }
  async listPending() {
    return [...this.documents].filter(([, document]) => document.state !== 'registered')
      .map(([name, document]) => ({ fileName: name, document: structuredClone(document) }));
  }
}

function setup(workflow: WorkflowRecord = { id: '4469927', status: 'created', started_at: null }) {
  const store = new MemoryStore();
  store.documents.set(fileName, initial());
  const taskflow: FollowTaskFlowApi = {
    getWorkflow: vi.fn(async () => workflow),
    startWorkflow: vi.fn(async () => ({ id: '4469927', status: 'waiting_packages' })),
  };
  const tcs: FollowTcsApi = {
    register: vi.fn(async request => ({ rootWorkflowId: request.workflowId, created: true, followEnabled: true })),
  };
  const orchestrator = new TcsFollowOrchestrator(store, taskflow, tcs,
    () => '2026-12-05T12:00:01.000Z');
  return { store, taskflow, tcs, orchestrator };
}

describe('TCS Follow recovery orchestrator', () => {
  it('persists awaiting_start and requested intent before the first Start', async () => {
    const { store, orchestrator } = setup();
    store.documents.clear();
    await orchestrator.prepareForStart(initial());
    expect(store.documents.get(fileName)).toMatchObject({
      state: 'awaiting_start', draft: { startAttempt: { status: 'requested', requestedAt: '2026-12-05T12:00:01.000Z' } },
    });
  });

  it('recovers checkpoint/outbox overlap by GETting and reusing the existing outbox', async () => {
    const { store, taskflow, tcs, orchestrator } = setup();
    const write = vi.spyOn(store, 'write');
    await expect(orchestrator.retryPreparation(initial())).resolves.toMatchObject({state:'registered'});
    expect(taskflow.getWorkflow).toHaveBeenCalledTimes(1);
    expect(taskflow.startWorkflow).toHaveBeenCalledTimes(1);
    expect(tcs.register).toHaveBeenCalledTimes(1);
    expect(write).not.toHaveBeenCalled();
  });

  it('recovers an already-started checkpoint/outbox overlap with GET and TCS only', async () => {
    const { taskflow, tcs, orchestrator } = setup({
      id:'4469927',status:'waiting_packages',started_at:'2026-12-05T11:59:00.000Z',
    });
    await expect(orchestrator.retryPreparation(initial())).resolves.toMatchObject({state:'registered'});
    expect(taskflow.getWorkflow).toHaveBeenCalledTimes(1);
    expect(taskflow.startWorkflow).not.toHaveBeenCalled();
    expect(tcs.register).toHaveBeenCalledTimes(1);
  });

  it.each(['awaiting_start', 'start_failed', 'start_uncertain'] as const)(
    'always GETs workflow before retrying %s and performs only Start when not started', async state => {
      const { store, taskflow, orchestrator } = setup();
      store.documents.set(fileName, parseTcsFollowOutbox({
        ...initial(), state,
        draft: { ...initial().draft, startAttempt: state === 'awaiting_start' ? null : {
          status: 'requested', requestedAt: '2026-12-05T11:00:00.000Z',
        } },
      }));
      await orchestrator.retryStart(fileName);
      expect(taskflow.getWorkflow).toHaveBeenCalledTimes(1);
      expect(taskflow.startWorkflow).toHaveBeenCalledWith('4469927');
      expect(store.documents.get(fileName)?.state).toBe('registered');
    },
  );

  it('GETs and registers an already started workflow without another Start', async () => {
    const { store, taskflow, tcs, orchestrator } = setup({
      id: '4469927', status: 'waiting_packages', started_at: '2026-12-05T11:59:00.000Z',
    });
    await orchestrator.retryStart(fileName);
    expect(taskflow.getWorkflow).toHaveBeenCalledTimes(1);
    expect(taskflow.startWorkflow).not.toHaveBeenCalled();
    expect(tcs.register).toHaveBeenCalledWith(expect.objectContaining({
      workflowId: '4469927', registrationId,
    }), registrationId);
    expect(store.documents.get(fileName)?.state).toBe('registered');
  });

  it('marks certain Start errors failed and uncertain network errors for GET recovery', async () => {
    const certain = setup();
    vi.mocked(certain.taskflow.startWorkflow).mockRejectedValueOnce(
      new TaskFlowHttpError(409, 'workflow.invalid_state', 'no'),
    );
    await certain.orchestrator.retryStart(fileName);
    expect(certain.store.documents.get(fileName)?.state).toBe('start_failed');

    const uncertain = setup();
    vi.mocked(uncertain.taskflow.startWorkflow).mockRejectedValueOnce(new TaskFlowNetworkError());
    await uncertain.orchestrator.retryStart(fileName);
    expect(uncertain.store.documents.get(fileName)?.state).toBe('start_uncertain');
  });

  it.each([
    [new TcsFollowError('registration_conflict', 409), 'conflict'],
    [new TcsFollowError('invalid_request', 400), 'manual_action_required'],
    [new TcsFollowError('unauthorized', 401), 'manual_action_required'],
    [new TcsFollowError('payload_too_large', 413), 'manual_action_required'],
    [new TcsFollowError('follow_api_not_configured', 503), 'manual_action_required'],
    [new TcsFollowError('rate_limited', 429), 'pending'],
    [new TcsFollowError('unavailable', 503), 'pending'],
    [new TcsFollowError('network_error'), 'pending'],
  ] as const)('maps TCS failure %s to %s without replaying TaskFlow', async (failure, state) => {
    const { store, taskflow, tcs, orchestrator } = setup({
      id: '4469927', status: 'waiting_packages', started_at: '2026-12-05T11:59:00.000Z',
    });
    vi.mocked(tcs.register).mockRejectedValueOnce(failure);
    await orchestrator.retryStart(fileName);
    expect(store.documents.get(fileName)?.state).toBe(state);
    expect(taskflow.startWorkflow).not.toHaveBeenCalled();
    expect(store.documents.get(fileName)?.attempts.at(-1)).toEqual(expect.objectContaining({
      errorCode: failure.code,
    }));
  });

  it('retries pending registration with the exact body and idempotency key only', async () => {
    const { store, taskflow, tcs, orchestrator } = setup({
      id: '4469927', status: 'waiting_packages', started_at: '2026-12-05T11:59:00.000Z',
    });
    await orchestrator.retryStart(fileName);
    const registered = store.documents.get(fileName)!;
    store.documents.set(fileName, parseTcsFollowOutbox({ ...registered, state: 'pending' }));
    vi.mocked(tcs.register).mockClear();
    await orchestrator.retryRegistration(fileName);
    expect(tcs.register).toHaveBeenCalledWith(registered.request, registrationId);
    expect(taskflow.getWorkflow).toHaveBeenCalledTimes(1);
    expect(taskflow.startWorkflow).not.toHaveBeenCalled();
  });

  it('does not reopen terminal registration states through the first-run action', async () => {
    const { store, orchestrator } = setup({
      id: '4469927', status: 'waiting_packages', started_at: '2026-12-05T11:59:00.000Z',
    });
    await orchestrator.retryStart(fileName);
    await expect(orchestrator.registerStarted(fileName)).rejects
      .toThrow('Lo stato registered non consente la conferma Start.');
  });

  it('lists every incomplete outbox and requires an explicit filename for recovery', async () => {
    const { store, orchestrator } = setup();
    const second = parseTcsFollowOutbox({
      ...initial(), registrationId: 'f3331e7a-18d2-48bd-a6fe-ad3a4d4ab901',
      pairedLogFileName: 'second.json', draft: { ...initial().draft, workflowId: 'other' },
    });
    store.documents.set('second.tcs.json', second);
    await expect(orchestrator.pending()).resolves.toHaveLength(2);
    await expect(orchestrator.retryStart('missing.tcs.json')).rejects.toThrow('Outbox TCS non trovata');
  });
});
