import {
  isPrivacySettingPath,
  parsePrivacySetting,
  PRIVACY_FILE,
  renderPrivacySetting,
  type PrivacyMode,
  type PrivacySetting,
} from '@ai-coach/vault-domain';
import type { NoteStore } from '../ports/note-store.js';

export const PRIVACY_WRITE_REFUSED = `${PRIVACY_FILE} is the vault's privacy setting; no vault tool may change it`;

function refuseSetting(...paths: string[]): void {
  if (paths.some(isPrivacySettingPath)) throw new Error(PRIVACY_WRITE_REFUSED);
}

export function guardPrivacySetting(store: NoteStore): NoteStore {
  return {
    get root() {
      return store.root;
    },
    get separator() {
      return store.separator;
    },
    list: (dir) => store.list(dir),
    exists: (path) => store.exists(path),
    isDir: (path) => store.isDir(path),
    ...(store.fileSize ? { fileSize: (path) => store.fileSize!(path) } : {}),
    readText: (path) => store.readText(path),
    readBytes: (path) => store.readBytes(path),
    async writeText(path, text, opts) {
      refuseSetting(path);
      return store.writeText(path, text, opts);
    },
    async writeBytes(path, bytes, opts) {
      refuseSetting(path);
      return store.writeBytes(path, bytes, opts);
    },
    async replaceText(path, text) {
      refuseSetting(path);
      return store.replaceText(path, text);
    },
    async makeDir(path) {
      refuseSetting(path);
      return store.makeDir(path);
    },
    async moveFile(from, to) {
      refuseSetting(from, to);
      return store.moveFile(from, to);
    },
    async moveDir(from, to) {
      refuseSetting(from, to);
      return store.moveDir(from, to);
    },
    async copyFile(from, to) {
      refuseSetting(to);
      return store.copyFile(from, to);
    },
    async deleteFile(path) {
      refuseSetting(path);
      return store.deleteFile(path);
    },
    removeEmptyDirs: (path) => store.removeEmptyDirs(path),
  };
}

export async function readPrivacySetting(
  store: NoteStore,
): Promise<PrivacySetting> {
  if (!(await store.exists(PRIVACY_FILE))) return parsePrivacySetting(null);
  return parsePrivacySetting(await store.readText(PRIVACY_FILE));
}

export async function writePrivacySetting(
  store: NoteStore,
  mode: PrivacyMode,
): Promise<void> {
  const text = renderPrivacySetting(mode);
  if (await store.exists(PRIVACY_FILE))
    await store.replaceText(PRIVACY_FILE, text);
  else await store.writeText(PRIVACY_FILE, text, { create: true });
}
