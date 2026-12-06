import type {QuickWorkflowLogEvent} from './taskflow-pipeline';

// A retry is always manual. No response after a POST is an unknown outcome.
export class SubmissionRetryTracker {
  private sent = false;
  private count = 0;
  private rejected = false;

  observe(event: QuickWorkflowLogEvent): void {
    if (event.phase !== 'submission') return;
    if (event.kind === 'request') {
      this.sent = true;
      const packages = (event.payload as {packages?: unknown} | null)?.packages;
      this.count = Array.isArray(packages) ? packages.length : 0;
    }
    if (event.kind === 'response') {
      const items = event.payload;
      this.rejected = Array.isArray(items) && this.count > 0 && items.length === this.count
        && items.every(item => item && typeof item === 'object'
          && typeof item.error === 'string' && item.error.trim()
          && (item.jd_id === null || item.jd_id === undefined || item.jd_id === '')
          && (item.taskflow_id === null || item.taskflow_id === undefined || item.taskflow_id === ''));
    }
  }

  error(reason: unknown): Error {
    return Object.assign(reason instanceof Error ? reason : new Error(String(reason)), {
      quickWorkflowPhase: 'submission', retrySubmission: !this.sent || this.rejected,
    });
  }
}
