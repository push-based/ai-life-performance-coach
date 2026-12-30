import { posix } from '@askesis/util-path';
import {
  DEFAULT_PRESENTATION_FOLDER,
  EXPRESSION_STATUSES,
  extractSectionBody,
  isDate,
  isExpressionStatus,
  isPresentationNote,
  isSlideStatus,
  noteResolver,
  type PresentationCreateInput,
  type PresentationExport,
  type PresentationSlideExport,
  presentationSourcesOf,
  renderPresentationIndex,
  renderSlideNote,
  SLIDE_STATUSES,
  slideOf,
  slidesOfPresentation,
  slideSourcesOf,
  type SlideStatus,
  type SlideUpsertInput,
  type ExpressionStatus,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import { safeName } from '../shared/names.js';
import {
  editableError,
  hunk,
  read,
  type NoteEdit,
} from '../shared/note-edits.js';
import type { NoteWrites } from '../shared/writes.js';

export interface PresentationSlideSummary {
  path: string;
  title: string;
  order: number | null;
  phase: string | null;
  status: SlideStatus;
  slideType: string | null;
  hasPersonalNote: boolean;
}

export interface PresentationSummary {
  path: string;
  title: string;
  status: ExpressionStatus;
  folder: string;
  url: string | null;
  repoPath: string | null;
  publishedOn: string | null;
  slideCount: number;
  slidesIdea: number;
  slidesPrompted: number;
  slidesReady: number;
  sourceConcepts: string[];
  sourceRawNotes: string[];
  slides: PresentationSlideSummary[];
}

export interface CreatePresentationPlan extends NoteWrites {
  path: string | null;
  folder: string | null;
  slidePaths: string[];
  warnings: string[];
  edits: NoteEdit[];
}

export interface UpsertSlidePlan extends NoteWrites {
  path: string | null;
  presentation: string | null;
  warnings: string[];
  edits: NoteEdit[];
}

function slugSegment(value: string): string {
  const cleaned = (safeName(value) ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'slide';
}

function validateFolder(rawFolder: string): {
  norm: string;
  invalid: boolean;
} {
  const trimmed = rawFolder.replace(/\/+$/, '');
  const norm = posix.normalize(trimmed || '.');
  const invalid =
    trimmed.startsWith('/') ||
    norm.startsWith('..') ||
    trimmed.split('/').includes('..');
  return { norm, invalid };
}

function validateSourceRefs(
  fromConcepts: string[],
  fromNotes: string[],
  selfPath: string | null,
  byPath: Map<string, VaultNote>,
  prefix: string,
  errors: string[],
): void {
  if (
    !Array.isArray(fromConcepts) ||
    fromConcepts.some((c) => typeof c !== 'string' || !c.trim())
  ) {
    errors.push(
      `${prefix}from_concepts must be a list of non-empty note paths`,
    );
  } else {
    for (const c of fromConcepts) {
      if (selfPath && c === selfPath) {
        errors.push(`${prefix}from_concepts: ${c} cannot link to itself`);
        continue;
      }
      const target = byPath.get(c);
      if (!target) errors.push(`${prefix}from_concepts: no note ${c}`);
      else if (!target.concept)
        errors.push(`${prefix}from_concepts: ${c} is not a concept note`);
    }
  }

  if (
    !Array.isArray(fromNotes) ||
    fromNotes.some((n) => typeof n !== 'string' || !n.trim())
  ) {
    errors.push(`${prefix}from_notes must be a list of non-empty note paths`);
  } else {
    for (const n of fromNotes) {
      if (selfPath && n === selfPath) {
        errors.push(`${prefix}from_notes: ${n} cannot link to itself`);
        continue;
      }
      if (!byPath.has(n)) errors.push(`${prefix}from_notes: no note ${n}`);
    }
  }
}

export function findPresentation(
  notes: VaultNote[],
  query: string,
): { presentation: VaultNote | null; error: string | null } {
  const presentations = notes.filter(isPresentationNote);
  const trimmed = query.trim();
  if (!trimmed) {
    return { presentation: null, error: 'presentation is required' };
  }
  const exact = presentations.find((p) => p.path === trimmed);
  if (exact) return { presentation: exact, error: null };

  const withExt = trimmed.endsWith('.md') ? trimmed : `${trimmed}.md`;
  const byWithExt = presentations.find((p) => p.path === withExt);
  if (byWithExt) return { presentation: byWithExt, error: null };

  const normalized = trimmed.replace(/\/+$/, '');
  const byFolder = presentations.filter(
    (p) => posix.dirname(p.path) === normalized,
  );
  if (byFolder.length === 1) return { presentation: byFolder[0], error: null };

  const lower = trimmed.toLowerCase();
  const byTitle = presentations.filter(
    (p) =>
      p.title.toLowerCase() === lower ||
      posix.basename(posix.dirname(p.path)).toLowerCase() === lower ||
      slugSegment(p.title) === slugSegment(trimmed),
  );
  if (byTitle.length === 1) return { presentation: byTitle[0], error: null };
  if (byTitle.length > 1) {
    return {
      presentation: null,
      error: `multiple presentations match "${trimmed}": ${byTitle.map((p) => p.path).join(', ')}`,
    };
  }
  return {
    presentation: null,
    error: `no presentation found matching "${trimmed}"`,
  };
}

export function listPresentations(notes: VaultNote[]): PresentationSummary[] {
  const resolver = noteResolver(notes);
  const summaries: PresentationSummary[] = [];
  for (const note of notes) {
    if (!isPresentationNote(note)) continue;
    const slides = slidesOfPresentation(note, notes, resolver);
    const sources = presentationSourcesOf(note, slides, notes, resolver);
    let slidesIdea = 0;
    let slidesPrompted = 0;
    let slidesReady = 0;
    const slideSummaries: PresentationSlideSummary[] = slides.map((s) => {
      const status = s.slideStatus ?? 'idea';
      if (status === 'ready') slidesReady++;
      else if (status === 'prompted') slidesPrompted++;
      else slidesIdea++;
      const parsed = slideOf(s);
      return {
        path: s.path,
        title: s.title,
        order: s.slideOrder,
        phase: s.slidePhase,
        status,
        slideType: parsed?.fields.slideType ?? null,
        hasPersonalNote: s.hasPersonalNote,
      };
    });
    summaries.push({
      path: note.path,
      title: note.title,
      status: note.expressionStatus ?? 'draft',
      folder: posix.dirname(note.path),
      url: note.expressionUrl,
      repoPath: note.repoPath,
      publishedOn: note.publishedOn,
      slideCount: slides.length,
      slidesIdea,
      slidesPrompted,
      slidesReady,
      sourceConcepts: sources.sourceConcepts,
      sourceRawNotes: sources.sourceRawNotes,
      slides: slideSummaries,
    });
  }
  return summaries.sort((a, b) => a.path.localeCompare(b.path));
}

export function planCreatePresentation(
  tree: VaultTree,
  notes: VaultNote[],
  input: PresentationCreateInput,
  date: string,
): CreatePresentationPlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const originals: Record<string, string> = {};
  const writes: Record<string, string> = {};
  const created: string[] = [];
  const edits: NoteEdit[] = [];
  const slidePaths: string[] = [];

  const name = safeName(input.title ?? '');
  if (!name) {
    errors.push(
      'title must contain a character other than those Obsidian forbids in a file name',
    );
  }
  if (input.status !== undefined && !isExpressionStatus(input.status)) {
    errors.push(`status must be one of ${EXPRESSION_STATUSES.join(', ')}`);
  }
  if (
    input.published_on !== undefined &&
    input.published_on.trim() !== '' &&
    !isDate(input.published_on.trim())
  ) {
    errors.push(`published_on ${input.published_on} is not YYYY-MM-DD`);
  }

  const rawFolder = input.folder ?? DEFAULT_PRESENTATION_FOLDER;
  const { norm: folderNorm, invalid: invalidFolder } =
    validateFolder(rawFolder);
  if (invalidFolder) {
    errors.push(`${rawFolder} is outside the vault`);
  }

  const presFolder =
    name && !invalidFolder
      ? folderNorm === '.'
        ? name
        : posix.join(folderNorm, name)
      : null;
  const indexPath = presFolder ? posix.join(presFolder, 'index.md') : null;

  if (indexPath) {
    const where = editableError(indexPath);
    if (where) errors.push(where);
    else if (tree.exists(indexPath)) errors.push(`${indexPath} already exists`);
  }

  const byPath = new Map(notes.map((n) => [n.path, n]));
  validateSourceRefs(
    input.from_concepts ?? [],
    input.from_notes ?? [],
    indexPath,
    byPath,
    '',
    errors,
  );

  const slides = input.slides ?? [];
  const plannedSlides: { path: string; content: string }[] = [];
  const seenSlidePaths = new Set<string>();
  slides.forEach((slide, idx) => {
    const slideName = safeName(slide.title ?? '');
    if (!slideName) {
      errors.push(
        `slides[${idx}]: title must contain a valid file name character`,
      );
      return;
    }
    const order = slide.order ?? idx + 1;
    if (typeof order !== 'number' || !Number.isFinite(order) || order < 0) {
      errors.push(`slides[${idx}]: order must be a non-negative number`);
      return;
    }
    const prefix = String(Math.floor(order)).padStart(2, '0');
    const slidePath = presFolder
      ? posix.join(presFolder, `${prefix}-${slugSegment(slide.title)}.md`)
      : null;
    if (slidePath) {
      if (seenSlidePaths.has(slidePath)) {
        errors.push(`slides[${idx}]: duplicate slide path ${slidePath}`);
        return;
      }
      seenSlidePaths.add(slidePath);
      if (tree.exists(slidePath)) {
        errors.push(`slides[${idx}]: ${slidePath} already exists`);
        return;
      }
    }
    validateSourceRefs(
      slide.from_concepts ?? [],
      slide.from_notes ?? [],
      slidePath,
      byPath,
      `slides[${idx}]: `,
      errors,
    );
    if (slidePath && indexPath) {
      const content = renderSlideNote(
        {
          title: slide.title,
          slide_of: indexPath,
          order,
          phase: slide.phase,
          status: 'idea',
          slide_type: slide.slide_type,
          from_concepts: slide.from_concepts,
          from_notes: slide.from_notes,
          personal_note: slide.personal_note,
        },
        date,
        notes,
      );
      plannedSlides.push({ path: slidePath, content });
    }
  });

  if (errors.length || !indexPath) {
    return {
      path: indexPath,
      folder: presFolder,
      slidePaths: [],
      errors,
      warnings,
      originals,
      writes,
      created,
      edits,
    };
  }

  const indexContent = renderPresentationIndex(input, date, notes);
  writes[indexPath] = indexContent;
  created.push(indexPath);
  edits.push(...hunk(indexPath, '', indexContent, 0));

  for (const s of plannedSlides) {
    writes[s.path] = s.content;
    created.push(s.path);
    slidePaths.push(s.path);
    edits.push(...hunk(s.path, '', s.content, 0));
  }

  if (
    !(input.from_concepts?.length || input.from_notes?.length) &&
    !slides.some((s) => s.from_concepts?.length || s.from_notes?.length)
  ) {
    warnings.push(
      'presentation has no source links (from_concepts or from_notes); link concepts to connect Raw -> Concept -> Presentation lineage',
    );
  }

  return {
    path: indexPath,
    folder: presFolder,
    slidePaths,
    errors,
    warnings,
    originals,
    writes,
    created,
    edits,
  };
}

export function planUpsertSlide(
  tree: VaultTree,
  notes: VaultNote[],
  input: SlideUpsertInput,
  date: string,
): UpsertSlidePlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const originals: Record<string, string> = {};
  const writes: Record<string, string> = {};
  const created: string[] = [];
  const edits: NoteEdit[] = [];

  const found = findPresentation(notes, input.presentation);
  if (!found.presentation) {
    errors.push(found.error ?? `no presentation ${input.presentation}`);
    return {
      path: null,
      presentation: null,
      errors,
      warnings,
      originals,
      writes,
      created,
      edits,
    };
  }
  const pres = found.presentation;
  const presFolder = posix.dirname(pres.path);
  const existingSlides = slidesOfPresentation(pres, notes);
  const byPath = new Map(notes.map((n) => [n.path, n]));

  if (input.status !== undefined && !isSlideStatus(input.status)) {
    errors.push(`status must be one of ${SLIDE_STATUSES.join(', ')}`);
  }
  if (
    input.order !== undefined &&
    (typeof input.order !== 'number' ||
      !Number.isFinite(input.order) ||
      input.order < 0)
  ) {
    errors.push('order must be a non-negative number');
  }

  let existingNote: VaultNote | null = null;
  let targetPath: string | null = null;

  if (input.path !== undefined) {
    const raw = input.path.trim();
    const norm = posix.normalize(raw);
    if (
      !raw ||
      raw.startsWith('/') ||
      norm.startsWith('..') ||
      raw.split('/').includes('..')
    ) {
      errors.push(`${input.path} is outside the vault`);
    } else {
      targetPath = norm.endsWith('.md') ? norm : `${norm}.md`;
      const existing = byPath.get(targetPath);
      if (existing) {
        if (!existing.slide) {
          errors.push(`${targetPath} exists and is not a slide note`);
        } else {
          existingNote = existing;
        }
      }
    }
  } else {
    if (input.order !== undefined) {
      existingNote =
        existingSlides.find((s) => s.slideOrder === input.order) ?? null;
    }
    if (!existingNote && input.title) {
      const lower = input.title.trim().toLowerCase();
      existingNote =
        existingSlides.find((s) => s.title.toLowerCase() === lower) ?? null;
    }
    if (existingNote) {
      targetPath = existingNote.path;
    } else {
      if (!input.title || !safeName(input.title)) {
        errors.push(
          'title is required when creating a new slide without an existing path',
        );
      } else {
        const maxOrder = existingSlides.reduce(
          (max, s) => Math.max(max, s.slideOrder ?? 0),
          0,
        );
        const order = input.order ?? maxOrder + 1;
        const prefix = String(Math.floor(order)).padStart(2, '0');
        const fileName = `${prefix}-${slugSegment(input.title)}.md`;
        targetPath =
          presFolder === '.' ? fileName : posix.join(presFolder, fileName);
      }
    }
  }

  if (targetPath) {
    const where = editableError(targetPath);
    if (where) errors.push(where);
    if (!existingNote && tree.exists(targetPath)) {
      errors.push(`${targetPath} already exists`);
    }
  }

  const existingFields = existingNote ? slideOf(existingNote)?.fields : null;
  const fromConcepts =
    input.from_concepts ?? existingFields?.fromConcepts ?? [];
  const fromNotes = input.from_notes ?? existingFields?.fromNotes ?? [];
  validateSourceRefs(fromConcepts, fromNotes, targetPath, byPath, '', errors);

  if (errors.length || !targetPath) {
    return {
      path: targetPath,
      presentation: pres.path,
      errors,
      warnings,
      originals,
      writes,
      created,
      edits,
    };
  }

  const maxOrder = existingSlides.reduce(
    (max, s) => Math.max(max, s.slideOrder ?? 0),
    0,
  );
  const title = input.title?.trim() || existingNote?.title || 'Untitled Slide';
  const order = input.order ?? existingFields?.order ?? maxOrder + 1;
  const phase =
    input.phase !== undefined ? input.phase : (existingFields?.phase ?? null);
  const status: SlideStatus = input.status ?? existingFields?.status ?? 'idea';
  const slideType =
    input.slide_type !== undefined
      ? input.slide_type
      : (existingFields?.slideType ?? null);
  const existingPersonalNote = existingNote
    ? (extractSectionBody(existingNote.body, 'Personal Note') ?? undefined)
    : undefined;
  const existingSpeakerNotes = existingNote
    ? (extractSectionBody(existingNote.body, 'Speaker Notes') ?? undefined)
    : undefined;
  const existingSlidePrompt = existingNote
    ? (extractSectionBody(existingNote.body, 'Slide Prompt') ?? undefined)
    : undefined;
  const existingCreated =
    existingNote && typeof existingNote.frontmatter.created === 'string'
      ? existingNote.frontmatter.created
      : undefined;

  const content = renderSlideNote(
    {
      title,
      slide_of: existingFields?.slideOf ?? pres.path,
      order,
      phase,
      status,
      slide_type: slideType,
      from_concepts: fromConcepts,
      from_notes: fromNotes,
      personal_note:
        input.personal_note !== undefined
          ? input.personal_note
          : existingPersonalNote,
      speaker_notes:
        input.speaker_notes !== undefined
          ? input.speaker_notes
          : existingSpeakerNotes,
      slide_prompt:
        input.slide_prompt !== undefined
          ? input.slide_prompt
          : existingSlidePrompt,
      created: existingCreated,
    },
    date,
    notes,
  );

  if (existingNote) {
    const before = read(tree, targetPath);
    originals[targetPath] = before;
    if (content !== before) {
      writes[targetPath] = content;
      edits.push(...hunk(targetPath, before, content, 0));
    }
  } else {
    created.push(targetPath);
    writes[targetPath] = content;
    edits.push(...hunk(targetPath, '', content, 0));
  }

  return {
    path: targetPath,
    presentation: pres.path,
    errors,
    warnings,
    originals,
    writes,
    created,
    edits,
  };
}

