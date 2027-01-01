import type {
  AreaProfileInput,
  BookProgress,
  ConceptClimb,
  ConceptInput,
  ExpressionInput,
  FrontmatterParser,
  InvalidSession,
  MarkOp,
  NoteHistory,
  Planning,
  PresentationCreateInput,
  PresentationExport,
  ReadingAnalytics,
  ReadingIntegrityReport,
  ReadingItemInput,
  SessionRecord,
  SkillInput,
  SlideUpsertInput,
  Tier2Payload,
  VaultNote,
} from '@askesis/vault-domain';
import type { ClimbWritePlan } from '../climb/climb-plan.js';
import {
  type ClimbView,
  revealStructure,
  type SketchPlan,
} from '../climb/climb-view.js';
import type {
  ExtendConceptInput,
  ExtendConceptPlan,
} from '../climb/extend-concept.js';
import type { GuidelineInput, GuidelinePlan } from '../climb/guideline.js';
import type {
  ReadingNotesInput,
  ReadingNotesPlan,
} from '../climb/reading-notes.js';
import type { RecordPlan, RecordSessionInput } from '../climb/record-types.js';
import type {
  StructureInput,
  StructurePlan,
  TopicListing,
} from '../climb/structure-writes.js';
import type {
  ExpressionFilter,
  ExpressionPlan,
  ExpressionSummary,
} from '../expression/expression-plan.js';
import type {
  CreatePresentationPlan,
  PresentationSummary,
  UpsertSlidePlan,
} from '../presentation/presentation-plan.js';
import type {
  ImportReadingInput,
  ImportReadingPlan,
  ReadingItemFilter,
  ReadingItemSummary,
  ReadingLibraryView,
  ReadingOperationalPatch,
  ReadingOperationalUpdateResult,
  UpsertReadingPlan,
} from '../reading-library/reading-library-types.js';
import type {
  CourseFilter,
  IngestCourseInput,
  IngestCoursePlan,
  LearningCourseSummary,
  LearningProfileView,
  LearningSkillSummary,
  LearningView,
  UpsertAreaProfilePlan,
  UpsertCourseInput,
  UpsertCoursePlan,
  UpsertSkillPlan,
} from '../learning/learning-types.js';
import { editNote, type EditNoteInput } from '../notes/edit-note.js';
import type {
  ArchiveOptions,
  FilingPlan,
  InitOptions,
} from '../notes/filing-types.js';
import type {
  NoteHit,
  NoteSearchOptions,
  PassageHit,
  PassageSearchOptions,
  SearchRanker,
} from '../notes/search.js';
import { addHabits, type AddHabitsInput } from '../planning/add-habits.js';
import { addTasks, type AddTasksInput } from '../planning/add-tasks.js';
import {
  createWorkstream,
  type CreateWorkstreamInput,
} from '../planning/create-workstream.js';
import type { HarvestPacketInput, HarvestPlan } from '../planning/harvest.js';
import type {
  PlanningOverview,
  PlanningOverviewOptions,
} from '../planning/overview.js';
import {
  type DayInput,
  planDays,
  planPeriod,
  type PlanPeriodInput,
} from '../planning/plan-period.js';
import type { PlansView } from '../planning/plans-view.js';
import type { PeriodReview } from '../planning/review.js';
import { rollOver } from '../planning/rollover.js';
import { type TaskUpdate, updateTasks } from '../planning/update-tasks.js';
import type { NoteStore } from '../ports/note-store.js';
import type { ConceptPlan } from '../reading/concept-plan.js';
import type { ConvertOptions, ConvertPlan } from '../reading/convert-plan.js';
import type { PdfReader, RawItem } from '../reading/convert-units.js';
import type { WritePlan } from '../reading/distill-writes.js';
import type {
  ArchiveHandwrittenInput,
  ArchiveHandwrittenPlan,
  InboxImageItem,
  InboxImageReadResult,
  RawView,
  ReadInboxImageOptions,
  SaveInboxImageResult,
} from '../reading/handwritten-plan.js';
import type { PdfPageRenderer } from '../reading/pdf-page-renderer.js';
import type {
  MarkedPassage,
  MarkedPassagesResult,
} from '../reading/marked-passages.js';
import {
  type FrontmatterValue,
  setFrontmatter,
} from '../shared/frontmatter.js';
import type { Digest } from '../shared/writes.js';
import type { VaultViewGraph } from './view-graph.js';

export interface VaultDeps {
  store: NoteStore;
  frontmatter: FrontmatterParser;
  readPdf: PdfReader;
  renderPdfPages?: PdfPageRenderer;
  rank: SearchRanker;
  digest: Digest;
  randomHex: (bytes: number) => string;
}

