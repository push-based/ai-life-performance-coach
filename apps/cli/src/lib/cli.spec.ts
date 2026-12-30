import { stripVTControlCharacters } from 'node:util';
import { COMMANDS, DOMAINS, formatDomainUsage, run, USAGE } from './cli.js';
import type { Terminal } from './terminal/index.js';

class ScriptedTerminal implements Terminal {
  readonly output: string[] = [];
  print(text = ''): void {
    this.output.push(text);
  }
  async ask(): Promise<string | null> {
    return null;
  }
  text(): string {
    return stripVTControlCharacters(this.output.join('\n'));
  }
}

describe('cli', () => {
  it('prints grouped usage for --help and help command with exit code 0', async () => {
    const term = new ScriptedTerminal();
    expect(await run(['--help'], { term })).toBe(0);
    expect(term.text()).toBe(USAGE);
    for (const domain of DOMAINS) {
      expect(USAGE).toContain(domain.title);
    }
    for (const cmd of COMMANDS) {
      expect(USAGE).toContain(cmd.usage);
      expect(USAGE).toContain(cmd.summary);
    }

    const term2 = new ScriptedTerminal();
    expect(await run(['help'], { term: term2 })).toBe(0);
    expect(term2.text()).toBe(USAGE);
  });

  it('prints domain-scoped usage for domain help and bare domain commands', async () => {
    const sourceDomain = DOMAINS.find((d) => d.name === 'source')!;

    const byHelp = new ScriptedTerminal();
    expect(await run(['help', 'source'], { term: byHelp })).toBe(0);
    expect(byHelp.text()).toBe(formatDomainUsage(sourceDomain));

    const byFlag = new ScriptedTerminal();
    expect(await run(['source', '--help'], { term: byFlag })).toBe(0);
    expect(byFlag.text()).toBe(formatDomainUsage(sourceDomain));

    const bare = new ScriptedTerminal();
    expect(await run(['source'], { term: bare })).toBe(0);
    expect(bare.text()).toBe(formatDomainUsage(sourceDomain));

    const slidesDomain = DOMAINS.find((d) => d.name === 'slides')!;
    const slidesHelp = new ScriptedTerminal();
    expect(await run(['help', 'slides'], { term: slidesHelp })).toBe(0);
    expect(slidesHelp.text()).toBe(formatDomainUsage(slidesDomain));
  });

  it('returns exit code 2 for unknown command, unknown subcommand, or invalid options', async () => {
    const unknown = new ScriptedTerminal();
    expect(await run(['bogus'], { term: unknown })).toBe(2);
    expect(unknown.text()).toContain('Unknown command: bogus');

    const unknownSub = new ScriptedTerminal();
    expect(await run(['vault', 'bogus'], { term: unknownSub })).toBe(2);
    expect(unknownSub.text()).toContain('Unknown vault command: bogus');

    const badStyle = new ScriptedTerminal();
    expect(
      await run(['exam', 'spar', '--style', 'invalid'], { term: badStyle }),
    ).toBe(2);
    expect(badStyle.text()).toContain('--style must be one of');

    const badStyleFlat = new ScriptedTerminal();
    expect(
      await run(['spar', '--style', 'invalid'], { term: badStyleFlat }),
    ).toBe(2);
    expect(badStyleFlat.text()).toContain('--style must be one of');

    const badToday = new ScriptedTerminal();
    expect(
      await run(['exam', 'due', '--today', 'tomorrow'], { term: badToday }),
    ).toBe(2);
    expect(badToday.text()).toContain('--today must be YYYY-MM-DD');

    const badFlag = new ScriptedTerminal();
    expect(await run(['--not-a-flag'], { term: badFlag })).toBe(2);
    expect(badFlag.text()).toContain(USAGE);

    const conflictingContext = new ScriptedTerminal();
    expect(
      await run(['decide', 'rank', 'A', 'B', '--context', '--no-context'], {
        term: conflictingContext,
      }),
    ).toBe(2);
    expect(conflictingContext.text()).toContain(
      'Cannot combine --context and --no-context',
    );
  });
});
