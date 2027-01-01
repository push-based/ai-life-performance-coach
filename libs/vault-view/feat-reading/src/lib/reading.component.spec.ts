import { describe, expect, it } from 'vitest';
import {
  formatLabel,
  formatMinutes,
  itemYearLabel,
  statusColor,
  statusLabel,
  trackLabel,
} from './reading-helpers.js';

describe('reading-helpers', () => {
  it('formats status labels and semantic color tokens', () => {
    expect(statusLabel('reading')).toBe('Reading');
    expect(statusLabel('planned')).toBe('Planned');
    expect(statusLabel('read')).toBe('Read');
    expect(statusLabel('paused')).toBe('Paused');
    expect(statusLabel('dropped')).toBe('Dropped');

    expect(statusColor('reading')).toBe('var(--accent)');
    expect(statusColor('read')).toBe('var(--done)');
    expect(statusColor('paused')).toBe('var(--slip)');
  });

  it('formats track, format, reading time, and year labels', () => {
    expect(trackLabel('growth')).toBe('Growth');
    expect(trackLabel('fun')).toBe('Fun');
    expect(formatLabel('book')).toBe('Book');
    expect(formatLabel('article')).toBe('Article');
    expect(formatLabel('comic')).toBe('Comic');
    expect(formatMinutes(18)).toBe('~18 min read');
    expect(formatMinutes(75)).toBe('~1h 15m read');
    expect(
      itemYearLabel({
        status: 'read',
        finishedYear: 2026,
        targetYear: 2025,
      } as never),
    ).toBe('2026');
    expect(
      itemYearLabel({
        status: 'planned',
        finishedYear: null,
        targetYear: 2026,
      } as never),
    ).toBe('Target 2026');
  });
});
