import type {
  ConvertSourceInput,
  ConvertSourceResult,
  RawSource,
} from '@askesis/application';
import type { CommandOptions } from '../../cli.js';
import type { Coach } from '../../composition.js';
import {
  confirm,
  paint,
  selectOne,
  UsageError,
  type Terminal,
} from '../../terminal/index.js';

function printPreview(term: Terminal, plan: ConvertSourceResult): void {
  term.print();
  term.print(paint('bold', `── Ingest: ${plan.source}`));
  if (plan.move) {
    term.print(`  Move: ${plan.move.from} → ${plan.move.to}`);
  }
  if (plan.to) {
    term.print(`  Index: ${plan.to}`);
  }
  term.print(
    `  Chapters: ${plan.chapters.length} (${plan.pages} pages, ${plan.chars} chars)${plan.byPages ? ' [split by pages]' : ''}`,
  );
  for (const ch of plan.chapters) {
    term.print(
      `    - ${ch.title} ${paint('dim', `(pages ${ch.pages} → ${ch.path})`)}`,
    );
  }
  if (plan.assets.length) {
    term.print(`  Assets: ${plan.assets.length} extracted image(s)`);
  }
  if (plan.skipped.length) {
    term.print(
      paint(
        'dim',
        `  Skipped front/back matter: ${plan.skipped.map((s) => s.title).join(', ')}`,
      ),
    );
  }
}

async function pickRaw(
  coach: Coach,
  term: Terminal,
): Promise<RawSource | null> {
  const candidates = await coach.ingesting().candidates();
  if (!candidates.length) {
    term.print(
      'No unconverted PDF or EPUB files found under 3.Resources/0.Raw.',
    );
    return null;
  }
  return selectOne(term, candidates, {
    prompt: 'Which book to ingest? ',
    format: (item) =>
      `${item.path}${item.author ? paint('dim', ` (${item.author})`) : ''}`,
  });
}

export async function ingest(
  coach: Coach,
  term: Terminal,
  args: string[],
  options: CommandOptions = {},
): Promise<void> {
  if (args.length > 1) {
    throw new UsageError(
      'askesis source ingest [file] [--author <name>] [--title <title>] [--max-chars <n>]: pass one vault-relative path or book name (quote spaces)',
    );
  }
  const ingesting = coach.ingesting();
  const target = args[0]
    ? await ingesting.resolve(args[0])
    : await pickRaw(coach, term);
  if (!target) return;

  if (target.note) {
    term.print(
      paint(
        'yellow',
        `${target.path} is already converted (${target.note}). Open it in Obsidian or run askesis vault view to read and distil.`,
      ),
    );
    return;
  }

  let input: ConvertSourceInput = {
    path: target.path,
    ...(options.author ? { author: options.author } : {}),
    ...(options.title ? { title: options.title } : {}),
    ...(options.maxChars !== undefined ? { maxChars: options.maxChars } : {}),
  };

  let preview = await ingesting.preview(input);
  for (let attempt = 0; attempt < 2 && preview.errors.length; attempt++) {
    const needsAuthor =
      !input.author &&
      preview.errors.some((e) => /names no author in its metadata/i.test(e));
    const needsTitle =
      !input.title &&
      preview.errors.some((e) => /gives no usable title/i.test(e));
    if (!needsAuthor && !needsTitle) break;
    if (needsAuthor) {
      const answer = await term.ask('Author (missing from metadata): ');
      if (!answer?.trim()) {
        term.print('Nothing was written.');
        return;
      }
      input = { ...input, author: answer.trim() };
    }
    if (needsTitle) {
      const answer = await term.ask('Title (missing from metadata): ');
      if (!answer?.trim()) {
        term.print('Nothing was written.');
        return;
      }
      input = { ...input, title: answer.trim() };
    }
    preview = await ingesting.preview(input);
  }

  if (preview.errors.length) {
    for (const err of preview.errors) term.print(paint('red', err));
    return;
  }
  if (preview.collisions.length) {
    term.print(
      paint(
        'red',
        `Cannot convert — files already exist: ${preview.collisions.join(', ')}`,
      ),
    );
    return;
  }

  printPreview(term, preview);
  if (!(await confirm(term, 'Convert this book?', true))) {
    term.print('Nothing was written.');
    return;
  }

  const done = await ingesting.execute(input);
  if (!done.executed) {
    for (const err of done.errors) term.print(paint('red', err));
    term.print('Nothing was written.');
    return;
  }

  term.print(
    paint(
      'green',
      `Converted ${done.chapters.length} chapter(s) to ${done.to ?? target.path}.`,
    ),
  );
  term.print(
    paint(
      'dim',
      'Next: read, bold, highlight, and summarize chapters in Obsidian or askesis vault view, then run askesis source synthesize.',
    ),
  );
}
