import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SkillStore, SkillSummary } from '@ai-coach/application';

interface LoadedSkill {
  summary: SkillSummary;
  folder: string;
  fileSet: Set<string>;
}

function resolveSkillFolder(
  repoRoot: string,
  skill: string,
): string | undefined {
  const skillsRoot = join(repoRoot, 'skills');
  if (!existsSync(skillsRoot)) return undefined;
  const direct = join(skillsRoot, skill);
  if (existsSync(join(direct, 'SKILL.md'))) return direct;
  for (const entry of readdirSync(skillsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const nested = join(skillsRoot, entry.name, skill);
    if (existsSync(join(nested, 'SKILL.md'))) return nested;
  }
  return undefined;
}

function extractDescription(markdown: string): string {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  if (!frontmatter) return '';
  const match = /^description:\s*(.+)$/m.exec(frontmatter[1]);
  if (!match) return '';
  return match[1].trim().replace(/^["']|["']$/g, '');
}

export function loadPlanningSkills(
  repoRoot: string,
  skillNames: readonly string[],
): SkillStore {
  const loaded = new Map<string, LoadedSkill>();
  for (const name of skillNames) {
    const folder = resolveSkillFolder(repoRoot, name);
    if (!folder) continue;
    const files = readdirSync(folder)
      .filter((entry) => entry.endsWith('.md'))
      .sort();
    if (!files.includes('SKILL.md')) continue;
    const skillText = readFileSync(join(folder, 'SKILL.md'), 'utf8');
    loaded.set(name, {
      summary: {
        name,
        description: extractDescription(skillText),
        files,
      },
      folder,
      fileSet: new Set(files),
    });
  }

  const summaries = [...loaded.values()].map((entry) => entry.summary);

  return {
    list(): readonly SkillSummary[] {
      return summaries;
    },
    read(skill: string, file = 'SKILL.md'): string | null {
      const entry = loaded.get(skill);
      if (!entry) return null;
      const target = file.trim() || 'SKILL.md';
      if (!entry.fileSet.has(target)) return null;
      return readFileSync(join(entry.folder, target), 'utf8');
    },
  };
}
