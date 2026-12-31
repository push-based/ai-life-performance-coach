import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { isToolProfile, TOOL_PROFILES, type ToolProfile } from './profiles.js';

export type WorkspaceTool = 'read' | 'write' | 'edit' | 'shell' | 'web';

export const WORKSPACE_TOOL_NAMES: readonly WorkspaceTool[] = [
  'read',
  'write',
  'edit',
  'shell',
  'web',
];

const ANTIGRAVITY_WORKSPACE_TOOLS: Record<WorkspaceTool, readonly string[]> = {
  read: ['read_file'],
  write: ['write_file'],
  edit: ['edit_file'],
  shell: ['run_command'],
  web: ['search_web'],
};

const CLAUDE_WORKSPACE_TOOLS: Record<WorkspaceTool, readonly string[]> = {
  read: ['Read', 'Glob', 'Grep'],
  write: ['Write'],
  edit: ['Edit'],
  shell: ['Bash'],
  web: ['WebSearch', 'WebFetch'],
};

export interface ExtraMcpServer {
  name: string;
  tools: string[];
}

export interface ProductAgentDefinition {
  kind: 'product';
  name: string;
  description: string;
  mcpServer: string;
  profile: ToolProfile;
  localFileWrite?: boolean;
  webAccess?: boolean;
  extraMcpServers?: ExtraMcpServer[];
  skills: string[];
  instructions: string[];
}

export interface ContributorAgentDefinition {
  kind: 'contributor';
  name: string;
  description: string;
  workspaceTools: WorkspaceTool[];
  extraMcpServers?: ExtraMcpServer[];
  skills: string[];
  instructions: string[];
}

export type AgentDefinition =
  ProductAgentDefinition | ContributorAgentDefinition;

export interface GeneratedAgentFile {
  relativePath: string;
  content: string;
}

const PERSONAL_PATH_PATTERNS = [
  /\/Users\/[^\s"'`]+/g,
  /\/home\/[^\s"'`]+/g,
  /[A-Za-z]:\\[^\s"'`]+/g,
  /~\/[^\s"'`]+/g,
];

function isWorkspaceTool(value: string): value is WorkspaceTool {
  return (WORKSPACE_TOOL_NAMES as readonly string[]).includes(value);
}

function assertNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(
      `agent definition field "${field}" must be a non-empty string`,
    );
  }
  return value.trim();
}

function assertStringArray(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(
      `agent definition field "${field}" must be a non-empty string array`,
    );
  }
  return value.map((item, idx) =>
    assertNonEmptyString(item, `${field}[${idx}]`),
  );
}

function parseExtraMcpServers(value: unknown): ExtraMcpServer[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw new Error(
      'agent definition field "extraMcpServers" must be an array',
    );
  }
  return value.map((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`extraMcpServers[${idx}] must be an object`);
    }
    const obj = item as Record<string, unknown>;
    return {
      name: assertNonEmptyString(obj.name, `extraMcpServers[${idx}].name`),
      tools: assertStringArray(obj.tools, `extraMcpServers[${idx}].tools`),
    };
  });
}

function parseWorkspaceTools(
  value: unknown,
  agentName: string,
): WorkspaceTool[] {
  const rawTools = assertStringArray(value, 'workspaceTools');
  const unique: WorkspaceTool[] = [];
  for (const tool of rawTools) {
    if (!isWorkspaceTool(tool)) {
      throw new Error(
        `unknown workspace tool "${tool}" in agent "${agentName}"`,
      );
    }
    if (!unique.includes(tool)) {
      unique.push(tool);
    }
  }
  return unique;
}

