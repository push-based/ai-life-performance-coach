import {
  resolveVaultForProcess,
  type ProcessVaultOptions,
} from '@askesis/vault-adapter-fs';
import { migrateVault } from '@askesis/vault-application';
import { composeStore } from '../compose.js';

export async function migrateCommand(
  opts: ProcessVaultOptions,
): Promise<number> {
  const { root } = resolveVaultForProcess(opts);
  const execute = opts.argv.includes('--execute');
  const asJson = opts.argv.includes('--json');

  try {
    const result = await migrateVault(composeStore(root), { execute });
    if (asJson) {
      console.log(JSON.stringify({ root, ...result }));
      return result.conflicts.length > 0 ? 1 : 0;
    }

    if (result.alreadyMigrated) {
      console.log(`${root}: already migrated to Askesis/`);
      return 0;
    }

    const verb = execute ? 'Applied' : 'Planned';
    console.log(`${root}: ${verb} vault migration to Askesis/`);
    for (const m of result.moves) {
      console.log(`  move: ${m.from} -> ${m.to}`);
    }
    for (const u of result.frontmatterUpdates) {
      console.log(`  frontmatter: ${u.path} (${u.from} -> ${u.to})`);
    }
    if (result.removeLegacyDir) {
      console.log(`  remove empty dir: Coach/`);
    }
    for (const c of result.conflicts) {
      console.error(`  conflict: ${c}`);
    }
    if (!execute && result.conflicts.length === 0) {
      console.log('Preview only. Re-run with --execute to apply.');
    }
    return result.conflicts.length > 0 ? 1 : 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[askesis-vault-mcp] ${message}`);
    return 1;
  }
}
