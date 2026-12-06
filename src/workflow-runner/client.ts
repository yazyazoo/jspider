import { JOB_PREFIX, type WorkflowJob } from './jobs';

export function runWorkflowOperation<T>(
  protectedExecution: boolean,
  action: string,
  data: Record<string, unknown>,
  standard: (action: string, data: Record<string, unknown>) => Promise<T>,
  retryOf?: unknown,
): Promise<T> {
  return protectedExecution ? runInWorkflowTab<T>(action, data, retryOf) : standard(action, data);
}

async function closeFailedAttempt(reason: unknown): Promise<void> {
  if (!reason || typeof reason !== 'object') return;
  const previous = reason as Record<string, unknown>;
  if (previous.retrySubmission !== true || typeof previous.workflowJobId !== 'string'
    || typeof previous.workflowTabId !== 'number') return;
  const key = JOB_PREFIX + previous.workflowJobId;
  const job = (await chrome.storage.local.get(key))[key] as WorkflowJob | undefined;
  if (job?.state !== 'failed' || job.id !== previous.workflowJobId
    || job.request.action !== 'taskflow.quickWorkflow' || job.error?.retrySubmission !== true) {
    throw new Error('Il precedente tentativo non è una Submission fallita riprendibile. Nessun nuovo invio.');
  }
  try {
    const tab = await chrome.tabs.get(previous.workflowTabId);
    if (tab.url === chrome.runtime.getURL(`workflow-runner.html#${job.id}`)) {
      await chrome.tabs.remove(previous.workflowTabId);
    }
  } catch { /* A closed or navigated failed tab must not prevent a manual retry. */ }
}

function failedJob(job: WorkflowJob, tabId: number | undefined): Error {
  return Object.assign(new Error(String(job.error?.message ?? 'Quick Workflow non riuscito.')), job.error, {
    workflowJobId: job.id, workflowTabId: tabId,
  });
}

export async function runInWorkflowTab<T>(action: string, data: Record<string, unknown>, retryOf?: unknown): Promise<T> {
  await closeFailedAttempt(retryOf);
  const id = crypto.randomUUID();
  const key = JOB_PREFIX + id;
  const job: WorkflowJob = {
    id, state: 'pending', request: { target: 'background', action, ...data },
  };
  await chrome.storage.local.set({ [key]: job });
  const tab = await chrome.tabs.create({
    url: chrome.runtime.getURL(`workflow-runner.html#${id}`), active: false,
  });
  if (tab.id !== undefined) await chrome.tabs.update(tab.id, { autoDiscardable: false });
  while (true) {
    const current = (await chrome.storage.local.get(key))[key] as WorkflowJob | undefined;
    if (current?.state === 'succeeded') return current.result as T;
    if (current?.state === 'failed') {
      throw failedJob(current, tab.id);
    }
    if (tab.id === undefined) throw new Error('Scheda di esecuzione JSpider non disponibile.');
    try { await chrome.tabs.get(tab.id); }
    catch {
      // Completion can be persisted and the runner closed between this poll's
      // first storage read and tabs.get. Check again before reporting an abort.
      const completed = (await chrome.storage.local.get(key))[key] as WorkflowJob | undefined;
      if (completed?.state === 'succeeded') return completed.result as T;
      if (completed?.state === 'failed') {
        throw failedJob(completed, tab.id);
      }
      throw new Error('Scheda di esecuzione chiusa. TaskFlow potrebbe avere già ricevuto i package: verifica nella WebUI prima di riprovare.');
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}
