import { posix } from '@ai-coach/util-path';
import {
  classify,
  yamlString,
  type SessionRecord,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';
import { safeName } from '../filing/index.js';
import { GUIDELINE_TYPE } from '../climb/index.js';
import { emptyClimbPlan, put, type ClimbWritePlan } from './shared.js';

export interface GuidelineInput {
  session_id: string;
  note?: string;
  title: string;
  folder: string;
}

export interface GuidelinePlan extends ClimbWritePlan {
  path: string | null;
}

export function saveGuideline(
  tree: VaultTree,
  notes: VaultNote[],
  sessions: SessionRecord[],
  input: GuidelineInput,
): GuidelinePlan {
  const plan: GuidelinePlan = { ...emptyClimbPlan(), path: null };
  const session = sessions.find((s) => s.session_id === input.session_id);
  if (!session) {
    plan.errors.push(`no session ${input.session_id}`);
    return plan;
  }
  if (session.kind !== 'teach') {
    plan.errors.push(
      `${input.session_id} is a ${session.kind} session; a guideline is saved from a Teach session`,
    );
    return plan;
  }
  const items = input.note
    ? session.items.filter((i) => i.note_path === input.note)
    : session.items;
  if (items.length !== 1) {
    plan.errors.push(
      input.note
        ? `${input.session_id} does not cover ${input.note}`
        : `${input.session_id} covers ${items.length} notes; name the one to save`,
    );
    return plan;
  }
  const item = items[0];
  if (item.verdict !== 'pass') {
    plan.errors.push('only a passed Teach session is saved as a guideline');
    return plan;
  }
  const folder = posix.normalize(
    String(input.folder ?? '').replace(/\/+$/, ''),
  );
  const at = classify(`${folder}/x.md`);
  if (
    folder.startsWith('..') ||
    (at.bucket !== 'projects' && at.bucket !== 'resources') ||
    at.raw
  ) {
    plan.errors.push(
      `${folder} is not a folder under 1.Projects or 3.Resources outside 0.Raw`,
    );
    return plan;
  }
  const name = safeName(input.title ?? '');
  if (!name) {
    plan.errors.push(
      'title must contain a character other than those Obsidian forbids in a file name',
    );
    return plan;
  }
  const path = posix.join(folder, `${name}.md`);
  plan.path = path;
  if (tree.exists(path)) {
    plan.errors.push(`${path} already exists`);
    return plan;
  }
  const lesson = (item.teach?.turns ?? [])
    .filter((t) => t.role === 'learner')
    .map((t) => t.text.trim())
    .filter(Boolean);
  const content = [
    '---',
    `type: ${yamlString(GUIDELINE_TYPE)}`,
    `concept: ${yamlString(item.note_path)}`,
    `from_session: ${yamlString(session.session_id)}`,
    '---',
    '',
    `# ${input.title.trim()}`,
    '',
    ...lesson.flatMap((t) => [t, '']),
  ].join('\n');
  put(tree, plan, path, content, true);
  return plan;
}
