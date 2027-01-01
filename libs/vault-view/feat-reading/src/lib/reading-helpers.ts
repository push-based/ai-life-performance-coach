import type {
  ReadingFormatDto,
  ReadingItemDto,
  ReadingStatusDto,
  ReadingTrackDto,
} from '@askesis/vault-view-data-access';

export function statusLabel(status: ReadingStatusDto): string {
  switch (status) {
    case 'reading':
      return 'Reading';
    case 'planned':
      return 'Planned';
    case 'read':
      return 'Read';
    case 'paused':
      return 'Paused';
    case 'dropped':
      return 'Dropped';
  }
}

export function statusColor(status: ReadingStatusDto): string {
  switch (status) {
    case 'reading':
      return 'var(--accent)';
    case 'planned':
      return 'var(--planned)';
    case 'read':
      return 'var(--done)';
    case 'paused':
      return 'var(--slip)';
    case 'dropped':
      return 'var(--dropped)';
  }
}

export function formatLabel(format: ReadingFormatDto): string {
  switch (format) {
    case 'book':
      return 'Book';
    case 'article':
      return 'Article';
    case 'comic':
      return 'Comic';
  }
}

export function trackLabel(track: ReadingTrackDto): string {
  return track === 'growth' ? 'Growth' : 'Fun';
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `~${minutes} min read`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `~${h}h ${m}m read` : `~${h}h read`;
}

export function itemYearLabel(item: ReadingItemDto): string | null {
  if (item.status === 'read' && item.finishedYear !== null) {
    return String(item.finishedYear);
  }
  if (item.targetYear !== null) return `Target ${item.targetYear}`;
  if (item.finishedYear !== null) return String(item.finishedYear);
  return null;
}
