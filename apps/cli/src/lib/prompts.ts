import type { FilingRequest } from '@ai-coach/application';
import type { Coach } from './composition.js';
import { UsageError } from './errors.js';
import { formatNumbered, showFilingPlan } from './format.js';
import { confirm, paint, type Terminal } from './terminal.js';

export function parseIndices(raw: string, count: number): number[] {
  const picks = raw.trim()
    ? raw
        .trim()
        .split(/[\s,]+/)
        .map(Number)
    : Array.from({ length: count }, (_, i) => i + 1);
  const bad = picks.filter((n) => !Number.isInteger(n) || n < 1 || n > count);
  if (bad.length) throw new UsageError(`Not on the list: ${bad.join(', ')}`);
  return [...new Set(picks)];
}

export async function selectMany<T>(
  term: Terminal,
  items: readonly T[],
  options: {
    prompt: string;
    format: (item: T, index: number) => string | string[];
    allowNone?: boolean;
  },
): Promise<T[]> {
  items.forEach((item, i) => {
    const rendered = options.format(item, i);
    if (Array.isArray(rendered)) {
      const [first, ...rest] = rendered;
      if (first !== undefined) term.print(formatNumbered(i, first));
      for (const line of rest) term.print(line);
    } else {
      term.print(formatNumbered(i, rendered));
    }
  });
  const raw = await term.ask(options.prompt);
  if (raw === null) return [];
  if (options.allowNone && raw.trim().toLowerCase() === 'none') return [];
  return parseIndices(raw, items.length).map((n) => items[n - 1]!);
}

export async function selectOne<T>(
  term: Terminal,
  items: readonly T[],
  options: {
    prompt: string;
    format: (item: T, index: number) => string;
  },
): Promise<T | null> {
  items.forEach((item, i) =>
    term.print(formatNumbered(i, options.format(item, i))),
  );
  const raw = await term.ask(options.prompt);
  if (raw === null || !raw.trim()) return null;
  const n = Number(raw.trim());
  if (!Number.isInteger(n) || n < 1 || n > items.length)
    throw new UsageError(`Not on the list: ${raw}`);
  return items[n - 1]!;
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
