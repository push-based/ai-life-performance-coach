import { localDate } from '../climb/record-types.js';
import {
  executeExpression,
  listExpressions,
  planExpression,
} from '../expression/expression-plan.js';
import { scanVault } from '../notes/scan.js';
import type { VaultRuntime } from './helpers.js';
import type { Vault } from './types.js';

export function createExpressionSlice(
  rt: VaultRuntime,
): Pick<Vault, 'listExpressions' | 'createExpression'> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    listExpressions: async (filter) =>
      listExpressions(await scanVault(store, parse), filter),
    async createExpression(input, execute) {
      const [tree, notes] = await rt.snapshot();
      const plan = planExpression(tree, notes, input, localDate(rt.now()));
      const { content: _c, ...rest } = plan;
      if (!execute || plan.errors.length || plan.collisions.length) {
        return { ...rest, executed: false };
      }
      await executeExpression(store, plan);
      return { ...rest, executed: true };
    },
  };
}
