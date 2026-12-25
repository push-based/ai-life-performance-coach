export { READING_NOTES_TYPE, chaptersOf } from './book-concepts.js';

export {
  checkReadingIntegrity,
  type ReadingIntegrityKind,
  type ReadingIntegrityIssue,
  type ReadingIntegrityReport,
} from './integrity.js';

export {
  passageLines,
  fromNoteLine,
  conceptListLines,
  passagesLines,
  renderConcept,
  type ConceptInput,
} from './concept-render.js';

export {
  callout,
  chapterFootnotesOf,
  pageSection,
  parseMarks,
  applyMark,
  editPageContent,
  setChapterSummary,
  setPageSummary,
  type Section,
  type MarkOp,
  type MarkChar,
  type MarkLine,
  type EditResult,
} from './marks.js';

export {
  CONCEPT_TYPE,
  CONCEPTS_FOLDER,
  MAX_ASSERTIONS,
  MAX_BUZZWORDS,
  MAX_PASSAGES,
  MIN_QUOTE_CHARS,
  fold,
  locateQuote,
  checkPassages,
  conceptOf,
  type Passage,
  type PassageCheck,
  type ConceptFields,
} from './passages.js';

export {
  RAW_ROOT,
  RAW_PDF,
  RAW_TEXT,
  RAW_CHAPTERS,
  RAW_ASSETS,
} from './raw-paths.js';

export {
  READ_KEY,
  READING_STAGES,
  withoutSummaries,
  summaryOf,
  chapterSummaryOf,
  chapterProgress,
  sourceOf,
  citations,
  bookProgress,
  type ReadingStage,
  type PageMark,
  type PageProgress,
  type ChapterState,
  type ChapterProgress,
  type BookProgress,
  type Citations,
} from './reading-progress.js';
