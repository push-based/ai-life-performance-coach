import type { Coach } from '../../composition.js';
import { previewThenApply } from './filing.js';
import type { Terminal } from '../../terminal/index.js';

export async function init(coach: Coach, term: Terminal): Promise<void> {
  await previewThenApply(coach, term, 'Bring the vault onto PARA', {
    kind: 'init',
  });
}
