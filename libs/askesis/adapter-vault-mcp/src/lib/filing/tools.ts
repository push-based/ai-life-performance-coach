import type { VaultClient } from '../client/vault-client.js';
import { FilingResult } from './schemas.js';

export class FilingTools {
  constructor(private readonly client: VaultClient) {}

  initVault(args: { execute?: boolean } = {}): Promise<FilingResult> {
    return this.client.call('init_vault', args, FilingResult);
  }

  capture(args: {
    title: string;
    body: string;
    folder?: string;
    execute?: boolean;
  }): Promise<FilingResult> {
    return this.client.call('capture', args, FilingResult);
  }

  fileNote(args: {
    path: string;
    to: string;
    execute?: boolean;
  }): Promise<FilingResult> {
    return this.client.call('file_note', args, FilingResult);
  }

  archiveProject(args: {
    project: string;
    keep?: { note: string; to?: string }[];
    keep_suggested?: boolean;
    execute?: boolean;
  }): Promise<FilingResult> {
    return this.client.call('archive_project', args, FilingResult);
  }
}
