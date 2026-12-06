import { candidatesFromLabels } from '@ai-coach/domain';
import type { CommandOptions } from '../../cli.js';
import type { Coach } from '../../composition.js';
import { paint, UsageError, type Terminal } from '../../terminal/index.js';

export async function rank(
  coach: Coach,
  term: Terminal,
  args: string[],
  options: CommandOptions,
): Promise<void> {
  if (args.length < 2) {
    throw new UsageError(
      'Provide at least two candidates to rank, e.g. coach decide rank "Option A" "Option B" --criteria "Highest impact this week"',
    );
  }

  const result = await coach.deciding().rank({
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
    term.print(`     ${item.rationale}`);
  }
}
