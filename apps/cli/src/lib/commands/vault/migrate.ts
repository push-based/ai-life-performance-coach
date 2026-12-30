import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';
import { ApplicationError } from '@askesis/application';
import type { CoachConfig } from '../../config.js';
import { confirm, paint, type Terminal } from '../../terminal/index.js';

const execFileAsync = promisify(execFile);

const MigrationOutput = z.object({
  root: z.string(),
  executed: z.boolean(),
  alreadyMigrated: z.boolean(),
  moves: z.array(z.object({ from: z.string(), to: z.string() })),
  frontmatterUpdates: z.array(
    z.object({
      path: z.string(),
      from: z.string(),
      to: z.string(),
    }),
  ),
  removeLegacyDir: z.boolean(),
  conflicts: z.array(z.string()),
});

type MigrationOutput = z.infer<typeof MigrationOutput>;

async function runVaultMigrate(
  config: CoachConfig,
  vaultOverride: string | undefined,
  execute: boolean,
): Promise<MigrationOutput> {
  const args = [config.docsMcpBin, 'migrate', '--vault'];
  const vault = vaultOverride ?? config.vault;
  if (vault) args.push(vault);
  if (execute) args.push('--execute');
  args.push('--json');

  let stdout = '';
  try {
    const res = await execFileAsync(process.execPath, args, {
      maxBuffer: 10 * 1024 * 1024,
    });
    stdout = res.stdout;
  } catch (err) {
    const failed = err as {
      stdout?: string;
      stderr?: string;
      message?: string;
    };
    if (failed.stdout && failed.stdout.trim().startsWith('{')) {
      stdout = failed.stdout;
    } else {
      const detail = failed.stderr?.trim() || failed.message || String(err);
      throw new ApplicationError(detail);
    }
  }

  const parsed = MigrationOutput.safeParse(JSON.parse(stdout));
  if (!parsed.success) {
    throw new ApplicationError(
      `Unexpected migration output: ${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}

export async function migrateVaultCommand(
  config: CoachConfig,
  term: Terminal,
  args: string[],
): Promise<void> {
  const vaultOverride = args[0];
  const preview = await runVaultMigrate(config, vaultOverride, false);

  if (preview.alreadyMigrated) {
    term.print(
      paint(
        'green',
        `Vault at ${preview.root} is already migrated to Askesis/.`,
      ),
    );
    return;
  }

  term.print(paint('bold', `Vault migration preview (${preview.root}):`));
  for (const move of preview.moves) {
    term.print(`  move: ${move.from} -> ${move.to}`);
  }
  for (const update of preview.frontmatterUpdates) {
    term.print(
      `  frontmatter: ${update.path} (${update.from} -> ${update.to})`,
    );
  }
  if (preview.removeLegacyDir) {
    term.print('  remove empty dir: Coach/');
  }

  if (preview.conflicts.length > 0) {
    term.print(paint('red', 'Conflicts detected:'));
    for (const conflict of preview.conflicts) {
      term.print(paint('red', `  - ${conflict}`));
    }
    throw new ApplicationError(
      'Resolve the migration conflicts above before running askesis migrate-vault again.',
    );
  }

  const ok = await confirm(term, 'Apply vault migration?', false);
  if (!ok) {
    term.print(paint('dim', 'Migration cancelled. No files were changed.'));
    return;
  }

  const applied = await runVaultMigrate(config, vaultOverride, true);
  term.print(
    paint(
      'green',
      `Migrated ${applied.root}: ${applied.moves.length} file move(s), ${applied.frontmatterUpdates.length} frontmatter update(s).`,
    ),
  );
}
