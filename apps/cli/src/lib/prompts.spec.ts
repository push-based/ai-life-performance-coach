import { stripVTControlCharacters } from 'node:util';
import { UsageError } from './errors.js';
import { parseIndices, selectMany, selectOne } from './prompts.js';
import type { Terminal } from './terminal.js';

class ScriptedTerminal implements Terminal {
  readonly output: string[] = [];
  constructor(private readonly inputs: string[]) {}
  print(text = ''): void {
    this.output.push(text);
  }
  async ask(prompt: string): Promise<string | null> {
    this.output.push(prompt);
    return this.inputs.length ? this.inputs.shift()! : null;
  }
  text(): string {
    return stripVTControlCharacters(this.output.join('\n'));
  }
}

describe('parseIndices', () => {
  it('returns all indices on empty input and deduplicates valid picks', () => {
    expect(parseIndices('', 3)).toEqual([1, 2, 3]);
    expect(parseIndices('3, 1 3', 3)).toEqual([3, 1]);
  });

  it('throws UsageError for out-of-range or non-integer values', () => {
    expect(() => parseIndices('0 4', 3)).toThrow(UsageError);
    expect(() => parseIndices('abc', 3)).toThrow(UsageError);
  });
});

describe('selectMany', () => {
  it('supports Enter for all, "none" when allowed, and EOF', async () => {
    const items = ['alpha', 'beta'];
    expect(
      await selectMany(new ScriptedTerminal(['']), items, {
        prompt: 'Pick: ',
        format: (x) => x,
      }),
    ).toEqual(['alpha', 'beta']);

    expect(
      await selectMany(new ScriptedTerminal(['none']), items, {
        prompt: 'Pick: ',
        format: (x) => x,
        allowNone: true,
      }),
    ).toEqual([]);

    expect(
      await selectMany(new ScriptedTerminal([]), items, {
        prompt: 'Pick: ',
        format: (x) => x,
      }),
    ).toEqual([]);
  });
});

describe('selectOne', () => {
  it('returns the chosen item, null on empty/EOF, and throws UsageError on invalid input', async () => {
    const items = ['first', 'second'];
    expect(
      await selectOne(new ScriptedTerminal(['2']), items, {
        prompt: 'Which? ',
        format: (x) => x,
      }),
    ).toBe('second');

    expect(
      await selectOne(new ScriptedTerminal(['']), items, {
        prompt: 'Which? ',
        format: (x) => x,
      }),
    ).toBeNull();

    await expect(
      selectOne(new ScriptedTerminal(['9']), items, {
        prompt: 'Which? ',
        format: (x) => x,
      }),
    ).rejects.toThrow(UsageError);
  });
});
