import { parseArgs } from 'node:util';

const VAULT_VALUE_FLAGS = ['--vault', '--vault-config'] as const;

function normalizeOptionalValueFlags(
  argv: string[],
  names: readonly string[],
): string[] {
  return argv.map((arg, i) =>
    names.includes(arg) &&
    (argv[i + 1] === undefined || argv[i + 1].startsWith('-'))
      ? `${arg}=`
      : arg,
  );
}

const nonEmptyString = (
  value: string | boolean | undefined,
): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

export function parseVaultFlags(argv: string[]): {
  vault?: string;
  vaultConfig?: string;
} {
  const { values } = parseArgs({
    args: normalizeOptionalValueFlags(argv, VAULT_VALUE_FLAGS),
    options: {
      vault: { type: 'string' },
      'vault-config': { type: 'string' },
    },
    strict: false,
    allowPositionals: true,
  });
  return {
    vault: nonEmptyString(values.vault),
    vaultConfig: nonEmptyString(values['vault-config']),
  };
}

export function parseViewFlags(argv: string[]): {
  hasVault: boolean;
  vault?: string;
  vaultConfig?: string;
  port?: string;
} {
  const { values } = parseArgs({
    args: normalizeOptionalValueFlags(argv, VAULT_VALUE_FLAGS),
    options: {
      vault: { type: 'string' },
      'vault-config': { type: 'string' },
      port: { type: 'string' },
    },
    strict: false,
    allowPositionals: true,
  });
  return {
    hasVault: values.vault !== undefined,
    vault: nonEmptyString(values.vault),
    vaultConfig: nonEmptyString(values['vault-config']),
    port: typeof values.port === 'string' ? values.port : undefined,
  };
}
