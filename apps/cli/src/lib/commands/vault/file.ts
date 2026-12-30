import type { Coach } from '../../composition.js';
import { previewThenApply } from './filing.js';
import { paint, type Terminal } from '../../terminal/index.js';

export async function file(
  coach: Coach,
  term: Terminal,
  args: string[],
): Promise<void> {
  if (args.length !== 2) {
    const loose = await coach.review.unfiled();
    term.print(
      'Usage: askesis file <note path> <folder>, e.g. askesis file "0.Inbox/Idea.md" 3.Resources/TypeScript',
    );
    if (loose.length) {
      term.print(paint('bold', 'Waiting to be filed:'));
      for (const path of loose) term.print(`  ${path}`);
    }
    return;
  }
  const [path, to] = args as [string, string];
  await previewThenApply(coach, term, `File ${path} into ${to}`, {
    kind: 'file',
    path,
    to,
  });
}
