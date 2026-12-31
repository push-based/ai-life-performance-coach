import { globSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPOSITORY = 'push-based/askesis';
export const BRANCH = 'main';
export const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

export const ADR_DIR = 'reasonry/source/initiatives/ai-coach/decisions';

export const INCLUDE = [
  'README.md',
  'docs/architecture.md',
  'CONTRIBUTING.md',
  'docs/guide/*.md',
  'apps/*/README.md',
  'libs/*/*/README.md',
  'skills/README.md',
  'skills/planning/vault-planning/conventions.md',
  'reasonry/README.md',
  `${ADR_DIR}/*.md`,
];

export const EXCLUDE = ['**/node_modules/**', 'docs/blog/**'];

export const GUIDE = [
  'setup',
  'first-session',
  'the-climb',
  'learning',
  'reading',
  'vault-view',
  'planning',
  'commands',
  'coaching-styles',
  'configuration',
  'privacy',
  'troubleshooting',
  'glossary',
];

const PACKAGE_ORDER = [
  'libs/askesis/domain',
  'libs/askesis/application',
  'libs/askesis/adapter-ollama',
  'libs/askesis/adapter-gemini',
  'libs/askesis/adapter-basal',
  'libs/askesis/adapter-vault-mcp',
  'libs/askesis/adapter-local-state',
  'apps/cli',
  'apps/askesis-mcp-server',
  'libs/shared/util-path',
  'libs/vault/domain',
  'libs/vault/application',
  'libs/vault/adapter-fs',
  'libs/vault/adapter-markdown',
  'libs/vault/adapter-search',
  'libs/vault/adapter-pdf',
  'libs/vault/adapter-view',
  'apps/vault-mcp-server',
  'apps/vault-view-server',
  'libs/vault-view/util',
  'libs/vault-view/data-access',
  'libs/vault-view/ui',
  'libs/vault-view/feat-graph',
  'libs/vault-view/feat-plans',
  'libs/vault-view/feat-climb',
  'libs/vault-view/feat-learning',
  'libs/vault-view/feat-reading',
  'apps/vault-view',
  'apps/docs',
];

export function siteFiles() {
  return new Set(
    globSync(INCLUDE, { cwd: repoRoot, exclude: EXCLUDE }).map(toPosix),
  );
}

export function searchDirs() {
  return [...new Set([...siteFiles()].map((file) => dirname(file)))]
    .filter((dir) => dir !== '.')
    .sort()
    .map((dir) => join(repoRoot, dir));
}

export function toPosix(path) {
  return path.split(sep).join('/');
}

export function repoRelative(absolutePath) {
  return toPosix(relative(repoRoot, absolutePath));
}

export function packages() {
  const found = [...siteFiles()]
    .filter((file) =>
      /^(apps\/[^/]+|libs\/[^/]+\/[^/]+)\/README\.md$/.test(file),
    )
    .map((file) => file.replace(/\/README\.md$/, ''));
  const rank = (name) => {
    const index = PACKAGE_ORDER.indexOf(name);
    return index === -1 ? PACKAGE_ORDER.length : index;
  };
  return found.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export function adrFiles() {
  return readdirSync(join(repoRoot, ADR_DIR))
    .filter((name) => /^DEC-AIC-\d{4}-.+\.md$/.test(name))
    .sort();
}

export function adrId(fileName) {
  const head = readFileSync(join(repoRoot, ADR_DIR, fileName), 'utf8');
  const match = head.match(/^id:\s*['"]?([^'"\s]+)/m);
  return match ? match[1] : fileName.replace(/\.md$/, '');
}

export function adrFileFor(id) {
  return adrFiles().find((name) => name.startsWith(`${id}-`));
}

export function adrsSucceededBy(id) {
  return adrFiles()
    .filter((name) => {
      const head = readFileSync(join(repoRoot, ADR_DIR, name), 'utf8');
      return head.match(/^succeeded_by:.*$/m)?.[0].includes(id);
    })
    .map(adrId);
}

export function pageFor(path, frontMatter) {
  if (path === 'README.md') {
    return {
      slug: '/',
      title: 'Getting started',
      sidebar_label: 'Getting started',
    };
  }
  if (path === 'CONTRIBUTING.md') {
    return { slug: '/contributing', sidebar_label: 'Contributing' };
  }
  const guide = path.match(/^docs\/guide\/(.+)\.md$/);
  if (guide) {
    return { slug: `/guide/${guide[1]}` };
  }
  if (path === 'docs/architecture.md') {
    return { slug: '/architecture', sidebar_label: 'Architecture' };
  }
  const app = path.match(/^apps\/([^/]+)\/README\.md$/);
  if (app) {
    return { slug: `/apps/${app[1]}`, sidebar_label: app[1] };
  }
  const lib = path.match(/^libs\/([^/]+)\/([^/]+)\/README\.md$/);
  if (lib) {
    return {
      slug: `/libs/${lib[1]}/${lib[2]}`,
      sidebar_label: `${lib[1]}/${lib[2]}`,
    };
  }
  if (path === 'skills/README.md') {
    return { slug: '/planning', sidebar_label: 'Planning skills' };
  }
  if (path === 'skills/planning/vault-planning/conventions.md') {
    return {
      slug: '/planning/conventions',
      sidebar_label: 'The planning model',
    };
  }
  if (path === 'reasonry/README.md') {
    return {
      slug: '/decisions',
      title: 'Decisions',
      sidebar_label: 'All decisions',
    };
  }
  const adr = path.startsWith(`${ADR_DIR}/`)
    ? path.match(/\/DEC-AIC-((\d{4})-.+)\.md$/)
    : null;
  if (adr) {
    const status = String(frontMatter.status ?? 'draft');
    return {
      slug: `/decisions/${adr[1]}`,
      sidebar_label: `${adr[2]} ${frontMatter.title ?? adr[1]}`,
      sidebar_class_name: `adr-status adr-status--${status}`,
    };
  }
  return {};
}
