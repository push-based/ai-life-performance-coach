import type { Coach } from '../../composition.js';
import { formatMastery } from '../../terminal/index.js';
import { paint, type Terminal } from '../../terminal/index.js';

export async function list(coach: Coach, term: Terminal): Promise<void> {
  const { notes, counts } = await coach.review.resources();
  term.print(
    paint(
      'dim',
      Object.entries(counts)
        .map(([bucket, n]) => `${bucket} ${n}`)
        .join(' · '),
    ),
  );
  for (const n of notes) {
    term.print(
      `  ${n.title} ${formatMastery(n.mastery)} ${paint('dim', [n.nextReview, n.path].filter(Boolean).join('  '))}`,
    );
  }
}
