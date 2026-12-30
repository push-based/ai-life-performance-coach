export const PRIVACY_FILE = '.askesis.json';

export const LEGACY_PRIVACY_FILE = '.ai-coach.json';

export const PRIVACY_MODES = ['standard', 'private'] as const;

export type PrivacyMode = (typeof PRIVACY_MODES)[number];

export type PrivacySetting =
  | { ok: true; mode: PrivacyMode; declared: boolean }
  | { ok: false; error: string };

export interface LaunchDecision {
  allowed: boolean;
  mode: PrivacyMode | null;
  reason?: string;
}

export const isPrivacyMode = (value: unknown): value is PrivacyMode =>
  PRIVACY_MODES.includes(value as PrivacyMode);

export function parsePrivacySetting(text: string | null): PrivacySetting {
  if (text === null) return { ok: true, mode: 'standard', declared: false };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: `${PRIVACY_FILE} is not valid JSON` };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    return { ok: false, error: `${PRIVACY_FILE} must hold a JSON object` };
  const mode = (data as Record<string, unknown>).privacy;
  if (mode === undefined)
    return { ok: true, mode: 'standard', declared: false };
  if (!isPrivacyMode(mode))
    return {
      ok: false,
      error: `${PRIVACY_FILE} has privacy ${JSON.stringify(mode)}; use ${PRIVACY_MODES.map((m) => `"${m}"`).join(' or ')}`,
    };
  return { ok: true, mode, declared: true };
}

export function renderPrivacySetting(mode: PrivacyMode): string {
  return `${JSON.stringify({ privacy: mode }, null, 2)}\n`;
}

export function decideLaunch(
  setting: PrivacySetting,
  localAgent: boolean,
): LaunchDecision {
  if (!setting.ok)
    return {
      allowed: false,
      mode: null,
      reason: `${setting.error}. Fix or remove it before serving this vault`,
    };
  if (setting.mode === 'private' && !localAgent)
    return {
      allowed: false,
      mode: 'private',
      reason:
        'this vault is private: open it from your local agent, whose server is started with --local-agent',
    };
  return { allowed: true, mode: setting.mode };
}

export function isPrivacySettingPath(path: string): boolean {
  const parts = path.split(/[\\/]+/).filter((p) => p !== '' && p !== '.');
  if (parts.length !== 1) return false;
  const lower = parts[0].toLowerCase();
  return lower === PRIVACY_FILE || lower === LEGACY_PRIVACY_FILE;
}
