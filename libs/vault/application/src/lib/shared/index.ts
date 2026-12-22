export { setFrontmatter, type FrontmatterValue } from './frontmatter.js';

export { safeName } from './names.js';

export { addToSection, type EditPlan, type NoteEdit } from './note-edits.js';

export {
  TEMPLATES_FOLDER,
  templatePath,
  GROUP_BY_FOLDER,
  GROUP_BY_FILE,
  EARLIER_DAYS_HEADING,
  TEMPLATES,
  hasOldPlanQueries,
  upgradePlanLayout,
  templateFor,
} from './plan-templates.js';

export {
  versionOf,
  versionsOf,
  normalizeVersionKey,
  normalizeVersions,
  staleNotes,
  executeWrites,
  type Digest,
  type NoteWrites,
} from './writes.js';
