import { checkAgentDrift, syncAgentFiles } from '../mcp/agents.js';

export interface SyncAgentsArgs {
  cwd: string;
  argv: string[];
}

export function syncAgentsCommand({ cwd, argv }: SyncAgentsArgs): number {
  const checkOnly = argv.includes('--check');
  if (checkOnly) {
    const drifted = checkAgentDrift(cwd);
    if (drifted.length > 0) {
      console.error(
        `Agent files out of sync with .agents/definitions/: ${drifted.join(', ')}. Run "npm run agents:sync".`,
      );
      return 1;
    }
    console.log('All generated harness agent files are up to date.');
    return 0;
  }
  const written = syncAgentFiles(cwd);
  console.log(`Synced ${written.length} agent files: ${written.join(', ')}`);
  return 0;
}
