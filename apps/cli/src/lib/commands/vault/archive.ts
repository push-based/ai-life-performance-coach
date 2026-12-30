import type { KeepSuggestion } from '@askesis/application';
import type { Coach } from '../../composition.js';
import { UsageError } from '../../terminal/index.js';
import { selectMany } from '../../terminal/index.js';
import { previewThenApply } from './filing.js';
import { paint, type Terminal } from '../../terminal/index.js';

async function chooseKeepers(
  term: Terminal,
  suggestions: KeepSuggestion[],
): Promise<{ note: string; to: string }[]> {
  term.print(
    paint(
      'bold',
      'Notes worth keeping in Resources, where they stay sparrable:',
    ),
  );
  const picked = await selectMany(term, suggestions, {
    prompt:
      'Keep which? Numbers separated by spaces, Enter for all, "none" for none: ',
    allowNone: true,
    format: (s) => [
      `${s.path} → ${s.to}`,
      paint('dim', `     ${s.reasons.join('; ')}`),
    ],
  });
  return picked.map((s) => ({ note: s.path, to: s.to }));
}

export async function archive(
  coach: Coach,
  term: Terminal,
  args: string[],
): Promise<void> {
  const [project] = args;
  if (!project || args.length !== 1)
    throw new UsageError('Usage: askesis archive <project folder>');
  const suggestions =
    (await coach.filing.preview({ kind: 'archive', project })).suggestions ??
    [];
  const keep = suggestions.length ? await chooseKeepers(term, suggestions) : [];
  await previewThenApply(coach, term, `Archive project ${project}`, {
    kind: 'archive',
    project,
    keep,
  });
}
