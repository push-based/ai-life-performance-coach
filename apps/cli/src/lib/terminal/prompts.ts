import { formatNumbered } from './format.js';
import type { Terminal } from './io.js';

export class UsageError extends Error {
  override readonly name = 'UsageError';
}

export async function confirm(
  term: Terminal,
  question: string,
  defaultYes = false,
): Promise<boolean> {
  const hint = defaultYes ? '[Y/n]' : '[y/N]';
  const raw = await term.ask(`${question} ${hint} `);
  if (raw === null) return false;
  const answer = raw.trim().toLowerCase();
  if (!answer) return defaultYes;
  return answer === 'y' || answer === 'yes';
}

export type AnswerInput =
  { kind: 'answer'; text: string } | { kind: 'skip' } | { kind: 'quit' };

export async function readAnswer(term: Terminal): Promise<AnswerInput> {
  const lines: string[] = [];
  for (;;) {
    const line = await term.ask(lines.length ? '... ' : 'you> ');
    if (line === null)
      return lines.length
        ? { kind: 'answer', text: lines.join('\n') }
        : { kind: 'quit' };
    const trimmed = line.trim();
    if (!lines.length && trimmed === '/skip') return { kind: 'skip' };
    if (!lines.length && trimmed === '/quit') return { kind: 'quit' };
    if (!trimmed) {
      if (lines.length) return { kind: 'answer', text: lines.join('\n') };
      continue;
    }
    lines.push(line);
  }
}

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
