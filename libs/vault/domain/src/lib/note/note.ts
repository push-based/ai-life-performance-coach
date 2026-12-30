import { posix } from '@askesis/util-path';
import {
  EXPRESSION_TYPE,
  isExpressionKind,
  isExpressionStatus,
  type ExpressionKind,
  type ExpressionStatus,
} from '../expression/expression.js';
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
  const expression = frontmatter.type === EXPRESSION_TYPE;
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
  const rawRole: RawRole | null = expression
    ? null
    : frontmatter.raw_role === 'index' ||
        frontmatter.raw_role === 'chapter' ||
        frontmatter.raw_role === 'course-index' ||
        frontmatter.raw_role === 'lesson'
      ? frontmatter.raw_role
      : frontmatter.type === 'course'
        ? 'course-index'
        : null;
  const range =
    rawRole === 'chapter' && typeof frontmatter.pages === 'string'
      ? frontmatter.pages.match(/^(\d+)-(\d+)$/)
      : null;
  const pageRange: [number, number] | null = range
    ? [Number(range[1]), Number(range[2])]
    : null;
  const concept = expression ? false : frontmatter.type === 'concept';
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
    pageRange,
    links: extractLinks(body),
    ...para,
    raw: expression ? false : para.raw,
  };
}
