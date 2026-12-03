import type { NoteStore } from '../ports/note-store.js';
import type { VaultViewGraph } from './view-graph.js';
import type { RecordPlan, RecordSessionInput } from '../record/index.js';
import type {
  ArchiveOptions,
  FilingPlan,
  InitOptions,
} from '../filing/index.js';
import type {
  ConvertOptions,
  ConvertPlan,
  PdfReader,
  RawItem,
} from '../convert/index.js';
import type { ConceptInput, ConceptPlan } from '../concept/index.js';
import type { BookProgress, MarkOp, WritePlan } from '../distill/index.js';
import type {
  NoteHit,
  NoteSearchOptions,
  PassageHit,
  PassageSearchOptions,
  SearchRanker,
} from '../search/search.js';
import type { MarkedPassage } from '../concept/marked-passages.js';
import type {
  DayInput,
  Digest,
  PlanPeriodInput,
  planDays,
  planPeriod,
} from '../plans/index.js';
import type {
  AddHabitsInput,
  AddTasksInput,
  CreateWorkstreamInput,
  EditNoteInput,
  FrontmatterValue,
  TaskUpdate,
  addHabits,
  addTasks,
  createWorkstream,
  editNote,
  setFrontmatter,
  updateTasks,
} from '../note-edits/index.js';
import type { rollOver } from '../plans/rollover.js';
import type {
  PlanningOverview,
  PlanningOverviewOptions,
} from '../plans/overview.js';
import type { PeriodReview } from '../plans/review.js';
import type { HarvestPlan, PacketInput } from '../harvest/harvest.js';
import type { PlansView } from '../plans/plans-view.js';
import type { ConceptClimb } from '../climb/index.js';
import type {
  ClimbView,
  ClimbWritePlan,
  ExtendConceptInput,
  ExtendConceptPlan,
  GuidelineInput,
  GuidelinePlan,
  ReadingNotesInput,
  ReadingNotesPlan,
  SketchPlan,
  StructureInput,
  StructurePlan,
  TopicListing,
  revealStructure,
} from '../climb-writes/index.js';
import type {
  FrontmatterParser,
  InvalidSession,
  NoteHistory,
  Planning,
  SessionRecord,
  Tier2Payload,
  VaultNote,
} from '@ai-coach/vault-domain';

export interface VaultDeps {
  store: NoteStore;
  frontmatter: FrontmatterParser;
  readPdf: PdfReader;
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
  capture(title: string, body: string, execute: boolean): Promise<FilingResult>;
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
  ): Promise<Omit<ConvertPlan, 'writes'> & { executed: boolean }>;
  findPassages(
    query: string,
    opts?: PassageSearchOptions,
  ): Promise<PassageHit[]>;
  createConcept(
    input: ConceptInput,
    execute: boolean,
  ): Promise<Omit<ConceptPlan, 'content'> & { executed: boolean }>;
  readingProgress(): Promise<BookProgress[]>;
  markedPassages(target: string): Promise<MarkedPassage[] | null>;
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
  ): Promise<WriteResult>;
  pageText(
    path: string,
    page: number,
  ): Promise<{
    note: string;
    title: string;
    page: number;
    text: string;
    chapterSummary: string | null;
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
    packets: PacketInput[] | undefined,
    execute: boolean,
  ): Promise<HarvestResult>;
  plansView(span?: string, by?: string): Promise<PlansView | { error: string }>;
}
