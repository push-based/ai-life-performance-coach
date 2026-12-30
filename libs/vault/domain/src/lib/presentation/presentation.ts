import { posix } from '@askesis/util-path';
import {
  expressionSourcesOf,
  renderExpression,
  type ExpressionSources,
  type ExpressionStatus,
} from '../expression/expression.js';
import {
  extractBody,
  parseFrontmatter,
  yamlString,
  type FrontmatterParser,
} from '../note/md.js';
import type { VaultNote } from '../note/note.js';
import { PARA_FOLDERS } from '../note/para.js';
import { chaptersOf } from '../reading/book-concepts.js';
import { conceptOf } from '../reading/passages.js';
import { noteResolver } from '../vault/graph.js';

export const SLIDE_TYPE = 'slide';

export const SLIDE_STATUSES = ['idea', 'prompted', 'ready'] as const;

export const DEFAULT_PRESENTATION_FOLDER = posix.join(
  PARA_FOLDERS.areas,
  'Public Speaking',
);

export type SlideStatus = (typeof SLIDE_STATUSES)[number];

export interface SlideFields {
  slideOf: string | null;
  order: number | null;
  phase: string | null;
  status: SlideStatus;
  slideType: string | null;
  fromConcepts: string[];
  fromNotes: string[];
}

export interface PresentationSlideSkeleton {
  title: string;
  order?: number;
  phase?: string;
  slide_type?: string;
  personal_note?: string;
  from_concepts?: string[];
  from_notes?: string[];
}

export interface PresentationCreateInput {
  title: string;
  folder?: string;
  status?: ExpressionStatus;
  from_concepts?: string[];
  from_notes?: string[];
  url?: string;
  repo_path?: string;
  published_on?: string;
  body?: string;
  slides?: PresentationSlideSkeleton[];
}

export interface SlideUpsertInput {
  presentation: string;
  path?: string;
  title?: string;
  order?: number;
  phase?: string;
  status?: SlideStatus;
  slide_type?: string;
  from_concepts?: string[];
  from_notes?: string[];
  personal_note?: string;
  speaker_notes?: string;
  slide_prompt?: string;
}

export interface SlideRenderInput {
  title: string;
  slide_of?: string | null;
  order?: number | null;
  phase?: string | null;
  status?: SlideStatus;
  slide_type?: string | null;
  from_concepts?: string[];
  from_notes?: string[];
  personal_note?: string;
  speaker_notes?: string;
  slide_prompt?: string;
  created?: string;
}

export interface PresentationSlideExport {
  path: string;
  title: string;
  order: number | null;
  phase: string | null;
  status: SlideStatus;
  slideType: string | null;
  hasPersonalNote: boolean;
  personalNote: string;
  speakerNotes: string;
  slidePrompt: string;
  fromConcepts: string[];
  fromNotes: string[];
  sourceConcepts: string[];
  sourceRawNotes: string[];
}

export interface PresentationExport {
  presentation: {
    path: string;
    title: string;
    status: ExpressionStatus;
    folder: string;
    url: string | null;
    repoPath: string | null;
    publishedOn: string | null;
    sourceConcepts: string[];
    sourceRawNotes: string[];
  };
  slides: PresentationSlideExport[];
  bundleMarkdown: string;
}

export function isSlideStatus(value: unknown): value is SlideStatus {
  return (
    typeof value === 'string' &&
    (SLIDE_STATUSES as readonly string[]).includes(value)
  );
}

export function isPresentationNote(
  note: Pick<VaultNote, 'expression' | 'expressionKind'>,
): boolean {
  return note.expression && note.expressionKind === 'presentation';
}

const strings = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every((s) => typeof s === 'string')
    ? v
    : v === undefined
      ? []
      : null;

const optionalTrimmed = (v: unknown): string | null | undefined => {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed ? trimmed : null;
};

export function parseSlideOrder(value: unknown): number | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim())) {
    const num = Number(value.trim());
    return Number.isFinite(num) ? num : undefined;
  }
  return undefined;
}

