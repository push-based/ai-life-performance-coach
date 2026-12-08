import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Deciding } from '@ai-coach/application';
import { createRankDecisionsTool } from './tools/rank-decisions.js';
import type { ToolDef } from './tool-types.js';

export const COACH_MCP_INSTRUCTIONS = [
  'You have access to the ai-coach decision-ranking server.',
  "- 'rank_decisions' — rank a generic list of candidate options (books, tasks, plans, learning topics, or any decision options) through the configured decision model (Basal). Returns the same structured JSON schema as `coach decide rank --json`.",
  'Privacy boundary: live vault context is gathered only when the configured decision-model endpoint is on loopback (127.0.0.1, localhost, ::1) and may be opted out with include_vault_context: false. Remote endpoints never receive vault context.',
].join('\n\n');

export function createCoachTools(deciding: Deciding): ToolDef[] {
  return [createRankDecisionsTool(deciding)];
}

export interface CoachMcpServerOptions {
  deciding: Deciding;
  pkg: { name: string; version: string };
}

export function createCoachMcpServer({
  deciding,
  pkg,
}: CoachMcpServerOptions): McpServer {
  const server = new McpServer(
    {
      name: `${pkg.name}-coach`,
      version: pkg.version,
    },
    { instructions: COACH_MCP_INSTRUCTIONS },
  );

  for (const tool of createCoachTools(deciding)) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.schema,
        annotations: tool.annotations,
      },
      tool.handler,
    );
  }

  return server;
}
