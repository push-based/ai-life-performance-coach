import type { SessionRecord, VaultNote } from '@askesis/vault-domain';
import { readAreaProfile } from '../learning/area-profile.js';
import { listReading } from './reading-library.js';
import type { ReadingLibraryView } from './reading-library-types.js';

export function buildReadingLibraryView(
  notes: VaultNote[],
  sessions: SessionRecord[],
  now: Date = new Date(),
): ReadingLibraryView {
  return {
    generatedAt: now.toISOString(),
    profile: readAreaProfile(notes, 'Reading'),
    items: listReading(notes, sessions),
  };
}
