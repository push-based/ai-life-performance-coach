import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type { PresentationSlidesExport } from '@askesis/adapter-vault-mcp';
import { run } from '../../cli.js';
import type { Terminal } from '../../terminal/index.js';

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

const SAMPLE_EXPORT: PresentationSlidesExport = {
  presentation: {
    path: '2.Areas/Public Speaking/Stop Chatting/index.md',
    title: 'Stop Chatting',
    status: 'draft',
    folder: '2.Areas/Public Speaking/Stop Chatting',
    url: null,
    repoPath: null,
    publishedOn: null,
    sourceConcepts: ['3.Resources/Concepts/Retrieval.md'],
    sourceRawNotes: ['3.Resources/0.Raw/Article.md'],
  },
  slides: [
    {
      path: '2.Areas/Public Speaking/Stop Chatting/01-hook.md',
      title: 'The Hook',
      order: 1,
      phase: 'Problem',
      status: 'ready',
      slideType: 'STATEMENT',
      hasPersonalNote: true,
      personalNote: 'Chatting loses structure.',
      speakerNotes: 'Pause for two seconds.',
      slidePrompt: 'STATEMENT slide: Stop chatting with your docs',
      fromConcepts: ['3.Resources/Concepts/Retrieval.md'],
      fromNotes: [],
      sourceConcepts: ['3.Resources/Concepts/Retrieval.md'],
      sourceRawNotes: ['3.Resources/0.Raw/Article.md'],
    },
    {
      path: '2.Areas/Public Speaking/Stop Chatting/02-demo.md',
      title: 'Live Demo',
      order: 2,
      phase: 'Solution',
      status: 'prompted',
      slideType: 'DEMO',
      hasPersonalNote: true,
      personalNote: 'Show deterministic lookup.',
      speakerNotes: 'Walk through the terminal.',
      slidePrompt: 'DEMO slide showing MCP call',
      fromConcepts: [],
      fromNotes: [],
      sourceConcepts: [],
      sourceRawNotes: [],
    },
  ],
  bundleMarkdown:
    '# Stop Chatting\n\n## Slide 01: The Hook\n\nSTATEMENT slide: Stop chatting with your docs\n',
};

let dir: string;
let configFile: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'cli-slides-export-'));
  configFile = join(dir, 'askesis.json');
  writeFileSync(
    configFile,
    JSON.stringify({
      vault: dir,
      docsMcpBin: join(dir, 'fake-mcp.js'),
    }),
  );
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('askesis slides export', () => {
  it('prints bundleMarkdown by default and writes --format bundle to --out file', async () => {
    const term = new ScriptedTerminal();
    const seen: string[] = [];
    const code = await run(
      ['slides', 'export', 'Stop Chatting', '--config', configFile],
      {
        term,
        slidesExporter: async (_cfg, pres) => {
          seen.push(pres);
          return SAMPLE_EXPORT;
        },
      },
    );
    expect(code).toBe(0);
    expect(seen).toEqual(['Stop Chatting']);
    expect(term.text()).toContain('# Stop Chatting');
    expect(term.text()).toContain('## Slide 01: The Hook');

    const outFile = join(dir, 'out', 'bundle.md');
    const term2 = new ScriptedTerminal();
    const code2 = await run(
      [
        'slides',
        'export',
        'Stop Chatting',
        '--format',
        'bundle',
        '--out',
        outFile,
        '--config',
        configFile,
      ],
      {
        term: term2,
        slidesExporter: async () => SAMPLE_EXPORT,
      },
    );
    expect(code2).toBe(0);
    expect(readFileSync(outFile, 'utf8')).toBe(SAMPLE_EXPORT.bundleMarkdown);
  });

  it('writes numbered per-slide markdown files and README.md manifest for --format dir', async () => {
    const outDir = join(dir, 'slides-pack');
    const term = new ScriptedTerminal();
    const code = await run(
      [
        'slides',
        'export',
        'Stop Chatting',
        '--format',
        'dir',
        '--out',
        outDir,
        '--config',
        configFile,
      ],
      {
        term,
        slidesExporter: async () => SAMPLE_EXPORT,
      },
    );
    expect(code).toBe(0);
    expect(term.text()).toContain('Exported 2 slides (3 files)');

    const readme = readFileSync(join(outDir, 'README.md'), 'utf8');
    expect(readme).toContain('# Stop Chatting');
    expect(readme).toContain('./01-the-hook.md');
    expect(readme).toContain('./02-live-demo.md');

    const slide1 = readFileSync(join(outDir, '01-the-hook.md'), 'utf8');
    expect(slide1).toContain('# Slide 01: The Hook');
    expect(slide1).toContain('## Personal Note');
    expect(slide1).toContain('## Speaker Notes');
    expect(slide1).toContain('## Slide Prompt');
    expect(slide1).toContain('STATEMENT slide: Stop chatting with your docs');
  });

  it('outputs JSON for --format json and --json', async () => {
    const term = new ScriptedTerminal();
    const code = await run(
      [
        'slides',
        'export',
        'Stop Chatting',
        '--format',
        'json',
        '--config',
        configFile,
      ],
      {
        term,
        slidesExporter: async () => SAMPLE_EXPORT,
      },
    );
    expect(code).toBe(0);
    expect(JSON.parse(term.text())).toEqual(SAMPLE_EXPORT);
  });

  it('fails fast with UsageError on missing presentation, invalid format, or dir without --out', async () => {
    const missing = new ScriptedTerminal();
    expect(
      await run(['slides', 'export', '--config', configFile], {
        term: missing,
        slidesExporter: async () => SAMPLE_EXPORT,
      }),
    ).toBe(1);
    expect(missing.text()).toContain('Usage: askesis slides export');

    const badFormat = new ScriptedTerminal();
    expect(
      await run(
        [
          'slides',
          'export',
          'Stop Chatting',
          '--format',
          'pdf',
          '--config',
          configFile,
        ],
        {
          term: badFormat,
          slidesExporter: async () => SAMPLE_EXPORT,
        },
      ),
    ).toBe(1);
    expect(badFormat.text()).toContain('--format must be one of');

    const dirNoOut = new ScriptedTerminal();
    expect(
      await run(
        [
          'slides',
          'export',
          'Stop Chatting',
          '--format',
          'dir',
          '--config',
          configFile,
        ],
        {
          term: dirNoOut,
          slidesExporter: async () => SAMPLE_EXPORT,
        },
      ),
    ).toBe(1);
    expect(dirNoOut.text()).toContain('--format dir requires --out <dir>');
  });
});
