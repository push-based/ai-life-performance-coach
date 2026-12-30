import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  exportPresentationSlidesViaMcp,
  type PresentationSlidesExport,
} from '@askesis/adapter-vault-mcp';
import type { CommandOptions } from '../../cli.js';
import type { AdapterOverrides } from '../../composition.js';
import type { CoachConfig } from '../../config.js';
import { UsageError, type Terminal } from '../../terminal/index.js';

const FORMATS = ['bundle', 'dir', 'json'] as const;
type ExportFormat = (typeof FORMATS)[number];

function isExportFormat(value: string): value is ExportFormat {
  return (FORMATS as readonly string[]).includes(value);
}

function slug(value: string): string {
  const s = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'slide';
}

function renderPerSlideMarkdown(
  slide: PresentationSlidesExport['slides'][number],
  index: number,
): string {
  const num = String(slide.order ?? index + 1).padStart(2, '0');
  const meta: string[] = [`status: ${slide.status}`];
  if (slide.phase) meta.push(`phase: ${slide.phase}`);
  if (slide.slideType) meta.push(`type: ${slide.slideType}`);
  const lines: string[] = [
    `# Slide ${num}: ${slide.title}`,
    '',
    `_${meta.join(' · ')}_`,
  ];
  if (slide.personalNote) {
    lines.push('', '## Personal Note', '', slide.personalNote);
  }
  if (slide.speakerNotes) {
    lines.push('', '## Speaker Notes', '', slide.speakerNotes);
  }
  if (slide.slidePrompt) {
    lines.push('', '## Slide Prompt', '', slide.slidePrompt);
  }
  if (slide.sourceConcepts.length || slide.sourceRawNotes.length) {
    lines.push('', '## Sources', '');
    for (const c of slide.sourceConcepts) lines.push(`- ${c}`);
    for (const r of slide.sourceRawNotes) lines.push(`- ${r}`);
  }
  return `${lines.join('\n')}\n`;
}

function writeDirectoryExport(
  outDir: string,
  exported: PresentationSlidesExport,
): string[] {
  mkdirSync(outDir, { recursive: true });
  const written: string[] = [];
  const manifestLines: string[] = [
    `# ${exported.presentation.title}`,
    '',
    `- Presentation: \`${exported.presentation.path}\``,
    `- Status: \`${exported.presentation.status}\``,
    `- Slides: ${exported.slides.length}`,
  ];
  if (exported.presentation.sourceConcepts.length) {
    manifestLines.push(
      `- Source concepts: ${exported.presentation.sourceConcepts.map((c) => `\`${c}\``).join(', ')}`,
    );
  }
  manifestLines.push('', '## Slides', '');

  exported.slides.forEach((slide, idx) => {
    const num = String(slide.order ?? idx + 1).padStart(2, '0');
    const filename = `${num}-${slug(slide.title)}.md`;
    const filePath = join(outDir, filename);
    writeFileSync(filePath, renderPerSlideMarkdown(slide, idx), 'utf8');
    written.push(filePath);
    const phase = slide.phase ? ` (${slide.phase})` : '';
    manifestLines.push(
      `- [${num} — ${slide.title}${phase}](./${filename}) · \`${slide.status}\``,
    );
  });

  const manifestPath = join(outDir, 'README.md');
  writeFileSync(manifestPath, `${manifestLines.join('\n')}\n`, 'utf8');
  written.push(manifestPath);
  return written;
}

export async function slidesExport(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: {
    today?: string;
    overrides: AdapterOverrides;
    options: CommandOptions;
  },
): Promise<void> {
  const presentation = args.join(' ').trim();
  if (!presentation) {
    throw new UsageError(
      'Usage: askesis slides export <presentation> [--format bundle|dir|json] [--out <path>]',
    );
  }

  const rawFormat =
    context.options.format ?? (context.options.json ? 'json' : 'bundle');
  if (!isExportFormat(rawFormat)) {
    throw new UsageError(
      `--format must be one of ${FORMATS.join(', ')} (got "${rawFormat}")`,
    );
  }

  const out = context.options.out?.trim();
  if (rawFormat === 'dir' && !out) {
    throw new UsageError('--format dir requires --out <dir>');
  }

  const exporter =
    context.overrides.slidesExporter ??
    ((cfg: CoachConfig, target: string) =>
      exportPresentationSlidesViaMcp(
        { serverBin: cfg.docsMcpBin, vault: cfg.vault },
        target,
      ));

  const exported = await exporter(config, presentation);

  if (rawFormat === 'dir') {
    const files = writeDirectoryExport(out!, exported);
    term.print(
      `Exported ${exported.slides.length} slides (${files.length} files) to ${out}`,
    );
    return;
  }

  const payload =
    rawFormat === 'json'
      ? `${JSON.stringify(exported, null, 2)}\n`
      : exported.bundleMarkdown;

  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, payload, 'utf8');
    term.print(
      `Exported "${exported.presentation.title}" (${rawFormat}) to ${out}`,
    );
    return;
  }

  term.print(payload.trimEnd());
}
