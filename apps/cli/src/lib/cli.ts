import { parseArgs } from 'node:util';
import { OfflineViolationError } from '@askesis/adapter-ollama';
import { ApplicationError } from '@askesis/application';
import {
  COACHING_STYLES,
  DomainError,
  isCoachingStyle,
  type CoachingStyle,
} from '@askesis/domain';
import {
  archive,
  capture,
  climb,
  due,
  elaborate,
  examAgent,
  file,
  generate,
  group,
  ingest,
  init,
  judge,
  learnAgent,
  list,
  migrateVaultCommand,
  organize,
  plan,
  progressAgent,
  rank,
  slidesExport,
  sourceAgent,
  spar,
  study,
  synthesize,
  teach,
  teachAgent,
  view,
  write,
} from './commands/index.js';
import {
  composeCoach,
  type AdapterOverrides,
  type Coach,
} from './composition.js';
import { ConfigError, loadConfig, type CoachConfig } from './config.js';
import { paint, UsageError, type Terminal } from './terminal/index.js';

export interface CommandOptions {
  style?: CoachingStyle;
  freeRecall?: boolean;
  rebuild?: boolean;
  criteria?: string;
  includeVaultContext?: boolean;
  json?: boolean;
  author?: string;
  title?: string;
  maxChars?: number;
  format?: string;
  out?: string;
}

export interface CliDeps extends AdapterOverrides {
  term: Terminal;
  env?: NodeJS.ProcessEnv;
  cwd?: string;
}

export type DomainName =
  | 'progress'
  | 'source'
  | 'learn'
  | 'exam'
  | 'teach'
  | 'decide'
  | 'plan'
  | 'organize'
  | 'write'
  | 'slides'
  | 'vault';

type CommandBase = {
  name: string;
  domain: DomainName;
  aliases?: readonly string[];
  usage: string;
  summary: string;
  extra?: string;
};

export type CommandSpec =
  | (CommandBase & {
      needsCoach?: true;
      run: (
        coach: Coach,
        term: Terminal,
        args: string[],
        options: CommandOptions,
      ) => Promise<void>;
    })
  | (CommandBase & {
      needsCoach: false;
      run: (
        config: CoachConfig,
        term: Terminal,
        args: string[],
        context: {
          today?: string;
          overrides: AdapterOverrides;
          options: CommandOptions;
        },
      ) => Promise<void>;
    });

export interface DomainSpec {
  name: DomainName;
  title: string;
  summary: string;
  direct?: boolean;
  commands: readonly CommandSpec[];
}

