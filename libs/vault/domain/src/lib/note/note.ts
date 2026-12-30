import { posix } from '@askesis/util-path';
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
  const rawRole: RawRole | null =
    frontmatter.raw_role === 'index' ||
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
  const concept = frontmatter.type === 'concept';
  return {
    path,
    title: titleOf(path, frontmatter, body),
    frontmatter,
    body,
    coachId,
    convertedFrom,
    rawRole,
    concept,
    pageRange,
    links: extractLinks(body),
    ...classify(path),
  };
}
