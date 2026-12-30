import { UnusableReplyError, VaultRefusedError } from '@askesis/application';
import { VaultContractError, VaultToolError } from '../client/vault-client.js';

export function translate(err: unknown): never {
  if (err instanceof VaultToolError) throw new VaultRefusedError(err.message);
  if (err instanceof VaultContractError)
    throw new UnusableReplyError('vault', err.message);
  throw err;
}
