import type { ConvertSourceResult, RawSource } from '@ai-coach/application';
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
): Promise<void> {
  if (args.length > 1) {
    throw new UsageError(
      'coach source ingest [file]: pass one vault-relative path or book name (quote spaces)',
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
        `${target.path} is already converted (${target.note}). Open it in Obsidian or run coach vault view to read and distil.`,
      ),
    );
    return;
  }

  const preview = await ingesting.preview({ path: target.path });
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

  const done = await ingesting.execute({ path: target.path });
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
      'Next: read, bold, highlight, and summarize chapters in Obsidian or coach vault view, then run coach source synthesize.',
    ),
  );
}
