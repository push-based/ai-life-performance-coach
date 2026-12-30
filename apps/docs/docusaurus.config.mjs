import { join } from 'node:path';
import { themes } from 'prism-react-renderer';
import blogSeriesPlugin from './src/plugins/blog-series.mjs';
import adrStatus from './src/remark/adr-status.mjs';
import obsidianCallouts from './src/remark/obsidian-callouts.mjs';
import repoLinks from './src/remark/repo-links.mjs';
import {
  BRANCH,
  EXCLUDE,
  INCLUDE,
  REPOSITORY,
  pageFor,
  repoRelative,
  repoRoot,
  searchDirs,
} from './src/sources.mjs';

const [owner, project] = REPOSITORY.split('/');
const github = `https://github.com/${REPOSITORY}`;

export default {
  title: 'Askesis',
  tagline:
    'Deliberate mental training that holds you to your goals and makes what you read stick, inside your Obsidian vault.',
  favicon: 'img/favicon.svg',
  url: `https://${owner}.github.io`,
  baseUrl: `/${project}/`,
  organizationName: owner,
  projectName: project,
  trailingSlash: false,
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  onDuplicateRoutes: 'throw',
  i18n: { defaultLocale: 'en', locales: ['en'] },
  markdown: {
    format: 'detect',
    hooks: { onBrokenMarkdownLinks: 'throw' },
    parseFrontMatter: async (params) => {
      const result = await params.defaultParseFrontMatter(params);
      const page = pageFor(repoRelative(params.filePath), result.frontMatter);
      return { ...result, frontMatter: { ...result.frontMatter, ...page } };
    },
  },
  presets: [
    [
      'classic',
      {
        docs: {
          path: repoRoot,
          include: INCLUDE,
          exclude: EXCLUDE,
          routeBasePath: '/',
          sidebarPath: './sidebars.mjs',
          editUrl: ({ docPath }) => `${github}/edit/${BRANCH}/${docPath}`,
          beforeDefaultRemarkPlugins: [obsidianCallouts, repoLinks, adrStatus],
        },
        blog: {
          path: join(repoRoot, 'docs/blog'),
          routeBasePath: 'blog',
          blogTitle: 'Askesis Blog',
          blogDescription:
            'Deep dives, mental models, and curated series behind Askesis.',
          showReadingTime: true,
          postsPerPage: 10,
          blogSidebarTitle: 'Recent posts',
          blogSidebarCount: 'ALL',
          editUrl: ({ blogPath }) =>
            `${github}/edit/${BRANCH}/docs/blog/${blogPath}`,
          beforeDefaultRemarkPlugins: [obsidianCallouts, repoLinks],
        },
        pages: false,
        theme: { customCss: './src/css/custom.css' },
      },
    ],
  ],
  plugins: [blogSeriesPlugin],
  themes: [
    [
      '@easyops-cn/docusaurus-search-local',
      {
        hashed: true,
        indexBlog: true,
        indexPages: false,
        docsRouteBasePath: '/',
        blogRouteBasePath: '/blog',
        docsDir: searchDirs(),
        blogDir: join(repoRoot, 'docs/blog'),
        language: ['en'],
        highlightSearchTermsOnTargetPage: true,
        explicitSearchResultPath: true,
        searchResultLimits: 10,
      },
    ],
  ],
  themeConfig: {
    image: 'img/social-preview.png',
    colorMode: { respectPrefersColorScheme: true },
    navbar: {
      title: 'Askesis',
      logo: { alt: 'Askesis', src: 'img/favicon.svg' },
      items: [
        {
          to: '/',
          label: 'Getting started',
          position: 'left',
          activeBaseRegex: '^/[^/]*/?$',
        },
        {
          to: '/guide/setup',
          label: 'Guide',
          position: 'left',
          activeBaseRegex: '/guide/',
        },
        { to: '/architecture', label: 'Architecture', position: 'left' },
        { to: '/planning', label: 'Planning', position: 'left' },
        { to: '/blog', label: 'Blog', position: 'left' },
        { to: '/decisions', label: 'Decisions', position: 'left' },
        { href: github, label: 'GitHub', position: 'right' },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Docs',
          items: [
            { label: 'Getting started', to: '/' },
            { label: 'Setup', to: '/guide/setup' },
            { label: 'Configuration', to: '/guide/configuration' },
            { label: 'Architecture', to: '/architecture' },
            { label: 'Planning with an AI agent', to: '/planning' },
            { label: 'Blog', to: '/blog' },
            { label: 'Decisions', to: '/decisions' },
          ],
        },
        {
          title: 'Source',
          items: [
            { label: 'GitHub', href: github },
            { label: 'Contributing', to: '/contributing' },
            {
              label: 'License (MIT)',
              href: `${github}/blob/${BRANCH}/LICENSE`,
            },
          ],
        },
      ],
      copyright: 'Every page is built from the Markdown in the repository.',
    },
    prism: {
      theme: themes.github,
      darkTheme: themes.dracula,
      additionalLanguages: ['bash', 'json'],
    },
  },
};
