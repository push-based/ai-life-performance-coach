import {
  ChallengeLeakError,
  NotSparrableError,
  type SparredNote,
  type Sparring,
  type Turn,
} from '@askesis/application';
import type { Coach } from '../../composition.js';
import type { CommandOptions } from '../../cli.js';
import { formatNoteWhere } from '../../terminal/index.js';
import { selectMany } from '../../terminal/index.js';
import {
  confirm,
  paint,
  readAnswer,
  type Terminal,
} from '../../terminal/index.js';
import { offerStudy } from '../learn/study.js';

function showTurn(term: Terminal, turn: Turn): void {
  switch (turn.kind) {
    case 'challenge':
    case 'probe':
      term.print(`${paint('cyan', 'coach>')} ${turn.question}`);
      break;
    case 'rephrase':
      term.print(
        `${paint('yellow', 'coach>')} No buzzwords: ${turn.buzzwords.join(', ')}. Say it again as the mechanism, in plain words.`,
      );
      term.print(paint('dim', `       ${turn.question}`));
      break;
    case 'verdict':
      term.print(
        `${paint(turn.verdict === 'pass' ? 'green' : 'red', `Tier 1 ${turn.verdict}`)} ${turn.feedback}`,
      );
      for (const gap of turn.gaps) term.print(`  - ${gap}`);
      break;
  }
}

async function pick(
  sparring: Sparring,
  coach: Coach,
  term: Terminal,
  refs: string[],
): Promise<string[]> {
  if (refs.length) return sparring.resolve(refs);
  const candidates = await sparring.candidates(coach.clock.today());
  if (!candidates.length) {
    term.print('Nothing is due and every Resources note has been sparred.');
    return [];
  }
  const picked = await selectMany(term, candidates, {
    prompt: 'Which notes? Numbers separated by spaces, Enter for all: ',
    format: (c) => `${c.title} ${paint('dim', `(${c.reason})`)}`,
  });
  return picked.map((c) => c.path);
}

export async function spar(
  coach: Coach,
  term: Terminal,
  refs: string[],
  options: CommandOptions = {},
): Promise<void> {
  const sparring = coach.sparring();
  const paths = await pick(sparring, coach, term, refs);
  if (!paths.length) return;
  term.print(
    paint(
      'dim',
      'Answer in your own words. A blank line sends; /skip skips a note; /quit stops.',
    ),
  );

  const done: SparredNote[] = [];
  notes: for (const path of paths) {
    let opened;
    try {
      opened = await sparring.open(path, options.style, {
        freeRecall: options.freeRecall,
      });
    } catch (err) {
      if (!(err instanceof NotSparrableError)) throw err;
      term.print(paint('red', `Skipping ${err.message}`));
      continue;
    }
    const { note, conversation } = opened;
    term.print();
    term.print(
      paint(
        'bold',
        `── ${note.title} ${paint('dim', `(${formatNoteWhere(note)} · ${conversation.style} style)`)}`,
      ),
    );
    try {
      showTurn(term, await conversation.start());
    } catch (err) {
      if (!(err instanceof ChallengeLeakError)) throw err;
      term.print(paint('red', `Skipping: ${err.message}`));
      continue;
    }
    while (!conversation.isConcluded) {
      const input = await readAnswer(term);
      if (input.kind === 'quit') break notes;
      if (input.kind === 'skip') continue notes;
      term.print(paint('dim', '       thinking…'));
      showTurn(term, await conversation.answer(input.text));
    }
    done.push({
      note,
      result: conversation.result(),
      style: conversation.style,
    });
  }

  if (!done.length) {
    term.print('Nothing to record.');
    return;
  }
  const plan = await sparring.plan(done, coach.clock.today());
  term.print();
  term.print(paint('bold', 'Tier 1 session to record:'));
  plan.preview.items.forEach((item, i) =>
    term.print(
      `  ${plan.titles[i]}: ${item.verdict}, next review ${item.nextReview}`,
    ),
  );
  if (!(await confirm(term, 'Record it?', true))) {
    term.print('Not recorded.');
    return;
  }
  const recorded = await sparring.record(plan);
  term.print(
    `Recorded ${recorded.sessionId}. Run ${paint('bold', 'askesis judge')} when you are back online.`,
  );
  const failed = recorded.items
    .map((item, i) => ({
      path: item.notePath,
      title: plan.titles[i]!,
      verdict: item.verdict,
    }))
    .filter((item) => item.verdict === 'fail');
  await offerStudy(coach, term, failed, options.style);
}
