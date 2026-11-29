import type { FilingPlan, NoteDetails } from '@ai-coach/application';
import type { Mastery } from '@ai-coach/domain';
import { paint, type Style, type Terminal } from './terminal.js';

export const MASTERY_STYLE: Record<Mastery, Style> = {
  unsparred: 'dim',
  attempted: 'red',
  tier1_passed: 'yellow',
  tier2_passed: 'green',
};

export function formatMastery(mastery: Mastery): string {
  return paint(MASTERY_STYLE[mastery], mastery);
}

export function formatNoteWhere(note: NoteDetails): string {
  if (!note.chapter) return note.container ?? '3.Resources';
  const { book, part, pages } = note.chapter;
  return [book, part, `pages ${pages}`].filter(Boolean).join(', ');
}

export function formatNumbered(index: number, text: string, width = 3): string {
  return `${String(index + 1).padStart(width)}. ${text}`;
}

export function showFilingPlan(term: Terminal, plan: FilingPlan): void {
  for (const a of plan.actions) {
    const line =
      a.op === 'rename' || a.op === 'move'
        ? `${a.op} ${a.from} → ${a.to}`
        : a.op === 'remove_empty'
          ? `remove empty ${a.from}`
          : `${a.op} ${a.to}`;
    term.print(`  ${line}`);
  }
  for (const w of plan.warnings) term.print(paint('yellow', `  ! ${w}`));
  for (const c of plan.collisions)
    term.print(paint('red', `  collision: ${c}`));
}
