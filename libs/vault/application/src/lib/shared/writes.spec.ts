import { createHash } from 'node:crypto';
import {
  normalizeVersionKey,
  normalizeVersions,
  staleNotes,
  versionOf,
} from './writes.js';

const digest = (text: string) =>
  createHash('sha256').update(text).digest('hex');

describe('normalizeVersionKey and normalizeVersions', () => {
  it('strips accidental wrapping quotes from version path keys', () => {
    const path = '3.Resources/Concepts/Second Brain as a Tool for Thinking.md';
    expect(normalizeVersionKey(path)).toBe(path);
    expect(normalizeVersionKey(`"${path}"`)).toBe(path);
    expect(normalizeVersionKey(`'${path}'`)).toBe(path);
    expect(normalizeVersionKey(`\\"${path}\\"`)).toBe(path);
    expect(normalizeVersionKey(`  "${path}"  `)).toBe(path);
  });

  it('normalizes both record maps and { path, version } arrays', () => {
    const path = '3.Resources/Concepts/Second Brain as a Tool for Thinking.md';
    expect(normalizeVersions({ [`"${path}"`]: '327b96886af4' })).toEqual({
      [path]: '327b96886af4',
    });
    expect(
      normalizeVersions([{ path: `"${path}"`, version: '327b96886af4' }]),
    ).toEqual({
      [path]: '327b96886af4',
    });
  });
});

describe('staleNotes', () => {
  const path = '3.Resources/Concepts/Second Brain as a Tool for Thinking.md';
  const before = '# Concept\n\nOriginal content.\n';
  const plan = {
    originals: { [path]: before },
    writes: { [path]: '# Concept\n\nUpdated content.\n' },
  };

  it('accepts quoted path keys when versions match', () => {
    const ver = versionOf(before, digest);
    expect(staleNotes(plan, { [`"${path}"`]: ver }, digest)).toEqual([]);
  });

  it('reports received keys when a previewed path is missing', () => {
    expect(
      staleNotes(plan, { '3.Resources/Concepts/Other.md': 'abc123' }, digest),
    ).toEqual([
      `${path} was not in the preview (received keys: "3.Resources/Concepts/Other.md"); preview again`,
    ]);
  });

  it('keeps the concise message when no version keys were provided', () => {
    expect(staleNotes(plan, {}, digest)).toEqual([
      `${path} was not in the preview; preview again`,
    ]);
  });
});