export function exportPresentationSlides(
  notes: VaultNote[],
  presentationQuery: string,
): PresentationExport | { error: string } {
  const found = findPresentation(notes, presentationQuery);
  if (!found.presentation) {
    return { error: found.error ?? `no presentation ${presentationQuery}` };
  }
  const pres = found.presentation;
  const resolver = noteResolver(notes);
  const slides = slidesOfPresentation(pres, notes, resolver);
  const presSources = presentationSourcesOf(pres, slides, notes, resolver);

  const exportedSlides: PresentationSlideExport[] = slides.map((slide) => {
    const parsed = slideOf(slide);
    const sources = slideSourcesOf(slide, notes, resolver);
    return {
      path: slide.path,
      title: slide.title,
      order: slide.slideOrder,
      phase: slide.slidePhase,
      status: slide.slideStatus ?? 'idea',
      slideType: parsed?.fields.slideType ?? null,
      hasPersonalNote: slide.hasPersonalNote,
      personalNote: extractSectionBody(slide.body, 'Personal Note') ?? '',
      speakerNotes: extractSectionBody(slide.body, 'Speaker Notes') ?? '',
      slidePrompt: extractSectionBody(slide.body, 'Slide Prompt') ?? '',
      fromConcepts: parsed?.fields.fromConcepts ?? [],
      fromNotes: parsed?.fields.fromNotes ?? [],
      sourceConcepts: sources.sourceConcepts,
      sourceRawNotes: sources.sourceRawNotes,
    };
  });

  const mdLines: string[] = [
    `# ${pres.title}`,
    '',
    `- Presentation: \`${pres.path}\``,
    `- Status: \`${pres.expressionStatus ?? 'draft'}\``,
    `- Slides: ${exportedSlides.length}`,
  ];
  if (presSources.sourceConcepts.length) {
    mdLines.push(
      `- Source concepts: ${presSources.sourceConcepts.map((c) => `\`${c}\``).join(', ')}`,
    );
  }

  exportedSlides.forEach((slide, idx) => {
    const num = String(slide.order ?? idx + 1).padStart(2, '0');
    const meta: string[] = [`status: ${slide.status}`];
    if (slide.phase) meta.push(`phase: ${slide.phase}`);
    if (slide.slideType) meta.push(`type: ${slide.slideType}`);
    mdLines.push(
      '',
      '---',
      '',
      `## Slide ${num}: ${slide.title}`,
      '',
      `_${meta.join(' · ')}_`,
    );
    if (slide.personalNote) {
      mdLines.push('', '### Personal Note', '', slide.personalNote);
    }
    if (slide.speakerNotes) {
      mdLines.push('', '### Speaker Notes', '', slide.speakerNotes);
    }
    if (slide.slidePrompt) {
      mdLines.push('', '### Slide Prompt', '', slide.slidePrompt);
    }
    if (slide.sourceConcepts.length || slide.sourceRawNotes.length) {
      mdLines.push('', '### Sources', '');
      for (const c of slide.sourceConcepts) mdLines.push(`- ${c}`);
      for (const r of slide.sourceRawNotes) mdLines.push(`- ${r}`);
    }
  });

  return {
    presentation: {
      path: pres.path,
      title: pres.title,
      status: pres.expressionStatus ?? 'draft',
      folder: posix.dirname(pres.path),
      url: pres.expressionUrl,
      repoPath: pres.repoPath,
      publishedOn: pres.publishedOn,
      sourceConcepts: presSources.sourceConcepts,
      sourceRawNotes: presSources.sourceRawNotes,
    },
    slides: exportedSlides,
    bundleMarkdown: `${mdLines.join('\n')}\n`,
  };
}
