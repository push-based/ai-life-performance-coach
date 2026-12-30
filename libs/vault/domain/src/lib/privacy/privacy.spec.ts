import {
  decideLaunch,
  isPrivacySettingPath,
  parsePrivacySetting,
  renderPrivacySetting,
} from './privacy.js';

describe('parsePrivacySetting', () => {
  it('treats a vault without the file as standard', () => {
    expect(parsePrivacySetting(null)).toEqual({
      ok: true,
      mode: 'standard',
      declared: false,
    });
  });

  it('reads a declared mode', () => {
    expect(parsePrivacySetting('{"privacy":"private"}')).toEqual({
      ok: true,
      mode: 'private',
      declared: true,
    });
    expect(parsePrivacySetting('{"privacy":"standard"}')).toEqual({
      ok: true,
      mode: 'standard',
      declared: true,
    });
  });

  it('treats a file without a privacy key as standard', () => {
    expect(parsePrivacySetting('{}')).toEqual({
      ok: true,
      mode: 'standard',
      declared: false,
    });
  });

  it('rejects broken JSON, a non-object and an unknown mode', () => {
    expect(parsePrivacySetting('{privacy')).toEqual({
      ok: false,
      error: '.askesis.json is not valid JSON',
    });
    expect(parsePrivacySetting('["private"]')).toEqual({
      ok: false,
      error: '.askesis.json must hold a JSON object',
    });
    expect(parsePrivacySetting('{"privacy":"secret"}')).toEqual({
      ok: false,
      error: '.askesis.json has privacy "secret"; use "standard" or "private"',
    });
  });

  it('round-trips what renderPrivacySetting writes', () => {
    expect(parsePrivacySetting(renderPrivacySetting('private'))).toEqual({
      ok: true,
      mode: 'private',
      declared: true,
    });
  });
});

describe('decideLaunch', () => {
  const standard = parsePrivacySetting(null);
  const priv = parsePrivacySetting('{"privacy":"private"}');
  const broken = parsePrivacySetting('{"privacy":1}');

  it('serves a standard vault to any agent', () => {
    expect(decideLaunch(standard, false)).toEqual({
      allowed: true,
      mode: 'standard',
    });
    expect(decideLaunch(standard, true)).toEqual({
      allowed: true,
      mode: 'standard',
    });
  });

  it('serves a private vault only to a local agent', () => {
    expect(decideLaunch(priv, true)).toEqual({
      allowed: true,
      mode: 'private',
    });
    const refused = decideLaunch(priv, false);
    expect(refused.allowed).toBe(false);
    expect(refused.reason).toContain('this vault is private');
    expect(refused.reason).toContain('--local-agent');
  });

  it('refuses every agent when the setting is unreadable', () => {
    for (const local of [true, false]) {
      const d = decideLaunch(broken, local);
      expect(d.allowed).toBe(false);
      expect(d.mode).toBeNull();
      expect(d.reason).toContain('Fix or remove it');
    }
  });
});

describe('isPrivacySettingPath', () => {
  it('matches the setting at the vault root in any spelling', () => {
    for (const p of [
      '.askesis.json',
      './.askesis.json',
      '/.askesis.json',
      '.ai-coach.json',
      '.AI-COACH.json',
      '.\\.askesis.json',
    ])
      expect(isPrivacySettingPath(p)).toBe(true);
  });

  it('ignores files of the same name elsewhere and other files', () => {
    for (const p of [
      '1.Projects/.askesis.json',
      'ai-coach.json',
      '.askesis.json.bak',
      'Askesis/vault.json',
    ])
      expect(isPrivacySettingPath(p)).toBe(false);
  });
});
