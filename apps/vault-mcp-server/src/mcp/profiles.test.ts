import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Vault } from '@askesis/vault-application';
import { profileFlag } from '../cli/serve.js';
import { composeVault } from '../compose.js';
import { resolveSkillFolder } from './agents.js';
import {
  TOOL_PROFILE_NAMES,
  TOOL_PROFILES,
  type ToolProfile,
} from './profiles.js';
import { createVaultTools } from './registry.js';
import { createVaultServer, serverInstructions } from './server.js';

const REPO_ROOT = join(import.meta.dirname, '../../../..');
const PLANNING_SKILLS = [
  'vault-planning',
  'plan-day',
  'plan-week',
  'plan-month',
  'plan-quarter',
  'plan-year',
  'add-task',
  'set-goal',
  'review-period',
];
const ORGANIZING_SKILLS = ['organize-projects'];
const SOURCE_SKILLS = ['ingest', 'synthesize', 'group', 'process-notes'];
const PROGRESS_SKILLS = ['progress'];
const LEARN_SKILLS = ['generate', 'elaborate', 'study'];
const LEARNING_SKILLS = [
  'learning-profile',
  'research-courses',
  'ingest-course',
  'schedule-course',
  'course-to-expression',
];
const EXAM_SKILLS = ['spar'];
const TEACH_SKILLS = ['teach'];
const WRITING_SKILLS = [
  'writing-persona',
  'write-blog-post',
  'write-presentation',
];
const READING_AREA_SKILLS = [
  'reading-profile',
  'manage-reading',
  'discover-reading',
  'reading-to-distill',
  'schedule-reading',
  'import-reading',
];

let dir: string;
let vault: Vault;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'vault-profiles-'));
  vault = composeVault(dir);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const allTools = () => createVaultTools(vault).map((t) => t.name);

async function listedTools(profile?: ToolProfile) {
  const server = createVaultServer({
    vault,
    pkg: { name: 'ai-coach', version: '0.0.0' },
    profile,
  });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: 'profiles-test', version: '0.0.0' });
  await client.connect(clientSide);
  try {
    const { tools } = await client.listTools();
    return {
      tools: tools.map((t) => t.name).sort(),
      instructions: client.getInstructions() ?? '',
    };
  } finally {
    await client.close();
  }
}

function skillText(skill: string): string {
  const folder = resolveSkillFolder(REPO_ROOT, skill);
  if (!folder) throw new Error(`skill folder missing: ${skill}`);
  return readdirSync(folder)
    .filter((f) => f.endsWith('.md'))
    .map((f) => readFileSync(join(folder, f), 'utf8'))
    .join('\n');
}

