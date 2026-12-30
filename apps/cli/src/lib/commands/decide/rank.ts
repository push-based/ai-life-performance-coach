import { candidatesFromLabels, defaultDecisionTitle } from '@askesis/domain';
import type { CommandOptions } from '../../cli.js';
import type { Coach } from '../../composition.js';
import {
  confirm,
  paint,
  UsageError,
  type Terminal,
} from '../../terminal/index.js';

export async function rank(
  coach: Coach,
  term: Terminal,
  args: string[],
  options: CommandOptions,
): Promise<void> {
  if (args.length < 2) {
    throw new UsageError(
      'Provide at least two candidates to rank, e.g. askesis decide rank "Option A" "Option B" --criteria "Highest impact this week"',
    );
  }

  const deciding = coach.deciding();
  const result = await deciding.rank({
    candidates: candidatesFromLabels(args),
    criteria: options.criteria,
    includeVaultContext: options.includeVaultContext,
  });

  if (options.json) {
    term.print(JSON.stringify(result, null, 2));
    return;
  }

  const contextLabel = result.usedVaultContext
    ? 'with vault context'
    : 'without vault context';
  term.print(
    paint(
      'bold',
      `Decision ranking (${result.provider}/${result.model}, ${result.locality}, ${contextLabel})`,
    ),
  );
  if (result.criteria) {
    term.print(paint('dim', `Criteria: ${result.criteria}`));
  }
  term.print();

  for (const item of result.ranked) {
    const score = item.score.toFixed(2);
    term.print(
      `  ${paint('cyan', `${item.rank}.`)} ${paint('bold', item.label)} ${paint('dim', `[${score}]`)}`,
    );
    if (item.rationale) {
      term.print(`     ${item.rationale}`);
    }
  }

  term.print();
  if (!(await confirm(term, 'Save this decision to the vault?'))) {
    return;
  }

  const suggestedTitle = defaultDecisionTitle(
    result.criteria,
    coach.clock?.today() ?? 'today',
  );
  const titleAnswer = await term.ask(`Title [${suggestedTitle}]: `);
  if (titleAnswer === null) {
    term.print('Nothing was saved.');
    return;
  }
  const title = titleAnswer.trim() || suggestedTitle;

  const folderAnswer = await term.ask(
    'Folder (e.g. 1.Projects/MyProject, 2.Areas/Work) [0.Inbox]: ',
  );
  if (folderAnswer === null) {
    term.print('Nothing was saved.');
    return;
  }
  const folder = folderAnswer.trim() || undefined;

  const preview = await deciding.save(
    { title, folder, ranking: result },
    false,
  );
  term.print();
  term.print(paint('bold', `Preview: ${preview.path ?? preview.folder}`));
  for (const warning of preview.plan.warnings) {
    term.print(paint('yellow', `  ! ${warning}`));
  }
  for (const collision of preview.plan.collisions) {
    term.print(paint('red', `  collision: ${collision}`));
  }
  if (preview.plan.collisions.length > 0) {
    term.print(
      paint('red', 'A note already exists at that path; nothing was saved.'),
    );
    return;
  }

  term.print(paint('dim', '---'));
  term.print(preview.markdown.trimEnd());
  term.print(paint('dim', '---'));

  if (!(await confirm(term, 'Write this decision note?'))) {
    term.print('Nothing was saved.');
    return;
  }

  const saved = await deciding.save({ title, folder, ranking: result }, true);
  term.print(
    saved.plan.executed
      ? paint('green', `Saved ${saved.path ?? preview.path}.`)
      : paint('red', 'Nothing was saved.'),
  );
}
