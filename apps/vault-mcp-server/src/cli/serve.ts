import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createRequire } from 'node:module';
import {
  resolveVaultForProcess,
  type ProcessVaultOptions,
} from '@ai-coach/vault-adapter-fs';
import { readPrivacySetting } from '@ai-coach/vault-application';
import { decideLaunch } from '@ai-coach/vault-domain';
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
    console.error(`[coach-vault-mcp] ${error}`);
    return 2;
  }

  const decision = decideLaunch(
    await readPrivacySetting(composeStore(root)),
    localAgent,
  );
  if (!decision.allowed) {
    console.error(
      `[coach-vault-mcp] Refused to serve ${root}: ${decision.reason}`,
    );
    return REFUSED_EXIT_CODE;
  }

  const { version } = createRequire(import.meta.url)('../../package.json') as {
    version: string;
  };
  const pkg = { name: 'ai-coach', version };

  console.error(
    `[coach-vault-mcp] Vault: ${root} (from ${source}), ${decision.mode} mode${localAgent ? ', local agent' : ''}${profile ? `, ${profile} tools` : ''}`,
  );
  const server = createVaultServer({
    vault: composeVault(root),
    pkg,
    profile,
  });
  await server.connect(new StdioServerTransport());
  console.error(`coach-vault-mcp server started (${pkg.name} v${pkg.version})`);
  return 0;
}