export function parseAgentDefinition(raw: unknown): AgentDefinition {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('agent definition must be a JSON object');
  }
  const obj = raw as Record<string, unknown>;
  const name = assertNonEmptyString(obj.name, 'name');
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error(`agent name "${name}" must be lowercase kebab-case`);
  }
  const description = assertNonEmptyString(obj.description, 'description');
  const kindRaw = obj.kind === undefined ? 'product' : obj.kind;
  if (kindRaw !== 'product' && kindRaw !== 'contributor') {
    throw new Error(
      `agent definition field "kind" must be "product" or "contributor" in agent "${name}"`,
    );
  }
  const extraMcpServers = parseExtraMcpServers(obj.extraMcpServers);
  const skills = assertStringArray(obj.skills, 'skills');
  const instructions = assertStringArray(obj.instructions, 'instructions');

  if (kindRaw === 'contributor') {
    if (obj.mcpServer !== undefined || obj.profile !== undefined) {
      throw new Error(
        `contributor agent "${name}" must not declare "mcpServer" or "profile"`,
      );
    }
    if (extraMcpServers?.some((server) => server.name === 'life-vault')) {
      throw new Error(
        `contributor agent "${name}" must not bind the "life-vault" MCP server`,
      );
    }
    const workspaceTools = parseWorkspaceTools(obj.workspaceTools, name);
    return {
      kind: 'contributor',
      name,
      description,
      workspaceTools,
      ...(extraMcpServers && extraMcpServers.length > 0
        ? { extraMcpServers }
        : {}),
      skills,
      instructions,
    };
  }

  const mcpServer = assertNonEmptyString(obj.mcpServer, 'mcpServer');
  const profileRaw = assertNonEmptyString(obj.profile, 'profile');
  if (!isToolProfile(profileRaw)) {
    throw new Error(`unknown tool profile "${profileRaw}" in agent "${name}"`);
  }
  if (
    obj.localFileWrite !== undefined &&
    typeof obj.localFileWrite !== 'boolean'
  ) {
    throw new Error(
      'agent definition field "localFileWrite" must be a boolean',
    );
  }
  const localFileWrite = obj.localFileWrite === true;
  if (obj.webAccess !== undefined && typeof obj.webAccess !== 'boolean') {
    throw new Error('agent definition field "webAccess" must be a boolean');
  }
  const webAccess = obj.webAccess === true;
  return {
    kind: 'product',
    name,
    description,
    mcpServer,
    profile: profileRaw,
    ...(localFileWrite ? { localFileWrite: true } : {}),
    ...(webAccess ? { webAccess: true } : {}),
    ...(extraMcpServers && extraMcpServers.length > 0
      ? { extraMcpServers }
      : {}),
    skills,
    instructions,
  };
}

function yamlQuoted(text: string): string {
  return `'${text.replaceAll("'", "''")}'`;
}

function yamlList(items: readonly string[]): string[] {
  return items.map((item) => `  - ${item}`);
}

export function renderAntigravityAgent(def: AgentDefinition): string {
  const extraTools = (def.extraMcpServers ?? []).flatMap((s) => s.tools);
  const tools =
    def.kind === 'contributor'
      ? def.workspaceTools.flatMap((t) => ANTIGRAVITY_WORKSPACE_TOOLS[t])
      : [
          ...(def.localFileWrite
            ? ['read_file', 'write_file', 'edit_file']
            : ['read_file']),
          ...(def.webAccess ? ['search_web'] : []),
          ...TOOL_PROFILES[def.profile],
          ...extraTools,
        ];
  return [
    '---',
    `name: ${def.name}`,
    `description: ${yamlQuoted(def.description)}`,
    'subagent: true',
    'mainAgent: true',
    'skills:',
    ...yamlList(def.skills),
    'tools:',
    ...yamlList(tools),
    '---',
    '',
    ...def.instructions,
    '',
  ].join('\n');
}

export function renderClaudeAgent(def: AgentDefinition): string {
  const extraServers = def.extraMcpServers ?? [];
  const mcpServers =
    def.kind === 'contributor'
      ? extraServers.map((s) => s.name)
      : [def.mcpServer, ...extraServers.map((s) => s.name)];
  const tools =
    def.kind === 'contributor'
      ? [
          ...def.workspaceTools.flatMap((t) => CLAUDE_WORKSPACE_TOOLS[t]),
          ...extraServers.flatMap((s) =>
            s.tools.map((tool) => `mcp__${s.name}__${tool}`),
          ),
        ]
      : [
          ...(def.localFileWrite ? ['Read', 'Write', 'Edit'] : ['Read']),
          ...(def.webAccess ? ['WebSearch', 'WebFetch'] : []),
          ...TOOL_PROFILES[def.profile].map(
            (tool) => `mcp__${def.mcpServer}__${tool}`,
          ),
          ...extraServers.flatMap((s) =>
            s.tools.map((tool) => `mcp__${s.name}__${tool}`),
          ),
        ];
  return [
    '---',
    `name: ${def.name}`,
    `description: ${yamlQuoted(def.description)}`,
    ...(mcpServers.length > 0 ? ['mcpServers:', ...yamlList(mcpServers)] : []),
    'skills:',
    ...yamlList(def.skills),
    'tools:',
    ...yamlList(tools),
    '---',
    '',
    ...def.instructions,
    '',
  ].join('\n');
}

