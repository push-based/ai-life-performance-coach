import { z } from 'zod';
import type { Vault } from '@askesis/vault-application';
import {
  COURSE_STATUSES,
  COURSES_RAW_FOLDER,
  LEARNING_SKILLS_FOLDER,
  LESSON_STATUSES,
  SKILL_LEVELS,
  SKILL_STATUSES,
} from '@askesis/vault-domain';
import { defineTool, type ToolDef } from '../tool-types.js';
import { json } from '../shared/json.js';
import {
  executeFlag,
  READ_ONLY,
  VERSIONS,
  WRITES,
  writeOutcome,
} from '../shared/schemas.js';

const TRANSCRIPT_FORMATS = ['srt', 'vtt', 'txt', 'md'] as const;

export function getAreaProfileTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'get_area_profile',
    description:
      'Read a private vault-backed Area profile note (2.Areas/<Area>/Profile.md, type: area-profile) containing weekly capacity, focus horizon, priorities, preferences, and preferred platforms. Defaults to the Learning area.',
    annotations: READ_ONLY,
    schema: {
      area: z
        .string()
        .min(1)
        .optional()
        .describe('PARA Area name (default: "Learning")'),
    },
    handler: async ({ area }) => json(await vault.getAreaProfile(area)),
  });
}

export function upsertAreaProfileTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'upsert_area_profile',
    description:
      'Create or update a private Area profile note at 2.Areas/<Area>/Profile.md (type: area-profile). Previews by default and returns versions; pass execute: true with versions to write.',
    annotations: WRITES,
    schema: {
      area: z.string().min(1).describe('PARA Area name (e.g. "Learning")'),
      weekly_capacity_hours: z
        .number()
        .min(0)
        .nullable()
        .optional()
        .describe('Weekly hours available for this area'),
      focus_horizon: z
        .string()
        .nullable()
        .optional()
        .describe('Target focus period (e.g. "2026-Q4")'),
      priorities: z
        .array(z.string().min(1))
        .optional()
        .describe('Ordered focus tracks or priority topics'),
      preferences: z
        .array(z.string().min(1))
        .optional()
        .describe('Personal learning or workflow preferences'),
      preferred_platforms: z
        .array(z.string().min(1))
        .optional()
        .describe('Preferred course or learning platforms'),
      body: z
        .string()
        .optional()
        .describe('Optional Markdown body notes for the profile'),
      execute: executeFlag('Write the area profile (default: preview only)'),
      versions: VERSIONS,
    },
    handler: async (args) => {
      const { execute, versions, ...rest } = args;
      return writeOutcome(
        'upsert_area_profile',
        await vault.upsertAreaProfile(rest, execute === true, versions),
      );
    },
  });
}

export function listSkillsTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'list_skills',
    description: `List explicit Skill notes (type: skill under ${LEARNING_SKILLS_FOLDER}) with automatically derived mastery scores and levels (from linked Courses, Concepts, and Climb states), prerequisites (depends_on), unlocks, and Course -> Concept -> Expression lineage.`,
    annotations: READ_ONLY,
    schema: {},
    handler: async () => json(await vault.listSkills()),
  });
}

export function upsertSkillTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'upsert_skill',
    description: `Create or update an explicit Skill note (type: skill) under ${LEARNING_SKILLS_FOLDER}/<Title>.md. Validates target_level and depends_on prerequisite skill links. Previews by default and returns versions; pass execute: true with versions to write.`,
    annotations: WRITES,
    schema: {
      title: z.string().min(1).describe('Skill title'),
      track: z
        .string()
        .min(1)
        .optional()
        .describe('Skill track or category (default: "General")'),
      target_level: z
        .enum(SKILL_LEVELS)
        .optional()
        .describe(
          'Target mastery level: awareness, foundational, proficient, advanced, or mastery',
        ),
      status: z
        .enum(SKILL_STATUSES)
        .optional()
        .describe('Skill lifecycle status: planned, active, paused, achieved'),
      depends_on: z
        .array(z.string().min(1))
        .optional()
        .describe('Vault-relative paths or titles of prerequisite skill notes'),
      body: z
        .string()
        .optional()
        .describe('Optional Markdown body notes for the skill'),
      execute: executeFlag('Write the skill note (default: preview only)'),
      versions: VERSIONS,
    },
    handler: async (args) => {
      const { execute, versions, ...rest } = args;
      return writeOutcome(
        'upsert_skill',
        await vault.upsertSkill(rest, execute === true, versions),
      );
    },
  });
}