describe('tool profiles', () => {
  it('name only tools the server has', () => {
    const known = new Set(allTools());
    for (const name of TOOL_PROFILE_NAMES)
      for (const tool of TOOL_PROFILES[name]) expect(known).toContain(tool);
  });

  it('expose all tools when the server starts without a profile', async () => {
    const { tools } = await listedTools();
    expect(tools).toEqual(allTools().sort());
    expect(tools).toHaveLength(59);
  });

  it('expose exactly the profile tools when one is given', async () => {
    for (const name of TOOL_PROFILE_NAMES) {
      const { tools } = await listedTools(name);
      expect(tools).toEqual([...TOOL_PROFILES[name]].sort());
    }
  });

  it('describe only the tools a profile exposes', async () => {
    const { instructions } = await listedTools('planning');
    expect(instructions).toContain("'planning_overview'");
    expect(instructions).toContain('Note bodies are the user');
    expect(instructions).not.toContain('create_concept');
    expect(instructions).not.toContain('tier2_payload');
    expect(serverInstructions('planning').length).toBeLessThan(
      serverInstructions().length,
    );
  });

  it('give the planning profile every tool the planning skills name and no organizing/filing tools', () => {
    const tools = allTools();
    const missing: string[] = [];
    for (const skill of PLANNING_SKILLS) {
      const text = skillText(skill);
      for (const tool of tools)
        if (
          text.includes(`\`${tool}\``) &&
          !(TOOL_PROFILES.planning as readonly string[]).includes(tool)
        )
          missing.push(`${skill}: ${tool}`);
    }
    expect(missing).toEqual([]);
    for (const forbidden of [
      'capture',
      'file_note',
      'create_workstream',
      'harvest_workstream',
      'archive_project',
    ]) {
      expect(TOOL_PROFILES.planning).not.toContain(forbidden);
    }
  });

  it('give the organizing profile every tool the organize-projects skill names', () => {
    const tools = allTools();
    const missing: string[] = [];
    for (const skill of ORGANIZING_SKILLS) {
      const text = skillText(skill);
      for (const tool of tools)
        if (
          text.includes(`\`${tool}\``) &&
          !(TOOL_PROFILES.organizing as readonly string[]).includes(tool)
        )
          missing.push(`${skill}: ${tool}`);
    }
    expect(missing).toEqual([]);
  });

  it('give the source profile every tool the source skills name and no planning/climb tools', () => {
    const tools = allTools();
    const missing: string[] = [];
    for (const skill of SOURCE_SKILLS) {
      const text = skillText(skill);
      for (const tool of tools)
        if (
          text.includes(`\`${tool}\``) &&
          !(TOOL_PROFILES.source as readonly string[]).includes(tool)
        )
          missing.push(`${skill}: ${tool}`);
    }
    expect(missing).toEqual([]);
    for (const forbidden of [
      'planning_overview',
      'plan_period',
      'tier2_payload',
      'record_session',
      'archive_project',
    ]) {
      expect(TOOL_PROFILES.source).not.toContain(forbidden);
    }
  });

  it('give each climb domain profile every tool its skills name and enforce profile boundaries', () => {
    const tools = allTools();
    const cases: ReadonlyArray<{
      profile: 'progress' | 'learn' | 'exam' | 'teach';
      skills: readonly string[];
      forbidden: readonly string[];
    }> = [
      {
        profile: 'progress',
        skills: PROGRESS_SKILLS,
        forbidden: [
          'record_session',
          'save_guideline',
          'tier2_payload',
          'plan_period',
        ],
      },
      {
        profile: 'learn',
        skills: LEARN_SKILLS,
        forbidden: [
          'tier2_payload',
          'save_guideline',
          'rebuild_climb',
          'plan_period',
        ],
      },
      {
        profile: 'exam',
        skills: EXAM_SKILLS,
        forbidden: [
          'save_guideline',
          'rebuild_climb',
          'plan_period',
          'archive_project',
        ],
      },
      {
        profile: 'teach',
        skills: TEACH_SKILLS,
        forbidden: [
          'tier2_payload',
          'due_for_review',
          'rebuild_climb',
          'plan_period',
        ],
      },
    ];

    for (const c of cases) {
      const missing: string[] = [];
      for (const skill of c.skills) {
        const text = skillText(skill);
        for (const tool of tools)
          if (
            text.includes(`\`${tool}\``) &&
            !(TOOL_PROFILES[c.profile] as readonly string[]).includes(tool)
          )
            missing.push(`${c.profile}/${skill}: ${tool}`);
      }
      expect(missing).toEqual([]);
      for (const forbidden of c.forbidden) {
        expect(TOOL_PROFILES[c.profile]).not.toContain(forbidden);
      }
    }
  });

  it('give the writing profile every tool the writing skills name and enforce profile boundaries', () => {
    const tools = allTools();
    const missing: string[] = [];
    for (const skill of WRITING_SKILLS) {
      const text = skillText(skill);
      for (const tool of tools)
        if (
          text.includes(`\`${tool}\``) &&
          !(TOOL_PROFILES.writing as readonly string[]).includes(tool)
        )
          missing.push(`${skill}: ${tool}`);
    }
    expect(missing).toEqual([]);
    for (const forbidden of [
      'plan_period',
      'tier2_payload',
      'record_session',
      'archive_project',
      'create_concept',
    ]) {
      expect(TOOL_PROFILES.writing).not.toContain(forbidden);
    }
  });

  it('give the learning profile every tool the learning skills name and enforce profile boundaries', () => {
    const tools = allTools();
    const missing: string[] = [];
    for (const skill of LEARNING_SKILLS) {
      const text = skillText(skill);
      for (const tool of tools)
        if (
          text.includes(`\`${tool}\``) &&
          !(TOOL_PROFILES.learning as readonly string[]).includes(tool)
        )
          missing.push(`${skill}: ${tool}`);
    }
    expect(missing).toEqual([]);
    for (const forbidden of [
      'tier2_payload',
      'record_session',
      'archive_project',
      'init_vault',
    ]) {
      expect(TOOL_PROFILES.learning).not.toContain(forbidden);
    }
  });

  it('give the reading-area profile every tool the reading skills name and enforce profile boundaries', () => {
    const tools = allTools();
    const missing: string[] = [];
    for (const skill of READING_AREA_SKILLS) {
      const text = skillText(skill);
      for (const tool of tools)
        if (
          text.includes(`\`${tool}\``) &&
          !(TOOL_PROFILES['reading-area'] as readonly string[]).includes(tool)
        )
          missing.push(`${skill}: ${tool}`);
    }
    expect(missing).toEqual([]);
    for (const forbidden of [
      'convert_raw',
      'create_concept',
      'record_session',
      'tier2_payload',
      'archive_project',
    ]) {
      expect(TOOL_PROFILES['reading-area']).not.toContain(forbidden);
    }
  });

  it('let all domain skills name tools only by their bare names', () => {
    const prefixed = [
      ...PLANNING_SKILLS,
      ...ORGANIZING_SKILLS,
      ...SOURCE_SKILLS,
      ...PROGRESS_SKILLS,
      ...LEARN_SKILLS,
      ...LEARNING_SKILLS,
      ...READING_AREA_SKILLS,
      ...EXAM_SKILLS,
      ...TEACH_SKILLS,
      ...WRITING_SKILLS,
    ].filter((skill) => /mcp__|allowed-tools/.test(skillText(skill)));
    expect(prefixed).toEqual([]);
  });
});

describe('profileFlag', () => {
  it('reads the profile in both spellings', () => {
    expect(profileFlag(['--profile', 'planning'])).toEqual({
      profile: 'planning',
    });
    expect(profileFlag(['--profile=reading'])).toEqual({ profile: 'reading' });
    expect(profileFlag(['--vault', '/v'])).toEqual({});
  });

  it('rejects an unknown or missing profile', () => {
    expect(profileFlag(['--profile', 'coding']).error).toContain(
      'unknown tool profile "coding"',
    );
    expect(profileFlag(['--profile']).error).toContain(
      'use planning, organizing, filing, source, progress, learn, learning, exam, teach, writing, reading-area, reading',
    );
  });
});
