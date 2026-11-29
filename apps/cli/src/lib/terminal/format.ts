import type { NoteDetails } from '@ai-coach/application';
import type { Mastery } from '@ai-coach/domain';
import { paint, type Style } from './io.js';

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
