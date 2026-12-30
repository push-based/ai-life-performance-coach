import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createRequire } from 'node:module';
import {
  resolveVaultForProcess,
  type ProcessVaultOptions,
} from '@askesis/vault-adapter-fs';
import {
  detectUnmigratedVault,
  readPrivacySetting,
} from '@askesis/vault-application';
import { decideLaunch } from '@askesis/vault-domain';
import { composeStore, composeVault } from '../compose.js';
import { createVaultServer } from '../mcp/server.js';
import {
  isToolProfile,
  TOOL_PROFILE_NAMES,
  type ToolProfile,
} from '../mcp/profiles.js';

export const LOCAL_AGENT_FLAG = '--local-agent';

export const REFUSED_EXIT_CODE = 3;

export function profileFlag(argv: string[]): {
  profile?: ToolProfile;
  error?: string;
} {
  const at = argv.findIndex(
    (a) => a === '--profile' || a.startsWith('--profile='),
  );
  if (at === -1) return {};
  const value = argv[at].includes('=')
    ? argv[at].slice('--profile='.length)
    : argv[at + 1];
  if (value && isToolProfile(value)) return { profile: value };
  return {
    error: `unknown tool profile "${value ?? ''}"; use ${TOOL_PROFILE_NAMES.join(', ')}`,
  };
}

export async function serveVault(opts: ProcessVaultOptions): Promise<number> {
  const { root, source } = resolveVaultForProcess(opts);
  const localAgent = opts.argv.includes(LOCAL_AGENT_FLAG);
  const { profile, error } = profileFlag(opts.argv);
  if (error) {
    console.error(`[askesis-vault-mcp] ${error}`);
    return 2;
  }

  const store = composeStore(root);
  const unmigrated = await detectUnmigratedVault(store);
  if (unmigrated) {
    console.error(`[askesis-vault-mcp] ${unmigrated.message}`);
    return REFUSED_EXIT_CODE;
  }

  const decision = decideLaunch(await readPrivacySetting(store), localAgent);
  if (!decision.allowed) {
    console.error(
      `[askesis-vault-mcp] Refused to serve ${root}: ${decision.reason}`,
    );
    return REFUSED_EXIT_CODE;
  }

  const { version } = createRequire(import.meta.url)('../../package.json') as {
    version: string;
  };
  const pkg = { name: 'askesis', version };

  console.error(
    `[askesis-vault-mcp] Vault: ${root} (from ${source}), ${decision.mode} mode${localAgent ? ', local agent' : ''}${profile ? `, ${profile} tools` : ''}`,
  );
  const server = createVaultServer({
    vault: composeVault(root),
    pkg,
    profile,
  });
  await server.connect(new StdioServerTransport());
  console.error(
    `askesis-vault-mcp server started (${pkg.name} v${pkg.version})`,
  );
  return 0;
}
