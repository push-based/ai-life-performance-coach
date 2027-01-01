import { posix } from '@askesis/util-path';
import {
  EXPRESSION_TYPE,
  isExpressionKind,
  isExpressionStatus,
  type ExpressionKind,
  type ExpressionStatus,
} from '../expression/expression.js';
import {
  AREA_PROFILE_TYPE,
  courseMetaOf,
  SKILL_TYPE,
  type CourseStatus,
} from '../learning/learning.js';
import {
  hasPersonalNote as bodyHasPersonalNote,
  isSlideStatus,
  parseSlideOrder,
  SLIDE_TYPE,
  type SlideStatus,
} from '../presentation/presentation.js';
import { READING_ITEM_TYPE } from '../reading-library/reading-library.js';
import { extractLinks, type RawLink } from './links.js';
import { extractBody, type FrontmatterParser, parseFrontmatter } from './md.js';
import { classify, type ParaLocation } from './para.js';

export type RawRole = 'index' | 'chapter' | 'course-index' | 'lesson';

export interface VaultNote extends ParaLocation {
  path: string;
  title: string;

  frontmatter: Record<string, unknown>;
  body: string;

  coachId: string | null;

  convertedFrom: string | null;

  rawRole: RawRole | null;

  concept: boolean;

  expression: boolean;
  expressionKind: ExpressionKind | null;
  expressionStatus: ExpressionStatus | null;
  expressionUrl: string | null;
  repoPath: string | null;
  publishedOn: string | null;

  slide: boolean;
  slideStatus: SlideStatus | null;
  slideOrder: number | null;
  slidePhase: string | null;
  slideOf: string | null;
  hasPersonalNote: boolean;

  areaProfile: boolean;
  skill: boolean;
  readingItem: boolean;
  courseStatus: CourseStatus | null;
  coursePlatform: string | null;
  courseUrl: string | null;
  courseTargetPeriod: string | null;
  courseEstimatedHours: number | null;

  pageRange: [number, number] | null;
  links: RawLink[];
}

function titleOf(
  path: string,
  fm: Record<string, unknown>,
  body: string,
): string {
  if (typeof fm.title === 'string' && fm.title.trim()) return fm.title.trim();
  const h1 = body.match(/^#\s+(.+?)\s*#*\s*$/m);
  if (h1) return h1[1];
  return posix.basename(path, '.md');
}

export function noteFromContent(
  path: string,
  content: string,
  parse: FrontmatterParser,
): VaultNote {
  const frontmatter = (parseFrontmatter(content, parse) ?? {}) as Record<
    string,
    unknown
  >;
  const body = Object.keys(frontmatter).length
    ? extractBody(content, parse)
    : content;
  const coachId =
    typeof frontmatter.askesis_id === 'string' ? frontmatter.askesis_id : null;
  const convertedFrom =
    typeof frontmatter.converted_from === 'string'
      ? frontmatter.converted_from
      : null;
  const areaProfile = frontmatter.type === AREA_PROFILE_TYPE;
  const skill = areaProfile ? false : frontmatter.type === SKILL_TYPE;
  const readingItem =
    areaProfile || skill ? false : frontmatter.type === READING_ITEM_TYPE;
  const slide =
    areaProfile || skill || readingItem
      ? false
      : frontmatter.type === SLIDE_TYPE;
  const slideStatus: SlideStatus | null = slide
    ? isSlideStatus(frontmatter.status)
      ? frontmatter.status
      : 'idea'
    : null;
  const parsedOrder = slide ? parseSlideOrder(frontmatter.order) : null;
  const slideOrder: number | null =
    slide && typeof parsedOrder === 'number' ? parsedOrder : null;
  const slidePhase: string | null =
    slide && typeof frontmatter.phase === 'string' && frontmatter.phase.trim()
      ? frontmatter.phase.trim()
      : null;
  const rawSlideOf =
    frontmatter.slide_of !== undefined
      ? frontmatter.slide_of
      : frontmatter.presentation;
  const slideOf: string | null =
    slide && typeof rawSlideOf === 'string' && rawSlideOf.trim()
      ? rawSlideOf.trim()
      : null;
  const hasPersonalNote = slide ? bodyHasPersonalNote(body) : false;
  const expression =
    areaProfile || skill || readingItem || slide
      ? false
      : frontmatter.type === EXPRESSION_TYPE;
  const expressionKind: ExpressionKind | null =
    expression && isExpressionKind(frontmatter.expression_kind)
      ? frontmatter.expression_kind
      : null;
  const expressionStatus: ExpressionStatus | null = expression
    ? isExpressionStatus(frontmatter.status)
      ? frontmatter.status
      : 'draft'
    : null;
  const expressionUrl =
    expression && typeof frontmatter.url === 'string' && frontmatter.url.trim()
      ? frontmatter.url.trim()
      : null;
  const repoPath =
    expression &&
    typeof frontmatter.repo_path === 'string' &&
    frontmatter.repo_path.trim()
      ? frontmatter.repo_path.trim()
      : null;
  const publishedOn =
    expression &&
    typeof frontmatter.published_on === 'string' &&
    frontmatter.published_on.trim()
      ? frontmatter.published_on.trim()
      : null;
  const rawRole: RawRole | null =
    expression || slide || areaProfile || skill || readingItem
      ? null
      : frontmatter.raw_role === 'index' ||
          frontmatter.raw_role === 'chapter' ||
          frontmatter.raw_role === 'course-index' ||
          frontmatter.raw_role === 'lesson'
        ? frontmatter.raw_role
        : frontmatter.type === 'course'
          ? 'course-index'
          : null;
  const courseMeta =
    rawRole === 'course-index' ? courseMetaOf({ frontmatter })?.fields : null;
  const range =
    rawRole === 'chapter' && typeof frontmatter.pages === 'string'
      ? frontmatter.pages.match(/^(\d+)-(\d+)$/)
      : null;
  const pageRange: [number, number] | null = range
    ? [Number(range[1]), Number(range[2])]
    : null;
  const concept =
    expression || slide || areaProfile || skill || readingItem
      ? false
      : frontmatter.type === 'concept';
  const para = classify(path);
  return {
    path,
    title: titleOf(path, frontmatter, body),
    frontmatter,
    body,
    coachId,
    convertedFrom,
    rawRole,
    concept,
    expression,
    expressionKind,
    expressionStatus,
    expressionUrl,
    repoPath,
    publishedOn,
    slide,
    slideStatus,
    slideOrder,
    slidePhase,
    slideOf,
    hasPersonalNote,
    areaProfile,
    skill,
    readingItem,
    courseStatus: courseMeta?.status ?? null,
    coursePlatform: courseMeta?.platform ?? null,
    courseUrl: courseMeta?.url ?? null,
    courseTargetPeriod: courseMeta?.targetPeriod ?? null,
    courseEstimatedHours: courseMeta?.estimatedHours ?? null,
    pageRange,
    links: extractLinks(body),
    ...para,
    raw:
      expression || slide || areaProfile || skill || readingItem
        ? false
        : para.raw,
  };
}
