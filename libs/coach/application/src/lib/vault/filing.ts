import type { FilingPlan, FilingRequest, VaultFiling } from '../ports/vault.js';

export class Filing {
  constructor(private readonly filing: VaultFiling) {}

  preview(request: FilingRequest): Promise<FilingPlan> {
    return this.filing.plan(request, false);
  }

  apply(request: FilingRequest): Promise<FilingPlan> {
    return this.filing.plan(request, true);
  }
}
