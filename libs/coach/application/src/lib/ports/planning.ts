export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  readOnly: boolean;
}

export interface ToolCall {
  id?: string;
  name: string;
  arguments: Record<string, unknown>;
}

export type AgentMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; toolName: string; content: string };

export interface ToolModelReply {
  content: string;
  toolCalls: ToolCall[];
}

export interface ToolModel {
  chat(
    messages: readonly AgentMessage[],
    tools: readonly ToolDefinition[],
  ): Promise<ToolModelReply>;
}

export interface RawToolResult {
  isError: boolean;
  text: string;
}

export interface PlanningToolbox {
  listTools(): Promise<ToolDefinition[]>;
  callTool(name: string, args: Record<string, unknown>): Promise<RawToolResult>;
  close(): Promise<void>;
}

export interface SkillSummary {
  name: string;
  description: string;
  files: readonly string[];
}

export interface SkillStore {
  list(): readonly SkillSummary[];
  read(skill: string, file?: string): string | null;
}
