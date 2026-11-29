import type { FilingPlan, FilingRequest } from '@ai-coach/application';
import type { Coach } from '../../composition.js';
import { confirm, paint, type Terminal } from '../../terminal/index.js';

export function showFilingPlan(term: Terminal, plan: FilingPlan): void {
  for (const a of plan.actions) {
    const line =
      a.op === 'rename' || a.op === 'move'
        ? `${a.op} ${a.from} → ${a.to}`
        : a.op === 'remove_empty'
          ? `remove empty ${a.from}`
          : `${a.op} ${a.to}`;
    term.print(`  ${line}`);
  }
  for (const w of plan.warnings) term.print(paint('yellow', `  ! ${w}`));
  for (const c of plan.collisions)
    term.print(paint('red', `  collision: ${c}`));
}

export async function previewThenApply(
  coach: Coach,
  term: Terminal,
  what: string,
  request: FilingRequest,
): Promise<void> {
  const plan = await coach.filing.preview(request);
  term.print(paint('bold', `${what}, preview:`));
  if (!plan.actions.length) {
    term.print('  nothing to do');
    return;
  }
  showFilingPlan(term, plan);
  if (plan.collisions.length) {
    term.print(
      paint('red', 'Resolve the collisions first; nothing was moved.'),
    );
    return;
  }
  if (!(await confirm(term, 'Apply?'))) {
    term.print('Nothing changed.');
    return;
  }
  const done = await coach.filing.apply(request);
  term.print(done.executed ? 'Done.' : paint('red', 'Not applied.'));
}
