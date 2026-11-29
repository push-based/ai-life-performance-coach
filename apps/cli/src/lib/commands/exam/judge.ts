import type { JudgedSession } from '@ai-coach/application';
import type { Coach } from '../../composition.js';
import type { CommandOptions } from '../../cli.js';
import { confirm, paint, type Terminal } from '../../terminal/index.js';
import { offerStudy } from '../learn/study.js';

function showJudged(term: Terminal, judged: JudgedSession): void {
  term.print(paint('dim', `Judged by ${judged.model}.`));
  for (const n of judged.notes) {
    const label = paint(
      n.judgement.verdict === 'pass' ? 'green' : 'red',
      `Tier 2 ${n.judgement.verdict}`,
    );
    const overruled =
      n.judgement.modelVerdict !== n.judgement.verdict
        ? paint('dim', ' (judge said pass, but flaws remain)')
        : '';
    term.print(`${paint('bold', n.title)}: ${label}${overruled}`);
    term.print(`  ${n.judgement.reason}`);
    for (const gap of n.gaps) term.print(`  - ${gap}`);
  }
  for (const coachId of judged.missing) {
    term.print(
      paint(
        'yellow',
        `No Resources note carries ${coachId} any more; its verdict is not recorded.`,
      ),
    );
  }
}

export async function judge(
  coach: Coach,
  term: Terminal,
  sessionIds: string[],
  options: CommandOptions = {},
): Promise<void> {
  const judging = coach.judging();
  const sessions = await judging.select(sessionIds);
  if (!sessions.length) {
    term.print('No Tier 1 sessions are waiting for judgement.');
    return;
  }
  for (const session of sessions) {
    term.print();
    term.print(
      paint(
        'dim',
        `Judging ${session.sessionId} (${session.date}): only challenges and answers are sent.`,
      ),
    );
    const judged = await judging.judge(session, coach.clock.today());
    showJudged(term, judged);
    if (judged.preview) {
      term.print(paint('bold', 'Tier 2 session to record:'));
      for (const item of judged.preview.items) {
        term.print(
          `  ${item.notePath}: ${item.verdict}, next review ${item.nextReview}`,
        );
      }
      if (!(await confirm(term, 'Record it?', true))) {
        term.print('Not recorded; it stays in the queue.');
        continue;
      }
    }
    const recorded = await judging.record(judged);
    if (recorded) {
      term.print(`Recorded ${recorded.sessionId}.`);
      await offerStudy(
        coach,
        term,
        judged.notes.filter((n) => n.judgement.verdict === 'fail'),
        options.style,
      );
    }
  }
}
