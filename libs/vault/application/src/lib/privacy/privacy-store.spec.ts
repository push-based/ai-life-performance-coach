import { createMemoryNoteStore } from '../../testing/memory-store.js';
import {
  guardPrivacySetting,
  PRIVACY_WRITE_REFUSED,
  readPrivacySetting,
  writePrivacySetting,
} from './privacy-store.js';

describe('readPrivacySetting', () => {
  it('reads standard when the vault has no setting', async () => {
    expect(await readPrivacySetting(createMemoryNoteStore())).toEqual({
      ok: true,
      mode: 'standard',
      declared: false,
    });
  });

  it('reads the declared mode', async () => {
    const store = createMemoryNoteStore({
      '.ai-coach.json': '{"privacy":"private"}',
    });
    expect(await readPrivacySetting(store)).toEqual({
      ok: true,
      mode: 'private',
      declared: true,
    });
  });
});

describe('writePrivacySetting', () => {
  it('creates the setting and then replaces it', async () => {
    const store = createMemoryNoteStore();
    await writePrivacySetting(store, 'private');
    expect(store.files.get('.ai-coach.json')).toBe(
      '{\n  "privacy": "private"\n}\n',
    );
    await writePrivacySetting(store, 'standard');
    expect(await readPrivacySetting(store)).toEqual({
      ok: true,
      mode: 'standard',
      declared: true,
    });
  });
});

describe('guardPrivacySetting', () => {
  const setup = () => {
    const raw = createMemoryNoteStore({
      '.ai-coach.json': '{"privacy":"private"}',
      '0.Inbox/Idea.md': '# Idea\n',
    });
    return { raw, guarded: guardPrivacySetting(raw) };
  };

  it('refuses every way of changing the setting', async () => {
    const { raw, guarded } = setup();
    const attempts = [
      () => guarded.writeText('.ai-coach.json', '{"privacy":"standard"}'),
      () => guarded.writeBytes('.ai-coach.json', new Uint8Array([1])),
      () => guarded.replaceText('./.ai-coach.json', '{}'),
      () => guarded.moveFile('.ai-coach.json', '0.Inbox/x.json'),
      () => guarded.moveFile('0.Inbox/Idea.md', '.ai-coach.json'),
      () => guarded.copyFile('0.Inbox/Idea.md', '.AI-COACH.json'),
      () => guarded.moveDir('0.Inbox', '.ai-coach.json'),
      () => guarded.makeDir('.ai-coach.json'),
    ];
    for (const attempt of attempts)
      await expect(attempt()).rejects.toThrow(PRIVACY_WRITE_REFUSED);
    expect(raw.files.get('.ai-coach.json')).toBe('{"privacy":"private"}');
    expect(raw.files.has('0.Inbox/Idea.md')).toBe(true);
  });

  it('passes every other read and write through', async () => {
    const { raw, guarded } = setup();
    expect(await guarded.readText('.ai-coach.json')).toBe(
      '{"privacy":"private"}',
    );
    await guarded.writeText('0.Inbox/Other.md', '# Other\n', { create: true });
    await guarded.moveFile('0.Inbox/Idea.md', '1.Projects/Idea.md');
    expect(raw.files.get('0.Inbox/Other.md')).toBe('# Other\n');
    expect(raw.files.has('1.Projects/Idea.md')).toBe(true);
    expect(guarded.root).toBe(raw.root);
  });
});
