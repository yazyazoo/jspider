import {
  markTcsFollowRegistrationPending,
  markTcsFollowStartRequested,
  parseTcsFollowOutbox,
  createTcsFollowOutboxFilename,
  type TcsFollowAttempt,
  type TcsFollowOutbox,
  type TcsFollowOutboxState,
  type TcsFollowRegistrationRequest,
} from '../domain/tcs-follow-registration';
import type { PendingTcsFollowOutbox } from './tcs-follow-outbox';
import {
  TaskFlowHttpError,
  taskFlowWorkflowStarted,
} from './taskflow-client';
import { TcsFollowError } from './tcs-follow-client';
import type { WorkflowRecord } from '../domain/taskflow-pipeline';

export interface FollowOutboxStore {
  write(document: TcsFollowOutbox): Promise<void>;
  read(fileName: string): Promise<TcsFollowOutbox | null>;
  update(
    fileName: string,
    change: (current: TcsFollowOutbox) => TcsFollowOutbox | Promise<TcsFollowOutbox>,
  ): Promise<TcsFollowOutbox>;
  listPending(): Promise<PendingTcsFollowOutbox[]>;
}

export interface FollowTaskFlowApi {
  getWorkflow(workflowId: string): Promise<WorkflowRecord>;
  startWorkflow(workflowId: string): Promise<WorkflowRecord>;
}

export interface FollowTcsApi {
  register(
    request: TcsFollowRegistrationRequest,
    registrationId: string,
  ): Promise<{ rootWorkflowId: string; created: boolean; followEnabled: boolean }>;
}

const START_RECOVERY_STATES = new Set<TcsFollowOutboxState>([
  'awaiting_start', 'start_failed', 'start_uncertain',
]);
const MANUAL_TCS_CODES = new Set([
  'invalid_request', 'unauthorized', 'payload_too_large',
  'follow_api_not_configured', 'permission_denied', 'missing_token',
  'invalid_response', 'response_too_large', 'unexpected_status',
]);

function transition(
  document: TcsFollowOutbox,
  state: TcsFollowOutboxState,
  attempt?: TcsFollowAttempt,
): TcsFollowOutbox {
  return parseTcsFollowOutbox({
    ...document,
    state,
    attempts: attempt ? [...document.attempts, attempt] : document.attempts,
  });
}

function workflowStartedAt(workflow: WorkflowRecord, fallback: string): string {
  const value = workflow.started_at ?? workflow.startedAt;
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : fallback;
}

export class TcsFollowOrchestrator {
  private readonly operations = new Map<string, Promise<void>>();

