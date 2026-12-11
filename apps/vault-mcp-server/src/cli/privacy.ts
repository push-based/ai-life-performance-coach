import {
  resolveVaultForProcess,
  type ProcessVaultOptions,
} from '@ai-coach/vault-adapter-fs';
import {
  readPrivacySetting,
  writePrivacySetting,
} from '@ai-coach/vault-application';
import {
  isPrivacyMode,
  PRIVACY_FILE,
  PRIVACY_MODES,
} from '@ai-coach/vault-domain';
import { composeStore } from '../compose.js';

export async function privacyCommand(
  opts: ProcessVaultOptions,
): Promise<number> {
  const { root } = resolveVaultForProcess(opts);
  const store = composeStore(root);
  const [first] = opts.argv;
  const wanted =
    first !== undefined && !first.startsWith('-') ? first : undefined;

  if (wanted === undefined) {
    const setting = await readPrivacySetting(store);
    if (!setting.ok) {
      console.error(`${root}: ${setting.error}`);
      return 1;
    }
    console.log(
      `${root}: ${setting.mode}${setting.declared ? '' : ` (no ${PRIVACY_FILE}, so standard by default)`}`,
    );
    return 0;
  }

  if (!isPrivacyMode(wanted)) {
    console.error(
      `unknown privacy mode "${wanted}"; use ${PRIVACY_MODES.join(' or ')}`,
    );
    return 2;
  }

  await writePrivacySetting(store, wanted);
  console.log(`${root}: privacy set to ${wanted} in ${PRIVACY_FILE}`);
  return 0;
}