export interface VaultOptions {
  now?: () => Date;
  newSessionId?: (now: Date) => string;
  newCoachId?: () => string;
}

export interface NoteWithHistory extends VaultNote {
  history: NoteHistory;
}

export interface DueReport {
  today: string;
  due: {
    path: string;
    title: string;
    concept: boolean;
    coachId: string | null;
    nextReview: string;
    mastery: NoteHistory['mastery'];
    firstReview: boolean;
    book: string | null;
    group: string | null;
    topic: string | null;
  }[];
  unsparred: { path: string; title: string; concept: boolean }[];
  orphaned: { coachId: string; lastSession: string | null }[];
  invalidSessions: InvalidSession[];
}

export type HarvestResult = Omit<HarvestPlan, 'writes' | 'updates'> & {
  executed: boolean;
  contents: Record<string, string>;
};

export type Versions = Record<string, string>;

export type WriteOutcome<T> = Omit<T, 'originals' | 'writes' | 'created'> & {
  versions: Versions;
  executed: boolean;
  notice?: string;
};

export type PublicEdit =
  | { ok: true; text: string }
  | { ok: false; status: 400 | 404 | 409; error: string; text?: string };

export type WriteResult = Omit<WritePlan, 'content' | 'before'> & {
  executed: boolean;
};

export type FilingResult = Omit<FilingPlan, 'contents'> & { executed: boolean };

export interface RawListing extends RawItem {
  notes: string[];
  concepts: string[];
}

