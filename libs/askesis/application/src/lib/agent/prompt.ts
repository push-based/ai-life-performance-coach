import type { SkillSummary } from '../ports/agent.js';

export interface LocalAgentDefinition {
  name: string;
  description: string;
  profile: string;
  skills: readonly string[];
  instructions: readonly string[];
  mcpServer?: string;
}

export interface PreloadedSkill {
  name: string;
  content: string;
}

export interface LocalAgentPromptOptions {
  definition: LocalAgentDefinition;
  today: string;
  language?: string;
  skills?: readonly SkillSummary[];
  preloadedSkill?: PreloadedSkill;
}

function formatSkillCatalog(
  profile: string,
  skills: readonly SkillSummary[],
): string[] {
  if (skills.length === 0) return [];
  const lines = [
    '',
    `Available ${profile} skills (call \`read_skill\` with \`skill\` and optional \`file\` to load one):`,
  ];
  for (const skill of skills) {
    const extras = skill.files.filter((file) => file !== 'SKILL.md');
    const extraSuffix =
      extras.length > 0 ? ` (extra files: ${extras.join(', ')})` : '';
    lines.push(`- ${skill.name}: ${skill.description}${extraSuffix}`);
  }
  return lines;
}

export function buildLocalAgentSystemPrompt(
  options: LocalAgentPromptOptions,
): string {
  const { definition, today, language, skills, preloadedSkill } = options;
  const languageLine = language
    ? `Reply in ${language}, or match the user's language (English and Polish are both supported).`
    : "Reply in the user's language (English and Polish are both supported).";

  const sections: string[] = [
    ...definition.instructions,
    '',
    `Today is ${today}.`,
    languageLine,
    '',
    'Operational rules for this local session:',
    '- Use `read_skill` to load a declared skill (or companion files like `conventions.md`, `tools.md`, `rules.md`) whenever you need its detailed procedure.',
    '- Always inspect the vault with the available read tools before proposing edits.',
    '- When you want to change the vault, call the matching write tool directly with the proposed change. The CLI automatically previews it, asks the user for confirmation, and applies it with the preview versions only if the user says yes.',
    '- Never claim a change was saved unless the tool result explicitly reports `"executed": true`. If a write was declined or not called, state clearly that nothing was written.',
    '- Keep replies concise, concrete, and grounded in what the tools returned.',
    ...formatSkillCatalog(definition.profile, skills ?? []),
  ];

  if (preloadedSkill) {
    sections.push(
      '',
      `Core skill (${preloadedSkill.name}/SKILL.md):`,
      preloadedSkill.content.trim(),
    );
  }

  return sections.join('\n');
}
