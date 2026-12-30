export { createVault } from './create-vault.js';

export { vaultPathOf, notePathOf } from './helpers.js';

export type {
  VaultDeps,
  VaultOptions,
  NoteWithHistory,
  DueReport,
  HarvestResult,
  Versions,
  WriteOutcome,
  PublicEdit,
  WriteResult,
  FilingResult,
  RawListing,
  Vault,
} from './types.js';

export {
  GRAPH_FILE,
  shortLabel,
  writeViewGraph,
  type VaultViewGraph,
} from './view-graph.js';

export {
  detectUnmigratedVault,
  migrateVault,
  type PlannedFrontmatterUpdate,
  type PlannedVaultMove,
  type UnmigratedVaultReport,
  type VaultMigrationResult,
} from './migrate.js';
