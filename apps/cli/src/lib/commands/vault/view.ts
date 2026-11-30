import { spawn } from 'node:child_process';
import type { CoachConfig } from '../../config.js';
import { paint, type Terminal } from '../../terminal/index.js';

export function view(config: CoachConfig, term: Terminal): Promise<void> {
  const args = [config.vaultViewBin];
  if (config.vault) args.push('--vault', config.vault);
  else args.push('--vault');
  term.print(
    paint(
      'dim',
      'Starting the graph view on http://127.0.0.1:4747/ (Ctrl+C stops it).',
    ),
  );
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', () => resolve());
  });
}