export function listCoursesTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'list_courses',
    description:
      'List online courses in the Course Roadmap (type: course / raw_role: course-index) with lesson counts, completion progress, linked skills, distilled concepts, and derived expressions. Filterable by status, skill, or platform.',
    annotations: READ_ONLY,
    schema: {
      status: z
        .enum(COURSE_STATUSES)
        .optional()
        .describe(
          'Filter by course status: planned, active, completed, paused',
        ),
      skill: z
        .string()
        .min(1)
        .optional()
        .describe('Filter by linked skill path or title'),
      platform: z
        .string()
        .min(1)
        .optional()
        .describe('Filter by course platform name'),
    },
    handler: async (filter) => json(await vault.listCourses(filter)),
  });
}

export function upsertCourseTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'upsert_course',
    description: `Create or update a Course Roadmap index note (${COURSES_RAW_FOLDER}/<Title>/index.md, type: course, raw_role: course-index). Validates status and linked skill notes. Previews by default and returns versions; pass execute: true with versions to write.`,
    annotations: WRITES,
    schema: {
      title: z.string().min(1).describe('Course title'),
      status: z
        .enum(COURSE_STATUSES)
        .optional()
        .describe(
          'Course status: planned (default), active, completed, paused',
        ),
      platform: z.string().optional().describe('Course platform name'),
      url: z.string().optional().describe('Course landing page URL'),
      target_period: z
        .string()
        .optional()
        .describe('Target period (e.g. "2026-Q4", "2026-11")'),
      estimated_hours: z
        .number()
        .min(0)
        .nullable()
        .optional()
        .describe('Estimated total study hours'),
      skills: z
        .array(z.string().min(1))
        .optional()
        .describe('Vault-relative paths or titles of linked skill notes'),
      body: z.string().optional().describe('Optional course overview notes'),
      folder: z
        .string()
        .optional()
        .describe(
          `Optional vault-relative folder (default: ${COURSES_RAW_FOLDER}/<Title>)`,
        ),
      execute: executeFlag(
        'Write the course index note (default: preview only)',
      ),
      versions: VERSIONS,
    },
    handler: async (args) => {
      const { execute, versions, ...rest } = args;
      return writeOutcome(
        'upsert_course',
        await vault.upsertCourse(rest, execute === true, versions),
      );
    },
  });
}

export function ingestCourseTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'ingest_course',
    description: `Strictly offline transcript ingestion for online courses. Accepts local vault-relative transcript paths (.srt, .vtt, .txt, .md) or inline transcript text, strips timestamps/tags/duplicate rolling captions, and previews writing ${COURSES_RAW_FOLDER}/<Course>/index.md and ordered lesson notes (01-<slug>.md, raw_role: lesson). Previews by default and returns versions; pass execute: true with versions to write.`,
    annotations: WRITES,
    schema: {
      course: z.string().min(1).describe('Course title'),
      lessons: z
        .array(
          z.object({
            title: z.string().min(1).describe('Lesson title'),
            content: z
              .string()
              .optional()
              .describe(
                'Inline raw transcript text (.srt, .vtt, .txt, or .md)',
              ),
            source_path: z
              .string()
              .min(1)
              .optional()
              .describe(
                'Vault-relative path to a local transcript file (e.g. 0.Inbox/01-intro.srt)',
              ),
            format: z
              .enum(TRANSCRIPT_FORMATS)
              .optional()
              .describe(
                'Optional explicit transcript format: srt, vtt, txt, md',
              ),
            status: z
              .enum(LESSON_STATUSES)
              .optional()
              .describe('Optional lesson status (default: todo)'),
          }),
        )
        .min(1)
        .describe('Ordered list of lessons to ingest'),
      status: z
        .enum(COURSE_STATUSES)
        .optional()
        .describe('Course status (default: active)'),
      platform: z.string().optional().describe('Course platform name'),
      url: z.string().optional().describe('Course URL'),
      target_period: z.string().optional().describe('Target study period'),
      estimated_hours: z
        .number()
        .min(0)
        .nullable()
        .optional()
        .describe('Estimated total study hours'),
      skills: z
        .array(z.string().min(1))
        .optional()
        .describe('Linked skill paths or titles'),
      folder: z
        .string()
        .optional()
        .describe(
          `Optional vault-relative folder (default: ${COURSES_RAW_FOLDER}/<Course>)`,
        ),
      overwrite: z
        .boolean()
        .optional()
        .describe('Set true to update existing lesson notes (default: false)'),
      execute: executeFlag(
        'Write course and lesson notes (default: preview only)',
      ),
      versions: VERSIONS,
    },
    handler: async (args) => {
      const { execute, versions, ...rest } = args;
      return writeOutcome(
        'ingest_course',
        await vault.ingestCourse(rest, execute === true, versions),
      );
    },
  });
}
