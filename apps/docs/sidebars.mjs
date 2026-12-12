import { ADR_DIR, GUIDE, adrFiles, adrId, packages } from './src/sources.mjs';

export default {
  docs: [
    'README',
    {
      type: 'category',
      label: 'Guide',
      collapsed: false,
      items: GUIDE.map((page) => `docs/guide/${page}`),
    },
    'docs/architecture',
    {
      type: 'category',
      label: 'Apps & libs',
      collapsed: false,
      items: packages().map((dir) => `${dir}/README`),
    },
    {
      type: 'category',
      label: 'Planning with an AI agent',
      collapsed: false,
      link: { type: 'doc', id: 'skills/README' },
      items: ['skills/planning/vault-planning/conventions'],
    },
    'CONTRIBUTING',
    {
      type: 'category',
      label: 'Decisions',
      collapsed: true,
      link: { type: 'doc', id: 'reasonry/README' },
      items: adrFiles().map((name) => `${ADR_DIR}/${adrId(name)}`),
    },
  ],
};