  constructor(
    private readonly store: FollowOutboxStore,
    private readonly taskflow: FollowTaskFlowApi,
    private readonly tcs: FollowTcsApi,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  private locked<T>(fileName: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.operations.get(fileName) ?? Promise.resolve();
    const result = previous.then(operation, operation);
    const settled = result.then(() => undefined, () => undefined);
    this.operations.set(fileName, settled);
    void settled.finally(() => {
      if (this.operations.get(fileName) === settled) this.operations.delete(fileName);
    });
    return result;
  }

  pending(): Promise<PendingTcsFollowOutbox[]> {
    return this.store.listPending();
  }

  async prepareForStart(document: TcsFollowOutbox): Promise<{ fileName: string; document: TcsFollowOutbox }> {
    const fileName = createTcsFollowOutboxFilename(document.pairedLogFileName);
    return this.locked(fileName, async () => {
      await this.store.write(document);
      const updated = await this.store.update(fileName, current =>
        markTcsFollowStartRequested(current, this.now()));
      return { fileName, document: updated };
    });
  }

  async retryPreparation(document: TcsFollowOutbox): Promise<TcsFollowOutbox> {
    const fileName = createTcsFollowOutboxFilename(document.pairedLogFileName);
    return this.locked(fileName, async () => {
      const workflow = await this.taskflow.getWorkflow(document.draft.workflowId);
      let current = await this.store.read(fileName);
      if (current) {
        if (current.registrationId !== document.registrationId
          || current.draft.workflowId !== document.draft.workflowId) {
          throw new Error('Checkpoint e outbox TCS Follow non coerenti.');
        }
      } else {
        await this.store.write(document);
        current = await this.store.update(fileName, value =>
          markTcsFollowStartRequested(value, this.now()));
      }
      if (current.state === 'registered' || current.state === 'conflict') return current;
      if (['pending', 'manual_action_required'].includes(current.state)) {
        if (!taskFlowWorkflowStarted(workflow)) {
          throw new Error('Workflow TaskFlow non avviato ma outbox già pronta per TCS.');
        }
        return this.registerRequestUnlocked(fileName, current);
      }
      if (!START_RECOVERY_STATES.has(current.state)) {
        throw new Error(`Lo stato ${current.state} non consente il recupero preparazione.`);
      }
      if (taskFlowWorkflowStarted(workflow)) {
        return this.registerStartedUnlocked(fileName, workflowStartedAt(workflow, this.now()));
      }
      await this.store.update(fileName, value => markTcsFollowStartRequested(value, this.now()));
      let started: WorkflowRecord;
      try { started = await this.taskflow.startWorkflow(current.draft.workflowId); }
      catch (reason) { return this.recordStartFailureUnlocked(fileName, reason); }
      if (!taskFlowWorkflowStarted(started)) {
        return this.recordStartFailureUnlocked(fileName, new Error('Risposta Start non conclusiva.'));
      }
      return this.registerStartedUnlocked(fileName, workflowStartedAt(started, this.now()));
    });
  }

  private async document(fileName: string): Promise<TcsFollowOutbox> {
    const match = (await this.store.listPending()).find(entry => entry.fileName === fileName);
    if (!match) throw new Error(`Outbox TCS non trovata: ${fileName}`);
    return match.document;
  }

  private async recordStartFailureUnlocked(fileName: string, reason: unknown): Promise<TcsFollowOutbox> {
    const certainHttpFailure = reason instanceof TaskFlowHttpError && reason.status >= 400;
    return this.store.update(fileName, current => transition(
      current,
      certainHttpFailure ? 'start_failed' : 'start_uncertain',
    ));
  }

  recordStartFailure(fileName: string, reason: unknown): Promise<TcsFollowOutbox> {
    return this.locked(fileName, () => this.recordStartFailureUnlocked(fileName, reason));
  }

  private async registerRequestUnlocked(
    fileName: string,
    document: TcsFollowOutbox,
  ): Promise<TcsFollowOutbox> {
    if (!document.request) throw new Error('Richiesta TCS Follow mancante.');
    try {
      await this.tcs.register(document.request, document.registrationId);
      return this.store.update(fileName, current => transition(current, 'registered', {
        timestamp: this.now(), outcome: 'registered',
      }));
    } catch (reason) {
      const failure = reason instanceof TcsFollowError
        ? reason : new TcsFollowError('network_error');
      const state: TcsFollowOutboxState = failure.code === 'registration_conflict'
        ? 'conflict' : MANUAL_TCS_CODES.has(failure.code) ? 'manual_action_required' : 'pending';
      return this.store.update(fileName, current => transition(current, state, {
        timestamp: this.now(), outcome: 'registration_failed',
        ...(failure.status === undefined ? {} : { httpStatus: failure.status }),
        errorCode: failure.code,
      }));
    }
  }

  private async registerStartedUnlocked(
    fileName: string,
    startedAt: string,
  ): Promise<TcsFollowOutbox> {
    const pending = await this.store.update(fileName, current => {
      if (!START_RECOVERY_STATES.has(current.state)) {
        throw new Error(`Lo stato ${current.state} non consente la conferma Start.`);
      }
      return markTcsFollowRegistrationPending(current, startedAt);
    });
    return this.registerRequestUnlocked(fileName, pending);
  }

  registerStarted(fileName: string, startedAt = this.now()): Promise<TcsFollowOutbox> {
    return this.locked(fileName, () => this.registerStartedUnlocked(fileName, startedAt));
  }

  retryStart(fileName: string): Promise<TcsFollowOutbox> {
    return this.locked(fileName, async () => {
      const current = await this.document(fileName);
      if (!START_RECOVERY_STATES.has(current.state)) {
        throw new Error(`Lo stato ${current.state} non consente Riprova Start.`);
      }
      const workflow = await this.taskflow.getWorkflow(current.draft.workflowId);
      if (taskFlowWorkflowStarted(workflow)) {
        return this.registerStartedUnlocked(fileName, workflowStartedAt(workflow, this.now()));
      }
      await this.store.update(fileName, document =>
        markTcsFollowStartRequested(document, this.now()));
      let started: WorkflowRecord;
      try {
        started = await this.taskflow.startWorkflow(current.draft.workflowId);
      } catch (reason) {
        return this.recordStartFailureUnlocked(fileName, reason);
      }
      if (!taskFlowWorkflowStarted(started)) {
        return this.recordStartFailureUnlocked(fileName, new Error('Risposta Start non conclusiva.'));
      }
      return this.registerStartedUnlocked(fileName, workflowStartedAt(started, this.now()));
    });
  }

  retryRegistration(fileName: string): Promise<TcsFollowOutbox> {
    return this.locked(fileName, async () => {
      const current = await this.document(fileName);
      if (!['pending', 'manual_action_required'].includes(current.state)) {
        throw new Error(`Lo stato ${current.state} non consente il retry TCS.`);
      }
      const pending = current.state === 'pending' ? current
        : await this.store.update(fileName, document => transition(document, 'pending'));
      return this.registerRequestUnlocked(fileName, pending);
    });
  }
}
