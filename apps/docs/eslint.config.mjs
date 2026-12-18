import baseConfig from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    ignores: ['build', '.docusaurus'],
  },
  {
    files: ['src/**/*.jsx', 'src/**/*.tsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          banTransitiveDependencies: true,
          allow: ['^@docusaurus/', '^@theme/'],
          depConstraints: [
            {
              sourceTag: 'scope:docs',
              onlyDependOnLibsWithTags: ['scope:docs', 'scope:shared'],
            },
          ],
        },
      ],
    },
  },
];