export function slideOf(
  note: Pick<VaultNote, 'frontmatter'>,
): { fields: SlideFields; problems: string[] } | null {
  const fm = note.frontmatter;
  if (fm.type !== SLIDE_TYPE) return null;
  const problems: string[] = [];
  const rawParent = fm.slide_of !== undefined ? fm.slide_of : fm.presentation;
  const parent = optionalTrimmed(rawParent);
  if (parent === undefined) problems.push('slide_of must be a string');
  const order = parseSlideOrder(fm.order);
  if (order === undefined) problems.push('order must be a finite number');
  const phase = optionalTrimmed(fm.phase);
  if (phase === undefined) problems.push('phase must be a string');
  let status: SlideStatus = 'idea';
  if (fm.status === undefined || fm.status === null) {
    status = 'idea';
  } else if (isSlideStatus(fm.status)) {
    status = fm.status;
  } else {
    problems.push(`status must be one of ${SLIDE_STATUSES.join(', ')}`);
  }
  const slideType = optionalTrimmed(fm.slide_type);
  if (slideType === undefined) problems.push('slide_type must be a string');
  const list = (key: string) => {
    const v = strings(fm[key]);
    if (v === null) problems.push(`${key} must be a list of strings`);
    return v ?? [];
  };
  return {
    fields: {
      slideOf: parent ?? null,
      order: order ?? null,
      phase: phase ?? null,
      status,
      slideType: slideType ?? null,
      fromConcepts: list('from_concepts'),
      fromNotes: list('from_notes'),
    },
    problems,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractSectionBody(
  body: string,
  heading: string,
): string | null {
  const pattern = new RegExp(`^##\\s+${escapeRegex(heading)}\\s*$`, 'im');
  const match = pattern.exec(body);
  if (!match) return null;
  const afterHeading = body.slice(match.index + match[0].length);
  const start = afterHeading.startsWith('\r\n')
    ? 2
    : afterHeading.startsWith('\n')
      ? 1
      : 0;
  const rest = afterHeading.slice(start);
  const nextHeading = rest.search(/^#{1,2}\s+/m);
  const section = nextHeading >= 0 ? rest.slice(0, nextHeading) : rest;
  return section.trim();
}

export function hasNonEmptySection(body: string, heading: string): boolean {
  const section = extractSectionBody(body, heading);
  if (section === null) return false;
  const stripped = section.replace(/<!--[\s\S]*?-->/g, '').trim();
  return stripped.length > 0;
}

export function hasPersonalNote(body: string): boolean {
  return hasNonEmptySection(body, 'Personal Note');
}

export function hasSlidePrompt(body: string): boolean {
  return hasNonEmptySection(body, 'Slide Prompt');
}

export function slideWriteProblems(
  path: string,
  before: string | null,
  after: string,
  parse: FrontmatterParser,
): string[] {
  const beforeFm = before !== null ? parseFrontmatter(before, parse) : null;
  const beforeIsSlide = beforeFm?.type === SLIDE_TYPE;
  let afterFm: Record<string, unknown> | null = null;
  let afterBody = after;
  if (after.startsWith('---')) {
    try {
      const parsed = parse(after);
      afterFm = (parsed.data ?? {}) as Record<string, unknown>;
      afterBody = parsed.content;
    } catch {
      return beforeIsSlide ? [`${path}: its frontmatter does not parse`] : [];
    }
  }
  const afterIsSlide = afterFm?.type === SLIDE_TYPE;
  if (!beforeIsSlide && !afterIsSlide) return [];
  if (!afterIsSlide) return [];

  const problems: string[] = [];
  const status = afterFm?.status;
  if (status !== undefined && status !== null && !isSlideStatus(status)) {
    problems.push(
      `${path}: its status "${String(status)}" is not one of ${SLIDE_STATUSES.join(', ')}`,
    );
  }
  const requiresPersonalNote =
    status === 'prompted' || status === 'ready' || hasSlidePrompt(afterBody);
  if (requiresPersonalNote && !hasPersonalNote(afterBody)) {
    problems.push(
      `${path}: slides require a non-empty ## Personal Note before setting status to prompted/ready or writing a ## Slide Prompt`,
    );
  }
  return problems;
}

function resolveSlideParent(
  slide: VaultNote,
  notes: VaultNote[],
  resolver: ReturnType<typeof noteResolver>,
): string | null {
  const raw = slide.slideOf;
  if (!raw) return null;
  const byPath = new Map(notes.map((n) => [n.path, n]));
  if (byPath.has(raw)) return raw;
  const withExt = raw.endsWith('.md') ? raw : `${raw}.md`;
  if (byPath.has(withExt)) return withExt;
  const wiki = raw.match(/^\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]$/);
  const target = wiki ? wiki[1].trim() : raw;
  return resolver.resolve(slide.path, {
    kind: 'wikilink',
    target,
  });
}

export function slidesOfPresentation(
  presentation: VaultNote,
  notes: VaultNote[],
  resolver = noteResolver(notes),
): VaultNote[] {
  const folder = posix.dirname(presentation.path);
  const prefix = folder === '.' ? '' : `${folder}/`;
  const matched: VaultNote[] = [];
  for (const note of notes) {
    if (!note.slide || note.path === presentation.path) continue;
    if (note.slideOf !== null) {
      const resolved = resolveSlideParent(note, notes, resolver);
      if (resolved === presentation.path) matched.push(note);
      continue;
    }
    if (prefix === '' || note.path.startsWith(prefix)) {
      matched.push(note);
    }
  }
  return matched.sort(
    (a, b) =>
      (a.slideOrder ?? Number.POSITIVE_INFINITY) -
        (b.slideOrder ?? Number.POSITIVE_INFINITY) ||
      a.path.localeCompare(b.path),
  );
}

export function slideSourcesOf(
  slide: VaultNote,
  notes: VaultNote[],
  resolver = noteResolver(notes),
): ExpressionSources {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const sourceConcepts: string[] = [];
  const directSourceRawNotes: string[] = [];
  const sourceRawNotes: string[] = [];

  const addUnique = (list: string[], path: string) => {
    if (path !== slide.path && !list.includes(path)) list.push(path);
  };

  const parsed = slideOf(slide);
  if (parsed) {
    for (const ref of parsed.fields.fromConcepts) {
      const target = byPath.get(ref);
      if (target?.concept) addUnique(sourceConcepts, target.path);
    }
    for (const ref of parsed.fields.fromNotes) {
      const target = byPath.get(ref);
      if (!target) continue;
      if (target.concept) addUnique(sourceConcepts, target.path);
      else if (target.raw) {
        addUnique(directSourceRawNotes, target.path);
        addUnique(sourceRawNotes, target.path);
      }
    }
  }

  for (const link of slide.links) {
    const resolved = resolver.resolve(slide.path, link);
    if (!resolved || resolved === slide.path) continue;
    const target = byPath.get(resolved);
    if (!target) continue;
    if (target.concept) addUnique(sourceConcepts, target.path);
    else if (target.raw) {
      addUnique(directSourceRawNotes, target.path);
      addUnique(sourceRawNotes, target.path);
    }
  }

  for (const conceptPath of sourceConcepts) {
    const conceptNote = byPath.get(conceptPath);
    if (!conceptNote) continue;
    for (const ch of chaptersOf(conceptNote, notes, resolver)) {
      addUnique(sourceRawNotes, ch.path);
    }
    const conceptFields = conceptOf(conceptNote)?.fields;
    if (conceptFields) {
      for (const ref of conceptFields.fromNotes) {
        const refNote = byPath.get(ref);
        if (refNote?.raw) addUnique(sourceRawNotes, refNote.path);
      }
    }
  }

  return { sourceConcepts, directSourceRawNotes, sourceRawNotes };
}

export function presentationSourcesOf(
  presentation: VaultNote,
  slides: VaultNote[],
  notes: VaultNote[],
  resolver = noteResolver(notes),
): ExpressionSources {
  const concepts = new Set<string>();
  const directRaw = new Set<string>();
  const raw = new Set<string>();

  const merge = (sources: ExpressionSources) => {
    for (const c of sources.sourceConcepts) concepts.add(c);
    for (const r of sources.directSourceRawNotes) directRaw.add(r);
    for (const r of sources.sourceRawNotes) raw.add(r);
  };

  merge(expressionSourcesOf(presentation, notes, resolver));
  for (const slide of slides) {
    merge(slideSourcesOf(slide, notes, resolver));
  }

  return {
    sourceConcepts: [...concepts].sort((a, b) => a.localeCompare(b)),
    directSourceRawNotes: [...directRaw].sort((a, b) => a.localeCompare(b)),
    sourceRawNotes: [...raw].sort((a, b) => a.localeCompare(b)),
  };
}

export function renderPresentationIndex(
  input: PresentationCreateInput,
  date: string,
  notes: VaultNote[] = [],
): string {
  return renderExpression(
    {
      title: input.title,
      expression_kind: 'presentation',
      status: input.status,
      from_concepts: input.from_concepts,
      from_notes: input.from_notes,
      url: input.url,
      repo_path: input.repo_path,
      published_on: input.published_on,
      folder: input.folder,
      body: input.body,
    },
    date,
    notes,
  );
}

function listLines(
  key: 'from_concepts' | 'from_notes',
  values: string[],
): string[] {
  return values.length
    ? [`${key}:`, ...values.map((v) => `  - ${yamlString(v)}`)]
    : [`${key}: []`];
}

function sourceLinkLine(path: string, byPath: Map<string, VaultNote>): string {
  const title = byPath.get(path)?.title ?? posix.basename(path, '.md');
  return `- [[${path.replace(/\.md$/, '')}|${title}]]`;
}

export function renderSlideNote(
  input: SlideRenderInput,
  date: string,
  notes: VaultNote[] = [],
): string {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const status: SlideStatus = input.status ?? 'idea';
  const fromConcepts = input.from_concepts ?? [];
  const fromNotes = input.from_notes ?? [];
  const lines = [
    '---',
    `title: ${yamlString(input.title)}`,
    `type: ${yamlString(SLIDE_TYPE)}`,
  ];
  if (input.slide_of?.trim()) {
    lines.push(`slide_of: ${yamlString(input.slide_of.trim())}`);
  }
  if (typeof input.order === 'number' && Number.isFinite(input.order)) {
    lines.push(`order: ${input.order}`);
  }
  if (input.phase?.trim()) {
    lines.push(`phase: ${yamlString(input.phase.trim())}`);
  }
  lines.push(`status: ${yamlString(status)}`);
  if (input.slide_type?.trim()) {
    lines.push(`slide_type: ${yamlString(input.slide_type.trim())}`);
  }
  lines.push(
    ...listLines('from_concepts', fromConcepts),
    ...listLines('from_notes', fromNotes),
    `created: ${yamlString(input.created ?? date)}`,
    '---',
    '',
    `# ${input.title}`,
    '',
    '## Personal Note',
  );
  if (input.personal_note?.trim()) {
    lines.push('', input.personal_note.trim());
  }
  if (input.speaker_notes?.trim()) {
    lines.push('', '## Speaker Notes', '', input.speaker_notes.trim());
  }
  if (input.slide_prompt?.trim()) {
    lines.push('', '## Slide Prompt', '', input.slide_prompt.trim());
  }
  if (fromConcepts.length || fromNotes.length) {
    lines.push('', '## Sources', '');
    for (const c of fromConcepts) lines.push(sourceLinkLine(c, byPath));
    for (const n of fromNotes) lines.push(sourceLinkLine(n, byPath));
  }
  return `${lines.join('\n')}\n`;
}

export function extractBodyWithFallback(
  content: string,
  parse: FrontmatterParser,
): string {
  return content.startsWith('---') ? extractBody(content, parse) : content;
}
