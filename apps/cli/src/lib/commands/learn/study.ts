import {
  NotFoundError,
  type GapPlace,
  type StudyOutcome,
  type StudyPrompt,
} from '@askesis/application';
import type { CoachingStyle } from '@askesis/domain';
import type { Coach } from '../../composition.js';
import type { CommandOptions } from '../../cli.js';
import { UsageError } from '../../terminal/index.js';
import { formatNoteWhere } from '../../terminal/index.js';
import { previewThenApply } from '../vault/filing.js';
import {
  confirm,
  paint,
  readAnswer,
  type Terminal,
} from '../../terminal/index.js';

function showOutcome(term: Terminal, outcome: StudyOutcome): void {
  switch (outcome.kind) {
    case 'rephrase':
      term.print(
        `${paint('yellow', 'coach>')} No buzzwords: ${outcome.buzzwords.join(', ')}. Say it again as the mechanism, in plain words.`,
      );
      break;
    case 'retry':
      term.print(`${paint('yellow', 'coach>')} ${outcome.nudge}`);
      if (outcome.passage) {
        const where = outcome.passage.page
          ? `page ${outcome.passage.page}`
          : 'the note';
        term.print(paint('dim', `  Reread ${where}, in the author's words:`));
        term.print(paint('italic', `  "${outcome.passage.text}"`));
      } else {
        term.print(paint('dim', '  Reread the chapter for this one.'));
      }
      term.print(paint('dim', '  Try again in your own words.'));
      break;
    case 'closed':
      term.print(paint('green', '  Closed.'));
      break;
    case 'unresolved':
      term.print(`${paint('red', '  Still open:')} ${outcome.nudge}`);
      break;
    case 'help':
      term.print(`${paint('cyan', 'coach>')} ${outcome.clue}`);
      if (outcome.passage) {
        const where = outcome.passage.page
          ? `page ${outcome.passage.page}`
          : 'the note';
        term.print(paint('dim', `  Here is ${where}, in the author's words:`));
        term.print(paint('italic', `  "${outcome.passage.text}"`));
      }
      term.print(
        paint(
          'dim',
          '  That did not use up a try. Explain it in your own words.',
        ),
      );
      break;
  }
}

function showPlace(term: Terminal, place: GapPlace): void {
  if (place.kind === 'here') return;
  term.print(
    paint(
      'dim',
      "  This note doesn't explain that point: answer from what you know, or /skip.",
    ),
  );
}

export async function runStudy(
  coach: Coach,
  term: Terminal,
  path: string,
  style?: CoachingStyle,
): Promise<void> {
  const studying = coach.studying();
  let opened;
  try {
    opened = await studying.open(path, style);
  } catch (err) {
    if (!(err instanceof NotFoundError)) throw err;
    term.print(err.message);
    return;
  }
  const { note, session } = opened;
  term.print();
  term.print(
    paint(
      'bold',
      `── Studying ${note.title} ${paint('dim', `(${formatNoteWhere(note)} · ${session.style} style)`)}`,
    ),
  );
  term.print(
    paint(
      'dim',
      'Explain each gap in your own words. A blank line sends; /hint or "teach me" gives a clue; /skip moves on; /quit stops.',
    ),
  );

  let prompt: StudyPrompt | null = await session.start();
  study: while (prompt) {
    term.print();
    term.print(
      paint(
        'bold',
        `Gap ${prompt.index + 1} of ${prompt.total}: ${prompt.gap}`,
      ),
    );
    showPlace(term, prompt.place);
    term.print(`${paint('cyan', 'coach>')} ${prompt.hint}`);
    for (;;) {
      const input = await readAnswer(term);
      if (input.kind === 'quit') break study;
      if (input.kind === 'skip') {
        prompt = await session.skip();
        continue study;
      }
      const outcome = await session.answer(input.text);
      showOutcome(term, outcome);
      if (outcome.kind === 'closed' || outcome.kind === 'unresolved') {
        prompt = outcome.next;
        continue study;
      }
    }
  }

  const closed = session.gaps.filter((g) => g.status === 'closed').length;
  term.print();
  term.print(
    paint('bold', `Closed ${closed} of ${session.gaps.length} gap(s).`),
  );
  const capture = studying.explanationsNote(note, session, coach.clock.today());
  if (capture) {
    await previewThenApply(
      coach,
      term,
      'Keep your explanations as a note',
      capture,
    );
  }
}

export async function offerStudy(
  coach: Coach,
  term: Terminal,
  failed: { path: string; title: string }[],
  style?: CoachingStyle,
): Promise<void> {
  for (const note of failed) {
    if (await confirm(term, `Study the gaps for ${note.title} now?`, true)) {
      await runStudy(coach, term, note.path, style);
    }
  }
}

export async function study(
  coach: Coach,
  term: Terminal,
  args: string[],
  options: CommandOptions = {},
): Promise<void> {
  if (args.length !== 1)
    throw new UsageError('Usage: askesis study <note path or askesis_id>');
  await runStudy(
    coach,
    term,
    await coach.studying().resolve(args[0]!),
    options.style,
  );
}
