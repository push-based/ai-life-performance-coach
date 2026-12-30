import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { composeCoachMcp } from '../compose.js';
import { loadCoachMcpConfig } from '../config.js';
import { createCoachMcpServer } from '../mcp/server.js';

export interface ServeCoachOptions {
  argv: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
}

export async function serveCoach(opts: ServeCoachOptions): Promise<void> {
  const parsed = parseArgs({
    args: opts.argv,
    allowPositionals: false,
    options: {
      config: { type: 'string' },
      vault: { type: 'string' },
      today: { type: 'string' },
    },
  });

  const config = loadCoachMcpConfig({
    file: parsed.values.config,
    vault: parsed.values.vault,
    today: parsed.values.today,
    env: opts.env,
    cwd: opts.cwd,
  });

  const { version } = createRequire(import.meta.url)('../../package.json') as {
    version: string;
  };
  const pkg = { name: 'askesis', version };

  const context = composeCoachMcp(config);
  const server = createCoachMcpServer({ deciding: context.deciding, pkg });
  const transport = new StdioServerTransport();

  const cleanup = () => {
    void context.close();
  };
  process.once('SIGINT', cleanup);
  process.once('SIGTERM', cleanup);
  transport.onclose = cleanup;

  console.error(
    `[askesis-mcp] Decision model: ${config.decision.provider}/${config.decision.model} (${config.decision.host})${config.vault ? `, vault: ${config.vault}` : ', no vault configured'}`,
  );
  await server.connect(transport);
  console.error(`askesis-mcp server started (${pkg.name} v${pkg.version})`);
}
