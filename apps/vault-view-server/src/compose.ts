import {
  createVault,
  type Vault,
  type VaultOptions,
} from '@askesis/vault-application';
import {
  createFsNoteStore,
  randomHex,
  sha256Hex,
} from '@askesis/vault-adapter-fs';
import { parseMatter } from '@askesis/vault-adapter-markdown';
import { readPdf, renderPdfPages } from '@askesis/vault-adapter-pdf';
import { rankWithFlexSearch } from '@askesis/vault-adapter-search';

export const composeVault = (root: string, opts: VaultOptions = {}): Vault =>
  createVault(
    {
      store: createFsNoteStore(root),
      frontmatter: parseMatter,
      readPdf,
      renderPdfPages,
      rank: rankWithFlexSearch,
      digest: sha256Hex,
      randomHex,
    },
    opts,
  );