export interface Vault {
  readonly root: string;
  pathOf(path: string): string | null;
  searchNotes(query: string, opts?: NoteSearchOptions): Promise<NoteHit[]>;
  viewGraph(): Promise<VaultViewGraph>;
  notes(): Promise<VaultNote[]>;
  note(path: string): Promise<VaultNote | null>;
  notesWithHistory(): Promise<{
    notes: NoteWithHistory[];
    invalidSessions: InvalidSession[];
  }>;
  sessions(): Promise<{ sessions: SessionRecord[]; invalid: InvalidSession[] }>;
  recordSession(
    input: RecordSessionInput,
    execute: boolean,
  ): Promise<RecordPlan & { executed: boolean }>;
  dueForReview(today?: string): Promise<DueReport>;
  tier2Payload(
    sessionId: string,
    opts?: { includeAssertions?: boolean },
  ): Promise<Tier2Payload | null>;
  initVault(execute: boolean, opts?: InitOptions): Promise<FilingResult>;
  capture(
    title: string,
    body: string,
    execute: boolean,
    folder?: string,
  ): Promise<FilingResult>;
  fileNote(
    path: string,
    toFolder: string,
    execute: boolean,
  ): Promise<FilingResult>;
  archiveProject(
    project: string,
    execute: boolean,
    opts?: ArchiveOptions,
  ): Promise<FilingResult>;
  listRaw(): Promise<RawListing[]>;
  convertRaw(
    path: string,
    execute: boolean,
    opts?: ConvertOptions,
  ): Promise<
    Omit<ConvertPlan, 'writes' | 'assetWrites'> & { executed: boolean }
  >;
  readAsset(
    path: string,
  ): Promise<{ bytes: Uint8Array; contentType: string } | null>;
  listInboxImages(): Promise<InboxImageItem[]>;
  readInboxImage(
    path: string,
    maxBytesOrOpts?: number | ReadInboxImageOptions,
  ): Promise<InboxImageReadResult>;
  archiveHandwrittenNote(
    input: ArchiveHandwrittenInput,
    execute: boolean,
  ): Promise<ArchiveHandwrittenPlan & { executed: boolean }>;
  rawView(): Promise<RawView>;
  readRawImage(
    path: string,
    page?: number,
  ): Promise<{ bytes: Uint8Array; contentType: string } | null>;
  saveInboxImage(
    filename: string,
    bytes: Uint8Array,
    maxBytes?: number,
  ): Promise<SaveInboxImageResult>;
  findPassages(
    query: string,
    opts?: PassageSearchOptions,
  ): Promise<PassageHit[]>;
  createConcept(
    input: ConceptInput,
    execute: boolean,
  ): Promise<Omit<ConceptPlan, 'content'> & { executed: boolean }>;
  listExpressions(filter?: ExpressionFilter): Promise<ExpressionSummary[]>;
  createExpression(
    input: ExpressionInput,
    execute: boolean,
  ): Promise<Omit<ExpressionPlan, 'content'> & { executed: boolean }>;
  listPresentations(): Promise<PresentationSummary[]>;
  createPresentation(
    input: PresentationCreateInput,
    execute: boolean,
  ): Promise<WriteOutcome<CreatePresentationPlan>>;
  upsertSlide(
    input: SlideUpsertInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<UpsertSlidePlan>>;
  exportPresentationSlides(
    presentation: string,
  ): Promise<PresentationExport | { error: string }>;
  getAreaProfile(area?: string): Promise<LearningProfileView | null>;
  upsertAreaProfile(
    input: AreaProfileInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<UpsertAreaProfilePlan>>;
  listSkills(): Promise<LearningSkillSummary[]>;
  upsertSkill(
    input: SkillInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<UpsertSkillPlan>>;
  listCourses(filter?: CourseFilter): Promise<LearningCourseSummary[]>;
  upsertCourse(
    input: UpsertCourseInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<UpsertCoursePlan>>;
  ingestCourse(
    input: IngestCourseInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<IngestCoursePlan>>;
  learningView(): Promise<LearningView>;
  listReading(filter?: ReadingItemFilter): Promise<ReadingItemSummary[]>;
  upsertReading(
    input: ReadingItemInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<UpsertReadingPlan>>;
  importReading(
    input: ImportReadingInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ImportReadingPlan>>;
  readingAnalytics(year?: number): Promise<ReadingAnalytics>;
  updateReadingItem(
    path: string,
    version: string,
    patch: ReadingOperationalPatch,
  ): Promise<ReadingOperationalUpdateResult>;
  readingLibraryView(): Promise<ReadingLibraryView>;
  readingProgress(): Promise<BookProgress[]>;
  readingIntegrity(): Promise<ReadingIntegrityReport>;
  markedPassages(target: string): Promise<MarkedPassage[] | null>;
  markedPassagesReport(target: string): Promise<MarkedPassagesResult | null>;
  markRead(
    book: string,
    date: string | undefined,
    execute: boolean,
  ): Promise<WriteResult>;
  writeSummary(
    path: string,
    text: string,
    page: number | undefined,
    execute: boolean,
  ): Promise<
    WriteResult & {
      climbs: { path: string; climb: Record<string, string | null> }[];
    }
  >;
  pageText(
    path: string,
    page: number,
  ): Promise<{
    note: string;
    title: string;
    page: number;
    text: string;
    chapterSummary: string | null;
    footnotes?: Record<string, string>;
  } | null>;
  markPage(
    path: string,
    page: number,
    start: number,
    end: number,
    op: MarkOp,
    base: string,
  ): Promise<PublicEdit>;
  setSummary(
    path: string,
    page: number | null,
    text: string,
    base?: string,
  ): Promise<PublicEdit>;
  planning(): Promise<Planning>;
  planningOverview(
    opts?: PlanningOverviewOptions,
  ): Promise<PlanningOverview | { error: string }>;
  planPeriod(
    input: PlanPeriodInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof planPeriod>>>;
  planDays(
    days: Record<string, DayInput>,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof planDays>>>;
  rollOver(
    period: string,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof rollOver>>>;
  updateTasks(
    updates: TaskUpdate[],
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof updateTasks>>>;
  addTasks(
    input: AddTasksInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof addTasks>>>;
  addHabits(
    input: AddHabitsInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof addHabits>>>;
  setFrontmatter(
    note: string,
    set: Record<string, FrontmatterValue>,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof setFrontmatter>>>;
  editNote(
    input: EditNoteInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof editNote>>>;
  createWorkstream(
    input: CreateWorkstreamInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReturnType<typeof createWorkstream>>>;
  reviewPeriod(
    period: string,
    today?: string,
  ): Promise<PeriodReview | { error: string }>;
  climb(note?: string): Promise<ConceptClimb[] | { error: string }>;
  rebuildClimb(
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ClimbWritePlan>>;
  addReadingNotes(
    input: ReadingNotesInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ReadingNotesPlan>>;
  writeStructure(
    input: StructureInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<StructurePlan>>;
  saveGuideline(
    input: GuidelineInput,
    execute: boolean,
  ): Promise<WriteOutcome<GuidelinePlan>>;
  extendConcept(
    input: ExtendConceptInput,
    execute: boolean,
    versions?: Versions,
  ): Promise<WriteOutcome<ExtendConceptPlan>>;
  listTopics(): Promise<TopicListing[]>;
  climbView(): Promise<ClimbView>;
  revealStructure(book: string): Promise<ReturnType<typeof revealStructure>>;
  saveSketch(
    target: string,
    png: Uint8Array,
    execute: boolean,
  ): Promise<SketchPlan & { executed: boolean }>;
  sketch(path: string): Promise<Uint8Array | null>;
  harvestWorkstream(
    project: string,
    workstream: string,
    packet: HarvestPacketInput | undefined,
    execute: boolean,
  ): Promise<HarvestResult>;
  plansView(span?: string, by?: string): Promise<PlansView | { error: string }>;
}
