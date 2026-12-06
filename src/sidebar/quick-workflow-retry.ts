// Holds only the original prepared request; never reads the page or edited fields.
export class QuickWorkflowRetry<T> {
  private request: Record<string, unknown> | null = null;
  private failure: unknown;
  private generation = 0;
  busy = false;

  constructor(
    private readonly execute: (request: Record<string, unknown>, previousFailure?: unknown) => Promise<T>,
    private readonly changed: () => void,
  ) {}

  get available(): boolean {
    const error = this.failure as {quickWorkflowPhase?: string; retrySubmission?: boolean} | undefined;
    return this.request !== null && error?.quickWorkflowPhase === 'submission' && error.retrySubmission === true;
  }

  clear(): void {
    this.generation++;
    this.request = null;
    this.failure = undefined;
    this.busy = false;
  }

  start(request: Record<string, unknown>): Promise<T> {
    if (this.busy) return Promise.reject(new Error('Quick Workflow già in corso.'));
    this.request = structuredClone(request);
    this.failure = undefined;
    return this.run();
  }

  resume(): Promise<T> {
    if (this.busy || !this.available) return Promise.reject(new Error('Submission non riprendibile.'));
    return this.run();
  }

  private async run(): Promise<T> {
    const generation = this.generation;
    const request = structuredClone(this.request!);
    this.busy = true;
    this.changed();
    try {
      const result = await this.execute(request, this.failure);
      if (generation === this.generation) this.clear();
      return result;
    } catch (reason) {
      if (generation === this.generation) this.failure = reason;
      throw reason;
    } finally {
      if (generation === this.generation) this.busy = false;
      this.changed();
    }
  }
}
