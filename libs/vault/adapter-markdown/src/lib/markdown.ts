import matter from 'gray-matter';
import type { FrontmatterParser } from '@askesis/vault-domain';

export const parseMatter: FrontmatterParser = (content) => {
  const { data, content: body } = matter(content);
  return { data, content: body };
};
