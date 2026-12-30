import { posix } from '@askesis/util-path';
import {
  ASKESIS_ROOT,
  LEGACY_COACH_ROOT,
  LEGACY_PRIVACY_FILE,
  PRIVACY_FILE,
  declaresAskesisId,
  declaresLegacyCoachId,
  migrateLegacyCoachId,
} from '@askesis/vault-domain';
import type { NoteStore } from '../ports/note-store.js';

export interface UnmigratedVaultReport {
  hasLegacyCoachDir: boolean;
  hasLegacyPrivacyFile: boolean;
  message: string;
}

export interface PlannedVaultMove {
  from: string;
  to: string;
}

export interface PlannedFrontmatterUpdate {
  path: string;
  from: 'coach_id';
  to: 'askesis_id';
}

export interface VaultMigrationResult {
  executed: boolean;
  alreadyMigrated: boolean;
  moves: PlannedVaultMove[];
  frontmatterUpdates: PlannedFrontmatterUpdate[];
  removeLegacyDir: boolean;
  conflicts: string[];
}

export async function detectUnmigratedVault(
  store: NoteStore,
): Promise<UnmigratedVaultReport | null> {
  const hasLegacyCoachDir = await store.exists(LEGACY_COACH_ROOT);
  const hasLegacyPrivacyFile = await store.exists(LEGACY_PRIVACY_FILE);
  if (!hasLegacyCoachDir && !hasLegacyPrivacyFile) return null;
  const found: string[] = [];
  if (hasLegacyCoachDir) found.push(`${LEGACY_COACH_ROOT}/`);
  if (hasLegacyPrivacyFile) found.push(LEGACY_PRIVACY_FILE);
  return {
    hasLegacyCoachDir,
    hasLegacyPrivacyFile,
    message: `This vault still uses legacy ${found.join(' and ')} storage. Run \`askesis migrate-vault\` to preview and migrate it to ${ASKESIS_ROOT}/ before running Askesis commands.`,
  };
}

async function collectFiles(
  store: NoteStore,
  dir: string,
  skipTopLevel: ReadonlySet<string>,
  predicate: (path: string) => boolean,
  out: string[],
): Promise<void> {
  const entries = await store.list(dir);
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const child = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.kind === 'dir') {
      if (dir === '' && skipTopLevel.has(entry.name)) continue;
      await collectFiles(store, child, skipTopLevel, predicate, out);
    } else if (entry.kind === 'file' && predicate(child)) {
      out.push(child);
    }
  }
}

export async function migrateVault(
  store: NoteStore,
  options: { execute?: boolean } = {},
): Promise<VaultMigrationResult> {
  const execute = options.execute === true;
  const moves: PlannedVaultMove[] = [];
  const frontmatterUpdates: PlannedFrontmatterUpdate[] = [];
  const conflicts: string[] = [];

  const hasLegacyCoachDir = await store.exists(LEGACY_COACH_ROOT);
  if (hasLegacyCoachDir && (await store.isDir(LEGACY_COACH_ROOT))) {
    const legacyFiles: string[] = [];
    await collectFiles(
      store,
      LEGACY_COACH_ROOT,
      new Set(),
      () => true,
      legacyFiles,
    );
    legacyFiles.sort();
    for (const from of legacyFiles) {
      const rest = from.slice(LEGACY_COACH_ROOT.length + 1);
      const to = posix.join(ASKESIS_ROOT, rest);
      if (await store.exists(to)) {
        conflicts.push(`Destination already exists: ${to}`);
      } else {
        moves.push({ from, to });
      }
    }
  }

  if (await store.exists(LEGACY_PRIVACY_FILE)) {
    if (await store.exists(PRIVACY_FILE)) {
      conflicts.push(
        `Both ${LEGACY_PRIVACY_FILE} and ${PRIVACY_FILE} exist; remove one before migrating`,
      );
    } else {
      moves.push({ from: LEGACY_PRIVACY_FILE, to: PRIVACY_FILE });
    }
  }

  const markdownNotes: string[] = [];
  await collectFiles(
    store,
    '',
    new Set([LEGACY_COACH_ROOT, ASKESIS_ROOT]),
    (p) => p.endsWith('.md'),
    markdownNotes,
  );
  markdownNotes.sort();

  for (const path of markdownNotes) {
    const text = await store.readText(path);
    if (!declaresLegacyCoachId(text)) continue;
    if (declaresAskesisId(text)) {
      conflicts.push(`${path} declares both coach_id and askesis_id`);
    } else {
      frontmatterUpdates.push({ path, from: 'coach_id', to: 'askesis_id' });
    }
  }

  const removeLegacyDir = hasLegacyCoachDir;
  const alreadyMigrated =
    moves.length === 0 &&
    frontmatterUpdates.length === 0 &&
    !removeLegacyDir &&
    conflicts.length === 0;

  if (!execute) {
    return {
      executed: false,
      alreadyMigrated,
      moves,
      frontmatterUpdates,
      removeLegacyDir,
      conflicts,
    };
  }

  if (conflicts.length > 0) {
    throw new Error(
      `Cannot migrate vault due to conflicts:\n- ${conflicts.join('\n- ')}`,
    );
  }

  for (const move of moves) {
    const parent = posix.dirname(move.to);
    if (parent && parent !== '.') await store.makeDir(parent);
    await store.moveFile(move.from, move.to);
  }

  if (removeLegacyDir) {
    await store.removeEmptyDirs(LEGACY_COACH_ROOT);
  }

  for (const update of frontmatterUpdates) {
    const text = await store.readText(update.path);
    const next = migrateLegacyCoachId(text);
    if (next !== null) await store.replaceText(update.path, next);
  }

  return {
    executed: true,
    alreadyMigrated,
    moves,
    frontmatterUpdates,
    removeLegacyDir,
    conflicts: [],
  };
}
