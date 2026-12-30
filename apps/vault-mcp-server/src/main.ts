#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface CliIo {
  cwd: string;
}

export const USAGE = [
  'usage: askesis-vault-mcp <command> [options]',
  '',
  '  serve --vault [<path>] [--vault-config=<path>] [--local-agent] [--profile planning|organizing|filing|reading]',
  "        serve the vault over MCP on stdio; a profile exposes only that kind of session's tools",
  "  privacy [standard|private] --vault [<path>]                    show or set the vault's privacy mode",
  '  migrate --vault [<path>] [--execute] [--json]                  preview or apply Askesis/ -> Askesis/ vault migration',
  '  sync-agents [--check]                                          generate or check .agents/agents/ and .claude/agents/ from .agents/definitions/',
  '',
  "  A private vault is served only with --local-agent, which only a local agent's config should pass.",
].join('\n');

export async function main(
  argv: string[],
  io: CliIo = { cwd: process.cwd() },
): Promise<number> {
  const [command, ...rest] = argv;
  switch (command) {
    case 'serve': {
      const { serveVault } = await import('./cli/serve.js');
      return serveVault({ cwd: io.cwd, argv: rest, env: process.env });
    }
    case 'privacy': {
      const { privacyCommand } = await import('./cli/privacy.js');
      return privacyCommand({ cwd: io.cwd, argv: rest, env: process.env });
    }
    case 'migrate': {
      const { migrateCommand } = await import('./cli/migrate.js');
      return migrateCommand({ cwd: io.cwd, argv: rest, env: process.env });
    }
    case 'sync-agents': {
      const { syncAgentsCommand } = await import('./cli/sync-agents.js');
      return syncAgentsCommand({ cwd: io.cwd, argv: rest });
    }
    default:
      console.error(USAGE);
      return command === undefined || command === '--help' ? 0 : 2;
  }
}

const invoked =
  process.argv[1] &&
  realpathSync(process.argv[1]) ===
    realpathSync(fileURLToPath(import.meta.url));
if (invoked) {
  const code = await main(process.argv.slice(2));
  if (code !== 0) process.exitCode = code;
}