export function expectedHarnessFiles(
  def: AgentDefinition,
): GeneratedAgentFile[] {
  return [
    {
      relativePath: `.agents/agents/${def.name}.md`,
      content: renderAntigravityAgent(def),
    },
    {
      relativePath: `.claude/agents/${def.name}.md`,
      content: renderClaudeAgent(def),
    },
  ];
}

export function loadAgentDefinitions(repoRoot: string): AgentDefinition[] {
  const dir = join(repoRoot, '.agents/definitions');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => {
      const text = readFileSync(join(dir, file), 'utf8');
      return parseAgentDefinition(JSON.parse(text));
    });
}

export function syncAgentFiles(repoRoot: string): string[] {
  const definitions = loadAgentDefinitions(repoRoot);
  const written: string[] = [];
  for (const def of definitions) {
    for (const file of expectedHarnessFiles(def)) {
      const fullPath = join(repoRoot, file.relativePath);
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, file.content, 'utf8');
      written.push(file.relativePath);
    }
  }
  return written;
}

export function checkAgentDrift(repoRoot: string): string[] {
  const definitions = loadAgentDefinitions(repoRoot);
  const drifted: string[] = [];
  for (const def of definitions) {
    for (const file of expectedHarnessFiles(def)) {
      const fullPath = join(repoRoot, file.relativePath);
      if (!existsSync(fullPath)) {
        drifted.push(file.relativePath);
        continue;
      }
      const actual = readFileSync(fullPath, 'utf8');
      if (actual !== file.content) {
        drifted.push(file.relativePath);
      }
    }
  }
  return drifted;
}

export function findPersonalPathLeaks(content: string): string[] {
  const leaks: string[] = [];
  for (const pattern of PERSONAL_PATH_PATTERNS) {
    const matches = content.match(pattern);
    if (matches) leaks.push(...matches);
  }
  return leaks;
}

export function resolveSkillFolder(
  repoRoot: string,
  skill: string,
): string | undefined {
  for (const base of ['skills', '.agents/skills']) {
    const skillsRoot = join(repoRoot, base);
    if (!existsSync(skillsRoot)) continue;
    const direct = join(skillsRoot, skill);
    if (existsSync(join(direct, 'SKILL.md'))) return direct;
    for (const entry of readdirSync(skillsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const nested = join(skillsRoot, entry.name, skill);
      if (existsSync(join(nested, 'SKILL.md'))) return nested;
    }
  }
  return undefined;
}

export function findSkillToolViolations(
  repoRoot: string,
  def: AgentDefinition,
  knownTools: readonly string[],
): string[] {
  const allowed =
    def.kind === 'product'
      ? new Set<string>(TOOL_PROFILES[def.profile])
      : new Set<string>(
          (def.extraMcpServers ?? []).flatMap((server) => server.tools),
        );
  const violations: string[] = [];
  for (const skill of def.skills) {
    const folder = resolveSkillFolder(repoRoot, skill);
    if (!folder) {
      violations.push(`${def.name} / ${skill}: skill directory missing`);
      continue;
    }
    const text = readdirSync(folder)
      .filter((file) => file.endsWith('.md'))
      .map((file) => readFileSync(join(folder, file), 'utf8'))
      .join('\n');
    if (def.kind === 'contributor') {
      if (text.includes('mcp__life-vault__')) {
        violations.push(`${def.name} / ${skill}: life-vault`);
      }
      continue;
    }
    for (const tool of knownTools) {
      if (text.includes(`\`${tool}\``) && !allowed.has(tool)) {
        violations.push(`${def.name} / ${skill}: ${tool}`);
      }
    }
  }
  return violations;
}
