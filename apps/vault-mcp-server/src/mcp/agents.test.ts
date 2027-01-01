import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { composeVault } from '../compose.js';
import {
  checkAgentDrift,
  expectedHarnessFiles,
  findPersonalPathLeaks,
  findSkillToolViolations,
  loadAgentDefinitions,
  parseAgentDefinition,
  syncAgentFiles,
} from './agents.js';
import { TOOL_PROFILES } from './profiles.js';
import { createVaultTools } from './registry.js';

const REPO_ROOT = join(import.meta.dirname, '../../../..');

function allVaultTools(): string[] {
  const dir = mkdtempSync(join(tmpdir(), 'vault-agents-tools-'));
  try {
    return createVaultTools(composeVault(dir)).map((t) => t.name);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('dedicated harness agents', () => {
  it('loads valid agent definitions from .agents/definitions/', () => {
    const defs = loadAgentDefinitions(REPO_ROOT);
    expect(defs.map((d) => d.name)).toEqual([
      'builder',
      'exam',
      'learn',
      'learning',
      'organize-projects',
      'planner',
      'planning',
      'product-designer',
      'progress',
      'reading',
      'reviewer',
      'source',
      'teach',
      'writing',
    ]);
  });

  it('keeps committed Antigravity and Claude Code agent files in sync with definitions', () => {
    expect(checkAgentDrift(REPO_ROOT)).toEqual([]);
  });

  it('fails drift check and names the file when a generated agent file is edited by hand', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'vault-agents-drift-'));
    try {
      cpSync(
        join(REPO_ROOT, '.agents/definitions'),
        join(scratch, '.agents/definitions'),
        { recursive: true },
      );
      syncAgentFiles(scratch);
      expect(checkAgentDrift(scratch)).toEqual([]);

      const target = join(scratch, '.claude/agents/planning.md');
      writeFileSync(target, `${readFileSync(target, 'utf8')}\nmanual edit\n`);
      expect(checkAgentDrift(scratch)).toEqual(['.claude/agents/planning.md']);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });

  it('keeps personal paths out of every generated agent file', () => {
    for (const def of loadAgentDefinitions(REPO_ROOT)) {
      for (const file of expectedHarnessFiles(def)) {
        expect(findPersonalPathLeaks(file.content)).toEqual([]);
      }
    }
  });

  it('restricts each generated agent file to its server profile tools', () => {
    const planning = loadAgentDefinitions(REPO_ROOT).find(
      (d) => d.name === 'planning',
    );
    expect(planning).toBeDefined();
    if (!planning) return;
    const files = expectedHarnessFiles(planning);
    const agy = files.find(
      (f) => f.relativePath === '.agents/agents/planning.md',
    );
    const claude = files.find(
      (f) => f.relativePath === '.claude/agents/planning.md',
    );
    expect(agy?.content).toContain('subagent: true');
    expect(agy?.content).toContain('  - decide-rank');
    expect(agy?.content).toContain('  - rank_decisions');
    expect(claude?.content).toContain(
      'mcpServers:\n  - life-vault\n  - askesis-mcp',
    );
    expect(claude?.content).toContain('  - decide-rank');
    expect(claude?.content).toContain('  - mcp__askesis-mcp__rank_decisions');
    for (const tool of TOOL_PROFILES.planning) {
      expect(agy?.content).toContain(`  - ${tool}`);
      expect(claude?.content).toContain(`  - mcp__life-vault__${tool}`);
    }
    expect(claude?.content).not.toContain('mcp__life-vault__create_concept');
    expect(agy?.content).not.toContain('  - create_concept');
    expect(agy?.content).not.toContain('  - write_file');
    expect(agy?.content).not.toContain('  - edit_file');
    expect(claude?.content).not.toContain('  - Write');
    expect(claude?.content).not.toContain('  - Edit');
    for (const forbidden of [
      'capture',
      'file_note',
      'create_workstream',
      'harvest_workstream',
      'archive_project',
    ]) {
      expect(claude?.content).not.toContain(`mcp__life-vault__${forbidden}`);
      expect(agy?.content).not.toContain(`  - ${forbidden}`);
    }

    const organizing = loadAgentDefinitions(REPO_ROOT).find(
      (d) => d.name === 'organize-projects',
    );
    expect(organizing).toBeDefined();
    if (!organizing) return;
    const orgFiles = expectedHarnessFiles(organizing);
    const orgAgy = orgFiles.find(
      (f) => f.relativePath === '.agents/agents/organize-projects.md',
    );
    const orgClaude = orgFiles.find(
      (f) => f.relativePath === '.claude/agents/organize-projects.md',
    );
    for (const tool of TOOL_PROFILES.organizing) {
      expect(orgAgy?.content).toContain(`  - ${tool}`);
      expect(orgClaude?.content).toContain(`  - mcp__life-vault__${tool}`);
    }
    expect(orgClaude?.content).not.toContain('mcp__life-vault__plan_period');
    expect(orgAgy?.content).not.toContain('  - plan_period');

    const source = loadAgentDefinitions(REPO_ROOT).find(
      (d) => d.name === 'source',
    );
    expect(source).toBeDefined();
    if (!source) return;
    const srcFiles = expectedHarnessFiles(source);
    const srcAgy = srcFiles.find(
      (f) => f.relativePath === '.agents/agents/source.md',
    );
    const srcClaude = srcFiles.find(
      (f) => f.relativePath === '.claude/agents/source.md',
    );
    for (const tool of TOOL_PROFILES.source) {
      expect(srcAgy?.content).toContain(`  - ${tool}`);
      expect(srcClaude?.content).toContain(`  - mcp__life-vault__${tool}`);
    }
    for (const forbidden of [
      'plan_period',
      'tier2_payload',
      'archive_project',
    ]) {
      expect(srcClaude?.content).not.toContain(`mcp__life-vault__${forbidden}`);
      expect(srcAgy?.content).not.toContain(`  - ${forbidden}`);
    }

    const domainChecks: ReadonlyArray<{
      name: 'progress' | 'learn' | 'exam' | 'teach';
      forbidden: readonly string[];
    }> = [
      {
        name: 'progress',
        forbidden: [
          'record_session',
          'save_guideline',
          'tier2_payload',
          'plan_period',
        ],
      },
      {
        name: 'learn',
        forbidden: [
          'tier2_payload',
          'save_guideline',
          'rebuild_climb',
          'plan_period',
        ],
      },
      {
        name: 'exam',
        forbidden: [
          'save_guideline',
          'rebuild_climb',
          'plan_period',
          'archive_project',
        ],
      },
      {
        name: 'teach',
        forbidden: [
          'tier2_payload',
          'due_for_review',
          'rebuild_climb',
          'plan_period',
        ],
      },
    ];

    for (const check of domainChecks) {
      const def = loadAgentDefinitions(REPO_ROOT).find(
        (d) => d.name === check.name,
      );
      expect(def).toBeDefined();
      if (!def) continue;
      const domFiles = expectedHarnessFiles(def);
      const domAgy = domFiles.find(
        (f) => f.relativePath === `.agents/agents/${check.name}.md`,
      );
      const domClaude = domFiles.find(
        (f) => f.relativePath === `.claude/agents/${check.name}.md`,
      );
      for (const tool of TOOL_PROFILES[check.name]) {
        expect(domAgy?.content).toContain(`  - ${tool}`);
        expect(domClaude?.content).toContain(`  - mcp__life-vault__${tool}`);
      }
      for (const forbidden of check.forbidden) {
        expect(domClaude?.content).not.toContain(
          `mcp__life-vault__${forbidden}`,
        );
        expect(domAgy?.content).not.toContain(`  - ${forbidden}`);
      }
    }

    const writing = loadAgentDefinitions(REPO_ROOT).find(
      (d) => d.name === 'writing',
    );
    expect(writing).toBeDefined();
    if (!writing) return;
    const writeFiles = expectedHarnessFiles(writing);
    const writeAgy = writeFiles.find(
      (f) => f.relativePath === '.agents/agents/writing.md',
    );
    const writeClaude = writeFiles.find(
      (f) => f.relativePath === '.claude/agents/writing.md',
    );
    expect(writeAgy?.content).toContain('  - read_file');
    expect(writeAgy?.content).toContain('  - write_file');
    expect(writeAgy?.content).toContain('  - edit_file');
    expect(writeClaude?.content).toContain('  - Read');
    expect(writeClaude?.content).toContain('  - Write');
    expect(writeClaude?.content).toContain('  - Edit');
    for (const tool of TOOL_PROFILES.writing) {
      expect(writeAgy?.content).toContain(`  - ${tool}`);
      expect(writeClaude?.content).toContain(`  - mcp__life-vault__${tool}`);
    }
    for (const forbidden of [
      'plan_period',
      'tier2_payload',
      'record_session',
      'archive_project',
      'create_concept',
    ]) {
      expect(writeClaude?.content).not.toContain(
        `mcp__life-vault__${forbidden}`,
      );
      expect(writeAgy?.content).not.toContain(`  - ${forbidden}`);
    }

    const learning = loadAgentDefinitions(REPO_ROOT).find(
      (d) => d.name === 'learning',
    );
    expect(learning).toBeDefined();
    if (!learning) return;
    const learnFiles = expectedHarnessFiles(learning);
    const learnAgy = learnFiles.find(
      (f) => f.relativePath === '.agents/agents/learning.md',
    );
    const learnClaude = learnFiles.find(
      (f) => f.relativePath === '.claude/agents/learning.md',
    );
    expect(learnAgy?.content).toContain('  - search_web');
    expect(learnAgy?.content).toContain('  - rank_decisions');
    expect(learnClaude?.content).toContain('  - WebSearch');
    expect(learnClaude?.content).toContain('  - WebFetch');
    expect(learnClaude?.content).toContain(
      '  - mcp__askesis-mcp__rank_decisions',
    );
    for (const tool of TOOL_PROFILES.learning) {
      expect(learnAgy?.content).toContain(`  - ${tool}`);
      expect(learnClaude?.content).toContain(`  - mcp__life-vault__${tool}`);
    }
    for (const forbidden of [
      'tier2_payload',
      'record_session',
      'archive_project',
    ]) {
      expect(learnClaude?.content).not.toContain(
        `mcp__life-vault__${forbidden}`,
      );
      expect(learnAgy?.content).not.toContain(`  - ${forbidden}`);
    }

    const reading = loadAgentDefinitions(REPO_ROOT).find(
      (d) => d.name === 'reading',
    );
    expect(reading).toBeDefined();
    if (!reading) return;
    const readFiles = expectedHarnessFiles(reading);
    const readAgy = readFiles.find(
      (f) => f.relativePath === '.agents/agents/reading.md',
    );
    const readClaude = readFiles.find(
      (f) => f.relativePath === '.claude/agents/reading.md',
    );
    expect(readAgy?.content).toContain('  - search_web');
    expect(readAgy?.content).toContain('  - rank_decisions');
    expect(readClaude?.content).toContain('  - WebSearch');
    expect(readClaude?.content).toContain('  - WebFetch');
    expect(readClaude?.content).toContain(
      '  - mcp__askesis-mcp__rank_decisions',
    );
    expect(readClaude?.content).toContain('  - chrome-devtools-mcp');
    expect(readClaude?.content).toContain(
      '  - mcp__chrome-devtools-mcp__take_snapshot',
    );
    for (const tool of TOOL_PROFILES['reading-area']) {
      expect(readAgy?.content).toContain(`  - ${tool}`);
      expect(readClaude?.content).toContain(`  - mcp__life-vault__${tool}`);
    }
    for (const forbidden of [
      'convert_raw',
      'create_concept',
      'record_session',
      'tier2_payload',
      'archive_project',
    ]) {
      expect(readClaude?.content).not.toContain(
        `mcp__life-vault__${forbidden}`,
      );
      expect(readAgy?.content).not.toContain(`  - ${forbidden}`);
    }
  });

  it('scopes the planning agent description to vault planning and excludes coding', () => {
    const planning = loadAgentDefinitions(REPO_ROOT).find(
      (d) => d.name === 'planning',
    );
    expect(planning?.description.toLowerCase()).toContain('vault');
    expect(planning?.description.toLowerCase()).toContain('do not use');
  });

  it('verifies every skill assigned to an agent only names tools in that agent profile', () => {
    const known = allVaultTools();
    for (const def of loadAgentDefinitions(REPO_ROOT)) {
      expect(findSkillToolViolations(REPO_ROOT, def, known)).toEqual([]);
    }
  });

  it('fails the skill-tool check and names skill and tool when a skill references an out-of-profile tool', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'vault-agents-skill-check-'));
    try {
      const skillDir = join(scratch, 'skills/fake-plan');
      mkdirSync(skillDir, { recursive: true });
      writeFileSync(
        join(skillDir, 'SKILL.md'),
        'Call `planning_overview` and `create_concept` here.\n',
      );
      const violations = findSkillToolViolations(
        scratch,
        {
          kind: 'product',
          name: 'planning',
          description: 'Plan vault.',
          mcpServer: 'life-vault',
          profile: 'planning',
          skills: ['fake-plan'],
          instructions: ['Plan only.'],
        },
        allVaultTools(),
      );
      expect(violations).toEqual(['planning / fake-plan: create_concept']);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });

  it('generates contributor agents without life-vault access and with scoped tools', () => {
    const defs = loadAgentDefinitions(REPO_ROOT);
    const contributors = defs.filter((d) => d.kind === 'contributor');
    expect(contributors.map((d) => d.name)).toEqual([
      'builder',
      'planner',
      'product-designer',
      'reviewer',
    ]);

    for (const def of contributors) {
      for (const file of expectedHarnessFiles(def)) {
        expect(file.content).not.toContain('mcp__life-vault__');
        expect(file.content).not.toContain('  - life-vault');
        expect(findPersonalPathLeaks(file.content)).toEqual([]);
      }
    }

    const reviewer = contributors.find((d) => d.name === 'reviewer');
    expect(reviewer).toBeDefined();
    if (reviewer) {
      const files = expectedHarnessFiles(reviewer);
      const agy = files.find(
        (f) => f.relativePath === '.agents/agents/reviewer.md',
      );
      const claude = files.find(
        (f) => f.relativePath === '.claude/agents/reviewer.md',
      );
      expect(agy?.content).toContain('  - read_file');
      expect(agy?.content).toContain('  - run_command');
      expect(agy?.content).not.toContain('  - write_file');
      expect(agy?.content).not.toContain('  - edit_file');
      expect(claude?.content).toContain('  - Read');
      expect(claude?.content).toContain('  - Bash');
      expect(claude?.content).not.toContain('  - Write');
      expect(claude?.content).not.toContain('  - Edit');
    }

    const designer = contributors.find((d) => d.name === 'product-designer');
    expect(designer).toBeDefined();
    if (designer) {
      const files = expectedHarnessFiles(designer);
      const agy = files.find(
        (f) => f.relativePath === '.agents/agents/product-designer.md',
      );
      const claude = files.find(
        (f) => f.relativePath === '.claude/agents/product-designer.md',
      );
      expect(agy?.content).toContain('  - ui-design-research');
      expect(agy?.content).toContain('  - ui-audit');
      expect(agy?.content).toContain('  - read_file');
      expect(agy?.content).toContain('  - search_web');
      expect(agy?.content).not.toContain('  - call_mcp_tool');
      expect(claude?.content).toContain('  - chrome-devtools-mcp');
      expect(claude?.content).toContain(
        '  - mcp__chrome-devtools-mcp__take_screenshot',
      );
      expect(claude?.content).toContain('  - Bash');
    }
  });

  it('rejects invalid contributor agent definitions and life-vault bindings', () => {
    const base = {
      kind: 'contributor',
      name: 'custom-contrib',
      description: 'Contributor agent.',
      workspaceTools: ['read'],
      skills: ['frame'],
      instructions: ['Work on repo only.'],
    };

    expect(() =>
      parseAgentDefinition({ ...base, profile: 'planning' }),
    ).toThrow(/must not declare "mcpServer" or "profile"/);

    expect(() =>
      parseAgentDefinition({
        ...base,
        extraMcpServers: [{ name: 'life-vault', tools: ['read_note'] }],
      }),
    ).toThrow(/must not bind the "life-vault" MCP server/);

    expect(() =>
      parseAgentDefinition({ ...base, workspaceTools: ['invalid-tool'] }),
    ).toThrow(/unknown workspace tool "invalid-tool"/);

    expect(() =>
      parseAgentDefinition({
        kind: 'product',
        name: 'bad-web',
        description: 'Bad webAccess',
        mcpServer: 'life-vault',
        profile: 'learning',
        webAccess: 'yes',
        skills: ['learning-profile'],
        instructions: ['Only learning.'],
      }),
    ).toThrow(/field "webAccess" must be a boolean/);
  });
});
