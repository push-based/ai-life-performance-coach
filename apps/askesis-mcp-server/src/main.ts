#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface CliIo {
  cwd: string;
}

export const USAGE = [
  'usage: askesis-mcp <command> [options]',
  '',
  '  serve [--config <path>] [--vault <path>] [--today YYYY-MM-DD]   serve Askesis decision ranking over MCP on stdio',
].join('\n');

export async function main(
  argv: string[],
  io: CliIo = { cwd: process.cwd() },
): Promise<number> {
  const [command, ...rest] = argv;
  switch (command) {
    case 'serve': {
      const { serveCoach } = await import('./cli/serve.js');
      await serveCoach({ cwd: io.cwd, argv: rest, env: process.env });
      return 0;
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
