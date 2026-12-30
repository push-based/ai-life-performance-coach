import { parseSession } from '@askesis/vault-domain';
import { createMemoryNoteStore } from '../../testing/memory-store.js';
import { detectUnmigratedVault, migrateVault } from './migrate.js';

const LEGACY_SESSION = [
  '---',
  'session_id: s-1',
  'tier: 1',
  'date: "2026-10-01"',
  'recorded_at: "2026-10-01T10:00:00.000Z"',
  'notes: ["c-1"]',
  '---',
  '',
  '```json coach-session',
  JSON.stringify(
    {
      version: 1,
      session_id: 's-1',
      tier: 1,
      date: '2026-10-01',
      recorded_at: '2026-10-01T10:00:00.000Z',
      items: [
        {
          coach_id: 'c-1',
          note_path: '3.Resources/Concepts/Idea.md',
          title: 'Idea',
          challenge: 'Explain it',
          answer: 'Because',
          verdict: 'pass',
          gaps: [],
          next_review: '2026-10-04',
        },
      ],
    },
    null,
    2,
  ),
  '```',
  '',
].join('\n');

describe('vault migration', () => {
  it('detects legacy Coach/ and .ai-coach.json vaults and returns null after migration', async () => {
    const store = createMemoryNoteStore({
      'Coach/sessions/s-1.md': LEGACY_SESSION,
      'Coach/graph.json': '{"nodes":[]}',
      '.ai-coach.json': '{"privacy":"private"}\n',
      '3.Resources/Concepts/Idea.md':
        '---\ncoach_id: c-1\ntype: concept\n---\n# Idea\nBody mentions coach_id: untouched.\n',
    });

    const detected = await detectUnmigratedVault(store);
    expect(detected).not.toBeNull();
    expect(detected?.hasLegacyCoachDir).toBe(true);
    expect(detected?.hasLegacyPrivacyFile).toBe(true);
    expect(detected?.message).toContain('askesis migrate-vault');

    const preview = await migrateVault(store, { execute: false });
    expect(preview.executed).toBe(false);
    expect(preview.alreadyMigrated).toBe(false);
    expect(preview.conflicts).toEqual([]);
    expect(preview.moves).toEqual([
      { from: 'Coach/graph.json', to: 'Askesis/graph.json' },
      { from: 'Coach/sessions/s-1.md', to: 'Askesis/sessions/s-1.md' },
      { from: '.ai-coach.json', to: '.askesis.json' },
    ]);
    expect(preview.frontmatterUpdates).toEqual([
      {
        path: '3.Resources/Concepts/Idea.md',
        from: 'coach_id',
        to: 'askesis_id',
      },
    ]);
    expect(store.files.has('Coach/sessions/s-1.md')).toBe(true);
    expect(store.files.has('Askesis/sessions/s-1.md')).toBe(false);
    expect(store.files.get('3.Resources/Concepts/Idea.md')).toContain(
      'coach_id: c-1',
    );

    const applied = await migrateVault(store, { execute: true });
    expect(applied.executed).toBe(true);
    expect(applied.alreadyMigrated).toBe(false);
    expect(store.files.has('Coach/sessions/s-1.md')).toBe(false);
    expect(store.files.has('Askesis/sessions/s-1.md')).toBe(true);
    expect(store.files.has('Askesis/graph.json')).toBe(true);
    expect(store.files.has('.ai-coach.json')).toBe(false);
    expect(store.files.get('.askesis.json')).toBe('{"privacy":"private"}\n');
    expect(store.dirs.has('Coach')).toBe(false);

    const noteText = store.files.get('3.Resources/Concepts/Idea.md') as string;
    expect(noteText).toContain('askesis_id: c-1');
    expect(noteText).toContain('Body mentions coach_id: untouched.');

    const parsed = parseSession(
      store.files.get('Askesis/sessions/s-1.md') as string,
    );
    expect(parsed.items[0].askesis_id).toBe('c-1');

    expect(await detectUnmigratedVault(store)).toBeNull();

    const second = await migrateVault(store, { execute: true });
    expect(second.alreadyMigrated).toBe(true);
    expect(second.moves).toEqual([]);
    expect(second.frontmatterUpdates).toEqual([]);
  });

  it('refuses to execute when conflicts exist and leaves the vault untouched', async () => {
    const store = createMemoryNoteStore({
      'Coach/sessions/s-1.md': LEGACY_SESSION,
      'Askesis/sessions/s-1.md': LEGACY_SESSION,
      '3.Resources/Concepts/Both.md':
        '---\ncoach_id: c-1\naskesis_id: a-1\n---\n# Both\n',
    });

    const preview = await migrateVault(store, { execute: false });
    expect(preview.conflicts).toHaveLength(2);

    await expect(migrateVault(store, { execute: true })).rejects.toThrow(
      /conflicts/,
    );
    expect(store.files.has('Coach/sessions/s-1.md')).toBe(true);
  });
});
