// Errors carried back to the admin UI as JSON. `step` names the pipeline step that failed so
// the UI can say exactly what went wrong ("push", "behind", "validate", ...).
export class AdminError extends Error {
  readonly status: number;
  readonly step?: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, opts: { status?: number; step?: string; details?: Record<string, unknown> } = {}) {
    super(message);
    this.name = 'AdminError';
    this.status = opts.status ?? 500;
    this.step = opts.step;
    this.details = opts.details;
  }
}

export const stepError = (step: string, message: string, status = 500, details?: Record<string, unknown>) =>
  new AdminError(message, { step, status, details });
