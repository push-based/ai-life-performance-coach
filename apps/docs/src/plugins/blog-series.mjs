import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { repoRoot } from '../sources.mjs';

const CATEGORY_META = [
  {
    id: 'feature-series',
    label: 'Feature Series',
    description:
      'Deep dives into specific ai-coach capabilities and the mental models behind them.',
  },
  {
    id: 'beginner-guides',
    label: 'Beginner Guides',
    description:
      'Curated, sequential starting paths for getting the most out of ai-coach.',
  },
];

const DATE_SLUG = /^(\d{4})-(\d{2})-(\d{2})-(.+)$/;

function stripQuotes(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseFrontMatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, body: raw };
  }
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const entry = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!entry) continue;
    const key = entry[1];
    const value = entry[2].trim();
    if (value === '') continue;
    if (value === 'true') {
      data[key] = true;
    } else if (value === 'false') {
      data[key] = false;
    } else if (/^-?\d+(\.\d+)?$/.test(value)) {
      data[key] = Number(value);
    } else {
      data[key] = stripQuotes(value);
    }
  }
  return { data, body: match[2] };
}

function headingFrom(body) {
  const match = body.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : '';
}

function listMarkdownFiles(dir, root = dir) {
  if (!existsSync(dir)) return [];
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listMarkdownFiles(full, root));
    } else if (/\.mdx?$/.test(entry.name) && entry.name !== 'README.md') {
      results.push({
        full,
        rel: relative(root, full).split(sep).join('/'),
      });
    }
  }
  return results;
}

function postPermalink(relPath, frontMatter) {
  if (typeof frontMatter.slug === 'string' && frontMatter.slug.trim() !== '') {
    const clean = frontMatter.slug.trim().replace(/^\/+|\/+$/g, '');
    return `/blog/${clean}`;
  }
  const stem = relPath.replace(/\/index\.mdx?$/, '').replace(/\.mdx?$/, '');
  const baseName = stem.split('/').pop() ?? stem;
  const dated = baseName.match(DATE_SLUG);
  if (dated) {
    return `/blog/${dated[1]}/${dated[2]}/${dated[3]}/${dated[4]}`;
  }
  return `/blog/${stem}`;
}

function postDate(relPath, frontMatter) {
  if (typeof frontMatter.date === 'string' && frontMatter.date.trim() !== '') {
    return frontMatter.date.trim().slice(0, 10);
  }
  const stem = relPath.replace(/\/index\.mdx?$/, '').replace(/\.mdx?$/, '');
  const baseName = stem.split('/').pop() ?? stem;
  const dated = baseName.match(DATE_SLUG);
  return dated ? `${dated[1]}-${dated[2]}-${dated[3]}` : '';
}

export function loadBlogSeriesData(blogDir) {
  const seriesPath = join(blogDir, 'series.json');
  const catalog = existsSync(seriesPath)
    ? JSON.parse(readFileSync(seriesPath, 'utf8'))
    : [];

  const seriesMap = new Map();
  for (const item of catalog) {
    seriesMap.set(item.id, {
      ...item,
      posts: [],
    });
  }

  for (const file of listMarkdownFiles(blogDir)) {
    const raw = readFileSync(file.full, 'utf8');
    const { data, body } = parseFrontMatter(raw);
    if (data.draft === true || !data.series) continue;
    const seriesId = String(data.series);
    const target = seriesMap.get(seriesId);
    if (!target) {
      throw new Error(
        `Blog post "${file.rel}" references unknown series "${seriesId}" not listed in docs/blog/series.json.`,
      );
    }
    const order =
      typeof data.series_order === 'number'
        ? data.series_order
        : Number.MAX_SAFE_INTEGER;
    const title = String(data.title || headingFrom(body) || file.rel);
    target.posts.push({
      title,
      description: String(data.description || ''),
      permalink: postPermalink(file.rel, data),
      date: postDate(file.rel, data),
      order,
    });
  }

  const byRoute = {};
  const categoryLabels = new Map(CATEGORY_META.map((c) => [c.id, c.label]));

  for (const series of seriesMap.values()) {
    series.posts.sort(
      (a, b) =>
        a.order - b.order ||
        a.date.localeCompare(b.date) ||
        a.title.localeCompare(b.title),
    );
    const total = series.posts.length;
    series.posts = series.posts.map((post, index) => ({
      title: post.title,
      description: post.description,
      permalink: post.permalink,
      date: post.date,
      part: index + 1,
    }));

    for (let index = 0; index < series.posts.length; index += 1) {
      const current = series.posts[index];
      const previous = index > 0 ? series.posts[index - 1] : null;
      const next = index + 1 < total ? series.posts[index + 1] : null;
      byRoute[current.permalink] = {
        seriesId: series.id,
        seriesTitle: series.title,
        seriesDescription: series.description,
        categoryId: series.category,
        categoryLabel: categoryLabels.get(series.category) ?? series.category,
        part: current.part,
        total,
        posts: series.posts.map(({ title, permalink, part, date }) => ({
          title,
          permalink,
          part,
          date,
        })),
        previous: previous
          ? {
              title: previous.title,
              permalink: previous.permalink,
              part: previous.part,
            }
          : null,
        next: next
          ? { title: next.title, permalink: next.permalink, part: next.part }
          : null,
      };
    }
  }

  const categories = CATEGORY_META.map((category) => ({
    ...category,
    series: [...seriesMap.values()].filter(
      (item) => item.category === category.id,
    ),
  }));

  return { categories, byRoute };
}

export default function blogSeriesPlugin() {
  const blogDir = join(repoRoot, 'docs/blog');
  return {
    name: 'blog-series',
    getPathsToWatch() {
      return [join(blogDir, 'series.json'), join(blogDir, '**/*.md')];
    },
    loadContent() {
      return loadBlogSeriesData(blogDir);
    },
    contentLoaded({ content, actions }) {
      actions.setGlobalData(content);
    },
    configureWebpack(config) {
      for (const rule of config.module?.rules ?? []) {
        if (
          rule &&
          typeof rule === 'object' &&
          Array.isArray(rule.include) &&
          rule.include.includes(repoRoot)
        ) {
          const existing = rule.exclude
            ? Array.isArray(rule.exclude)
              ? rule.exclude
              : [rule.exclude]
            : [];
          rule.exclude = [...existing, blogDir];
        }
      }
      return {};
    },
  };
}