export const DOMAINS: readonly DomainSpec[] = [
  {
    name: 'progress',
    title: 'Progress',
    summary:
      'see where each concept stands across source, learn, exam, and teach',
    direct: true,
    commands: [
      {
        name: 'progress',
        domain: 'progress',
        aliases: ['climb'],
        usage: 'askesis progress [note ...]',
        summary:
          'the seven learning steps done on each concept note, and the next one',
        extra:
          '(--rebuild sets every climb: summary back to what the evidence shows)',
        run: climb,
      },
      {
        name: 'agent',
        domain: 'progress',
        usage: 'askesis progress agent [prompt ...]',
        summary:
          'start a local learning-progress conversation with Ollama and the progress profile',
        needsCoach: false,
        run: (config, term, args, context) =>
          progressAgent(config, term, args, context),
      },
    ],
  },
  {
    name: 'source',
    title: 'Source',
    summary: 'take in books or articles and distill concept notes',
    commands: [
      {
        name: 'ingest',
        domain: 'source',
        usage:
          'askesis source ingest [file] [--author <name>] [--title <title>] [--max-chars <n>]',
        summary:
          'convert a raw PDF or EPUB under 3.Resources/0.Raw into chapter Markdown notes',
        run: ingest,
      },
      {
        name: 'synthesize',
        domain: 'source',
        usage: 'askesis source synthesize [book] [chapter]',
        summary:
          'turn your marks and reading notes on a book into concept notes',
        run: synthesize,
      },
      {
        name: 'group',
        domain: 'source',
        usage: 'askesis source group [book]',
        summary:
          "sort a book's concepts into your own groups and say what builds on what",
        run: group,
      },
      {
        name: 'agent',
        domain: 'source',
        usage: 'askesis source agent [prompt ...]',
        summary:
          'start a local source intake and distillation conversation with Ollama and the source profile',
        needsCoach: false,
        run: (config, term, args, context) =>
          sourceAgent(config, term, args, context),
      },
    ],
  },
  {
    name: 'learn',
    title: 'Learn',
    summary: 'actively encode concepts and close gaps',
    commands: [
      {
        name: 'generate',
        domain: 'learn',
        usage: 'askesis learn generate <note>',
        summary:
          'guess a concept, or a chapter before reading it, then check and correct the guess',
        run: generate,
      },
      {
        name: 'elaborate',
        domain: 'learn',
        usage: 'askesis learn elaborate <note>',
        summary:
          'say why a concept matters, what it connects to, and where you would use it',
        run: elaborate,
      },
      {
        name: 'study',
        domain: 'learn',
        usage: 'askesis learn study <ref>',
        summary: "work through the gaps of a chapter's latest failed session",
        run: study,
      },
      {
        name: 'agent',
        domain: 'learn',
        usage: 'askesis learn agent [prompt ...]',
        summary:
          'start a local active-learning conversation with Ollama and the learn profile',
        needsCoach: false,
        run: (config, term, args, context) =>
          learnAgent(config, term, args, context),
      },
    ],
  },
  {
    name: 'exam',
    title: 'Exam',
    summary: 'test retrieval offline and get judged online',
    commands: [
      {
        name: 'due',
        domain: 'exam',
        usage: 'askesis exam due',
        summary: 'what is due for review, and what was never sparred',
        run: (coach, term) => due(coach, term),
      },
      {
        name: 'list',
        domain: 'exam',
        usage: 'askesis exam list',
        summary: 'every Resources note with its mastery',
        run: (coach, term) => list(coach, term),
      },
      {
        name: 'spar',
        domain: 'exam',
        usage: 'askesis exam spar [ref ...]',
        summary:
          'Tier 1, offline: spar due notes, or notes by path or askesis_id',
        run: spar,
      },
      {
        name: 'judge',
        domain: 'exam',
        usage: 'askesis exam judge [session ...]',
        summary: 'Tier 2, online: judge the Tier 1 sessions waiting for it',
        run: judge,
      },
      {
        name: 'agent',
        domain: 'exam',
        usage: 'askesis exam agent [prompt ...]',
        summary:
          'start a local Tier 1 retrieval-sparring conversation with Ollama and the exam profile',
        needsCoach: false,
        run: (config, term, args, context) =>
          examAgent(config, term, args, context),
      },
    ],
  },
  {
    name: 'teach',
    title: 'Teach',
    summary: 'prove mastery by teaching a student',
    direct: true,
    commands: [
      {
        name: 'teach',
        domain: 'teach',
        usage: 'askesis teach <note>',
        summary:
          'teach a concept to a student who knows only its title, after a passed spaced review',
        run: teach,
      },
      {
        name: 'agent',
        domain: 'teach',
        usage: 'askesis teach agent [prompt ...]',
        summary:
          'start a local teaching-mastery conversation with Ollama and the teach profile',
        needsCoach: false,
        run: (config, term, args, context) =>
          teachAgent(config, term, args, context),
      },
    ],
  },
  {
    name: 'decide',
    title: 'Decide',
    summary: 'rank candidate options with a decision model',
    commands: [
      {
        name: 'rank',
        domain: 'decide',
        usage: 'askesis decide rank <option> <option> [...]',
        summary:
          'rank generic candidate options (books, tasks, plans, topics) with optional criteria',
        extra:
          '(--criteria <text>, --no-context to skip vault context, --json for machine output)',
        run: rank,
      },
    ],
  },
  {
    name: 'plan',
    title: 'Plan',
    summary: 'plan your vault locally with confirmation before every write',
    direct: true,
    commands: [
      {
        name: 'plan',
        domain: 'plan',
        usage: 'askesis plan [prompt ...]',
        summary:
          'start a local planning conversation with Ollama and the planning profile',
        needsCoach: false,
        run: (config, term, args, context) => plan(config, term, args, context),
      },
    ],
  },
  {
    name: 'organize',
    title: 'Organize',
    summary:
      'shape projects, workstreams, and areas locally with confirmation before every write',
    direct: true,
    commands: [
      {
        name: 'organize',
        domain: 'organize',
        usage: 'askesis organize [prompt ...]',
        summary:
          'start a local project-organizing conversation with Ollama and the organizing profile',
        needsCoach: false,
        run: (config, term, args, context) =>
          organize(config, term, args, context),
      },
    ],
  },
  {
    name: 'write',
    title: 'Write',
    summary:
      'draft long-form content and manage writing personas locally with confirmation before every write',
    direct: true,
    commands: [
      {
        name: 'write',
        domain: 'write',
        usage: 'askesis write [prompt ...]',
        summary:
          'start a local writing conversation with Ollama and the writing profile',
        needsCoach: false,
        run: (config, term, args, context) =>
          write(config, term, args, context),
      },
    ],
  },
  {
    name: 'slides',
    title: 'Slides',
    summary: 'export presentation slide prompts and speaker notes offline',
    commands: [
      {
        name: 'export',
        domain: 'slides',
        usage:
          'askesis slides export <presentation> [--format bundle|dir|json] [--out <path>]',
        summary:
          'export compiled slide prompts and speaker talking points for an external slide repository',
        needsCoach: false,
        run: (config, term, args, context) =>
          slidesExport(config, term, args, context),
      },
    ],
  },
  {
    name: 'vault',
    title: 'Vault',
    summary: 'organize PARA folders and open the vault graph',
    commands: [
      {
        name: 'capture',
        domain: 'vault',
        usage: 'askesis vault capture <title>',
        summary: 'write a new note into 0.Inbox',
        run: capture,
      },
      {
        name: 'file',
        domain: 'vault',
        usage: 'askesis vault file <note> <folder>',
        summary: 'move a note into a PARA folder (shows a preview first)',
        run: file,
      },
      {
        name: 'archive',
        domain: 'vault',
        usage: 'askesis vault archive <project>',
        summary: 'move a project from 1.Projects into 4.Archive',
        run: archive,
      },
      {
        name: 'init',
        domain: 'vault',
        usage: 'askesis vault init',
        summary: 'bring the vault onto the five PARA folders',
        run: (coach, term) => init(coach, term),
      },
      {
        name: 'view',
        domain: 'vault',
        usage: 'askesis vault view',
        summary: 'open the vault graph in the browser',
        needsCoach: false,
        run: (config, term) => view(config, term),
      },
      {
        name: 'migrate',
        domain: 'vault',
        aliases: ['migrate-vault'],
        usage: 'askesis migrate-vault [vault]',
        summary:
          'preview and migrate a legacy Coach/ vault to Askesis/ and askesis_id',
        needsCoach: false,
        run: (config, term, args) => migrateVaultCommand(config, term, args),
      },
    ],
  },
];

