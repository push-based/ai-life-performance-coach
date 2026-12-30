import type { Coach } from '../../composition.js';
import { UsageError } from '../../terminal/index.js';
import { previewThenApply } from './filing.js';
import { paint, type Terminal } from '../../terminal/index.js';

export async function capture(
  coach: Coach,
  term: Terminal,
  args: string[],
): Promise<void> {
  const title = args.join(' ').trim();
  if (!title) throw new UsageError('Usage: askesis capture <title>');
  term.print(paint('dim', 'Write the note; a line with a single "." ends it.'));
  const lines: string[] = [];
  for (;;) {
    const line = await term.ask('');
    if (line === null || line.trim() === '.') break;
    lines.push(line);
  }
  await previewThenApply(coach, term, `Capture "${title}" into 0.Inbox`, {
    kind: 'capture',
    title,
    body: `${lines.join('\n')}\n`,
  });
}
