import type { ToolDef } from './tool-types.js';
import type { Vault } from '@askesis/vault-application';

import { listNotesTool } from './notes/list-notes.js';
import {
  listExpressionsTool,
  createExpressionTool,
} from './notes/expressions.js';
import {
  listPresentationsTool,
  createPresentationTool,
  upsertSlideTool,
  exportPresentationSlidesTool,
} from './notes/presentations.js';
import { readNoteTool } from './notes/read-note.js';
import { searchNotesTool } from './notes/search-notes.js';
import { vaultGraphTool } from './notes/vault-graph.js';
import {
  initVaultTool,
  captureTool,
  fileNoteTool,
  archiveProjectTool,
} from './notes/filing.js';
import {
  setFrontmatterTool,
  editNoteTool,
  createWorkstreamTool,
} from './notes/note-edits.js';
import { listRawTool, convertRawTool } from './reading/raw.js';
import {
  listInboxImagesTool,
  readInboxImageTool,
  archiveHandwrittenNoteTool,
} from './reading/handwritten.js';
import {
  readingProgressTool,
  markReadTool,
  writeSummaryTool,
  checkReadingIntegrityTool,
} from './reading/reading.js';
import {
  findPassagesTool,
  markedPassagesTool,
  createConceptTool,
} from './reading/concepts.js';
import { extendConceptTool } from './reading/extend-concept.js';
import { dueForReviewTool } from './climb/due-for-review.js';
import { tier2PayloadTool } from './climb/tier2-payload.js';
import { recordSessionTool } from './climb/record-session.js';
import {
  climbTool,
  rebuildClimbTool,
  addReadingNotesTool,
  saveGuidelineTool,
} from './climb/climb.js';
import { writeStructureTool, listTopicsTool } from './climb/structures.js';
import { planningOverviewTool } from './planning/overview.js';
import { planPeriodTool, planDaysTool } from './planning/plans.js';
import {
  updateTaskTool,
  addTasksTool,
  addHabitsTool,
} from './planning/tasks.js';
import { rollOverTool, reviewPeriodTool } from './planning/period-review.js';
import { harvestWorkstreamTool } from './planning/harvest.js';
import {
  getAreaProfileTool,
  ingestCourseTool,
  listCoursesTool,
  listSkillsTool,
  upsertAreaProfileTool,
  upsertCourseTool,
  upsertSkillTool,
} from './learning/learning.js';
import {
  importReadingTool,
  listReadingTool,
  readingAnalyticsTool,
  upsertReadingTool,
} from './reading-library/reading-library.js';

export function createVaultTools(vault: Vault): ToolDef[] {
  return [
    listNotesTool(vault),
    listExpressionsTool(vault),
    createExpressionTool(vault),
    listPresentationsTool(vault),
    createPresentationTool(vault),
    upsertSlideTool(vault),
    exportPresentationSlidesTool(vault),
    readNoteTool(vault),
    searchNotesTool(vault),
    vaultGraphTool(vault),
    dueForReviewTool(vault),
    tier2PayloadTool(vault),
    recordSessionTool(vault),
    initVaultTool(vault),
    captureTool(vault),
    fileNoteTool(vault),
    archiveProjectTool(vault),
    listRawTool(vault),
    convertRawTool(vault),
    listInboxImagesTool(vault),
    readInboxImageTool(vault),
    archiveHandwrittenNoteTool(vault),
    findPassagesTool(vault),
    markedPassagesTool(vault),
    createConceptTool(vault),
    extendConceptTool(vault),
    readingProgressTool(vault),
    checkReadingIntegrityTool(vault),
    markReadTool(vault),
    writeSummaryTool(vault),
    addReadingNotesTool(vault),
    writeStructureTool(vault),
    listTopicsTool(vault),
    climbTool(vault),
    rebuildClimbTool(vault),
    saveGuidelineTool(vault),
    planningOverviewTool(vault),
    planPeriodTool(vault),
    planDaysTool(vault),
    addTasksTool(vault),
    addHabitsTool(vault),
    updateTaskTool(vault),
    setFrontmatterTool(vault),
    editNoteTool(vault),
    createWorkstreamTool(vault),
    rollOverTool(vault),
    reviewPeriodTool(vault),
    harvestWorkstreamTool(vault),
    getAreaProfileTool(vault),
    upsertAreaProfileTool(vault),
    listSkillsTool(vault),
    upsertSkillTool(vault),
    listCoursesTool(vault),
    upsertCourseTool(vault),
    ingestCourseTool(vault),
    listReadingTool(vault),
    upsertReadingTool(vault),
    importReadingTool(vault),
    readingAnalyticsTool(vault),
  ];
}