export const COMMANDS: readonly CommandSpec[] = DOMAINS.flatMap(
  (d) => d.commands,
);

const DOMAIN_MAP = new Map<string, DomainSpec>(
  DOMAINS.map((domain) => [domain.name, domain]),
);

const FLAT_COMMAND_MAP = new Map<string, CommandSpec>();
for (const spec of COMMANDS) {
  FLAT_COMMAND_MAP.set(spec.name, spec);
  for (const alias of spec.aliases ?? []) {
    FLAT_COMMAND_MAP.set(alias, spec);
  }
}

function formatCommands(
  commands: readonly CommandSpec[],
  width: number,
): string[] {
  return commands.flatMap((c) => [
    `  ${c.usage.padEnd(width)}${c.summary}`,
    ...(c.extra ? [`${' '.repeat(width + 2)}${c.extra}`] : []),
  ]);
}

export function formatDomainUsage(domain: DomainSpec): string {
  const width = Math.max(...domain.commands.map((c) => c.usage.length)) + 2;
  return [
    `askesis ${domain.name}: ${domain.summary}`,
    '',
    ...formatCommands(domain.commands, width),
  ].join('\n');
}

function formatUsage(domains: readonly DomainSpec[]): string {
  const width =
    Math.max(...domains.flatMap((d) => d.commands.map((c) => c.usage.length))) +
    2;
  const sections = domains.flatMap((domain) => [
    `${domain.title} (${domain.summary}):`,
    ...formatCommands(domain.commands, width),
    '',
  ]);
  return [
    'askesis: deliberate mental training for your Obsidian vault',
    '',
    ...sections,
    'Short aliases work without the domain prefix (e.g. askesis spar, askesis ingest, askesis climb, askesis view).',
    'Run askesis help <domain> for a single domain. Bare askesis runs askesis exam due.',
    '',
    'Options: --style feynman|socratic|cornell|devil, --free-recall, --rebuild, --criteria <text>, --no-context, --context, --json, --format bundle|dir|json, --out <path>, --config <file>, --today YYYY-MM-DD, --help',
    '',
    '--free-recall opens spar on a concept note by asking you to write down everything you remember, then asks only about what you missed.',
    '',
    "Styles: feynman (plain words, no jargon), socratic (counter-examples), cornell (the author's thesis and argument), devil (failure modes and trade-offs).",
    "--style applies to spar, study and elaborate. Without it, a note's style: frontmatter, then sparring.style in the config, then automatic choice.",
  ].join('\n');
}

export const USAGE = formatUsage(DOMAINS);

