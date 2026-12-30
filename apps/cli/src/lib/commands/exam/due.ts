import type { Coach } from '../../composition.js';
import { formatMastery } from '../../terminal/index.js';
import { paint, type Terminal } from '../../terminal/index.js';

export async function due(coach: Coach, term: Terminal): Promise<void> {
  const report = await coach.review.due(coach.clock.today());
  term.print(paint('bold', `Due on ${report.today}: ${report.due.length}`));
  for (const n of report.due) {
    const status = n.firstReview
      ? paint('cyan', 'first review')
      : formatMastery(n.mastery);
    const where = n.group ?? n.book;
    term.print(
      `  ${n.title} ${status} ${paint('dim', [n.nextReview, where, n.coachId].filter(Boolean).join('  '))}`,
    );
  }
  term.print(paint('bold', `Never sparred: ${report.unsparred.length}`));
  for (const n of report.unsparred)
    term.print(`  ${n.title} ${paint('dim', n.path)}`);
  if (report.orphaned.length) {
    term.print(
      paint(
        'yellow',
        `Sessions whose note is gone: ${report.orphaned.map((o) => o.coachId).join(', ')}`,
      ),
    );
  }
  for (const s of report.invalidSessions)
    term.print(paint('red', `Unreadable session ${s.file}: ${s.error}`));
  if (report.waitingForJudge) {
    term.print(
      paint(
        'cyan',
        `Waiting for the judge: ${report.waitingForJudge} session(s). Run askesis judge when online.`,
      ),
    );
  }
}