function isKnown(err: unknown): err is Error {
  return (
    err instanceof ApplicationError ||
    err instanceof DomainError ||
    err instanceof ConfigError ||
    err instanceof UsageError ||
    err instanceof OfflineViolationError
  );
}

function findInDomain(
  domain: DomainSpec,
  sub: string,
): CommandSpec | undefined {
  return domain.commands.find(
    (c) => c.name === sub || (c.aliases?.includes(sub) ?? false),
  );
}

export async function run(argv: string[], deps: CliDeps): Promise<number> {
  const { term } = deps;
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        config: { type: 'string' },
        today: { type: 'string' },
        style: { type: 'string' },
        'free-recall': { type: 'boolean' },
        rebuild: { type: 'boolean' },
        criteria: { type: 'string' },
        context: { type: 'boolean' },
        'no-context': { type: 'boolean' },
        json: { type: 'boolean' },
        author: { type: 'string' },
        title: { type: 'string' },
        'max-chars': { type: 'string' },
        format: { type: 'string' },
        out: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    term.print(`${(err as Error).message}\n\n${USAGE}`);
    return 2;
  }

  const [first, second, ...rest] = parsed.positionals;

  if (parsed.values.help || first === 'help') {
    const targetName = first === 'help' ? second : first;
    const domain = targetName ? DOMAIN_MAP.get(targetName) : undefined;
    term.print(domain ? formatDomainUsage(domain) : USAGE);
    return 0;
  }

  let spec: CommandSpec | undefined;
  let args: string[];

  if (!first) {
    spec = FLAT_COMMAND_MAP.get('due');
    args = [];
  } else {
    const domain = DOMAIN_MAP.get(first);
    if (domain && !domain.direct) {
      if (!second) {
        term.print(formatDomainUsage(domain));
        return 0;
      }
      spec = findInDomain(domain, second);
      if (!spec) {
        term.print(
          `Unknown ${domain.name} command: ${second}\n\n${formatDomainUsage(domain)}`,
        );
        return 2;
      }
      args = rest;
    } else {
      const flat = FLAT_COMMAND_MAP.get(first);
      const flatDomain = flat ? DOMAIN_MAP.get(flat.domain) : undefined;
      const directSub =
        flatDomain?.direct && second
          ? findInDomain(flatDomain, second)
          : undefined;
      if (directSub && directSub.name !== flatDomain?.name) {
        spec = directSub;
        args = rest;
      } else {
        spec = flat;
        args = parsed.positionals.slice(1);
      }
    }
  }

  if (!spec) {
    term.print(`Unknown command: ${first}\n\n${USAGE}`);
    return 2;
  }

  const style = parsed.values.style;
  if (style !== undefined && !isCoachingStyle(style)) {
    term.print(`--style must be one of ${COACHING_STYLES.join(', ')}`);
    return 2;
  }
  const today = parsed.values.today;
  if (today && !/^\d{4}-\d{2}-\d{2}$/.test(today)) {
    term.print('--today must be YYYY-MM-DD');
    return 2;
  }
  if (parsed.values.context && parsed.values['no-context']) {
    term.print('Cannot combine --context and --no-context');
    return 2;
  }
  const includeVaultContext = parsed.values['no-context']
    ? false
    : parsed.values.context
      ? true
      : undefined;

  let maxChars: number | undefined;
  if (parsed.values['max-chars'] !== undefined) {
    const n = Number(parsed.values['max-chars']);
    if (!Number.isInteger(n) || n < 1000) {
      term.print('--max-chars must be an integer >= 1000');
      return 2;
    }
    maxChars = n;
  }

  let coach: Coach | undefined;
  try {
    const config = loadConfig({
      file: parsed.values.config,
      env: deps.env,
      cwd: deps.cwd,
    });
    const options: CommandOptions = {
      style,
      freeRecall: parsed.values['free-recall'],
      rebuild: parsed.values.rebuild,
      criteria: parsed.values.criteria,
      includeVaultContext,
      json: parsed.values.json,
      author: parsed.values.author,
      title: parsed.values.title,
      maxChars,
      format: parsed.values.format,
      out: parsed.values.out,
    };
    if (spec.needsCoach === false) {
      await spec.run(config, term, args, { today, overrides: deps, options });
      return 0;
    }
    coach = await composeCoach(config, today, deps);
    await spec.run(coach, term, args, options);
    return 0;
  } catch (err) {
    term.print(
      paint(
        'red',
        isKnown(err) ? err.message : String((err as Error)?.stack ?? err),
      ),
    );
    return 1;
  } finally {
    await coach?.close();
  }
}
