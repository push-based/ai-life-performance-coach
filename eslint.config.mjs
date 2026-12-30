import { builtinModules } from 'node:module';
import angular from 'angular-eslint';
import nx from '@nx/eslint-plugin';

const NODE = ['node:*'];

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  {
    ignores: ['**/dist', '**/out-tsc', '**/vitest.config.*.timestamp*'],
  },
  {
    files: [
      'libs/*/domain/src/**/*.ts',
      'libs/*/application/src/**/*.ts',
      'libs/shared/*/src/**/*.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^node:',
              message: 'The core is pure TypeScript: reach I/O through a port.',
            },
            {
              regex: `^(${builtinModules.join('|')})(/.*)?$`,
              message: 'The core is pure TypeScript: reach I/O through a port.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          banTransitiveDependencies: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'],
          depConstraints: [
            {
              sourceTag: 'scope:askesis',
              onlyDependOnLibsWithTags: ['scope:askesis', 'scope:shared'],
            },
            {
              sourceTag: 'scope:vault',
              onlyDependOnLibsWithTags: ['scope:vault', 'scope:shared'],
            },
            {
              sourceTag: 'scope:vault-view',
              onlyDependOnLibsWithTags: ['scope:vault-view', 'scope:shared'],
            },
            {
              sourceTag: 'scope:docs',
              onlyDependOnLibsWithTags: ['scope:docs', 'scope:shared'],
            },
            {
              sourceTag: 'scope:shared',
              onlyDependOnLibsWithTags: ['scope:shared'],
              allowedExternalImports: [],
            },
            {
              sourceTag: 'architecture:hexagonal',
              onlyDependOnLibsWithTags: [
                'architecture:hexagonal',
                'scope:shared',
              ],
            },
            {
              sourceTag: 'architecture:layered',
              onlyDependOnLibsWithTags: [
                'architecture:layered',
                'scope:shared',
              ],
            },
            {
              sourceTag: 'type:domain',
              onlyDependOnLibsWithTags: ['type:domain', 'type:util'],
              allowedExternalImports: [],
            },
            {
              sourceTag: 'type:application',
              onlyDependOnLibsWithTags: [
                'type:domain',
                'type:application',
                'type:util',
              ],
              allowedExternalImports: [],
            },
            {
              sourceTag: 'type:adapter',
              onlyDependOnLibsWithTags: [
                'type:domain',
                'type:application',
                'type:util',
              ],
            },
            {
              sourceTag: 'adapter:vault-mcp',
              allowedExternalImports: [
                '@modelcontextprotocol/sdk/*',
                'zod',
                ...NODE,
              ],
            },
            {
              sourceTag: 'adapter:ollama',
              allowedExternalImports: ['zod', ...NODE],
            },
            {
              sourceTag: 'adapter:basal',
              allowedExternalImports: ['zod', ...NODE],
            },
            {
              sourceTag: 'adapter:gemini',
              allowedExternalImports: ['@google/genai', 'zod', ...NODE],
            },
            {
              sourceTag: 'adapter:local-state',
              allowedExternalImports: ['zod', ...NODE],
            },
            {
              sourceTag: 'adapter:vault-fs',
              allowedExternalImports: [...NODE],
            },
            {
              sourceTag: 'adapter:vault-markdown',
              allowedExternalImports: ['gray-matter'],
            },
            {
              sourceTag: 'adapter:vault-search',
              allowedExternalImports: ['flexsearch'],
            },
            {
              sourceTag: 'adapter:vault-pdf',
              allowedExternalImports: ['pdfjs-dist/*', 'node:zlib'],
            },
            {
              sourceTag: 'adapter:vault-view',
              allowedExternalImports: [...NODE],
            },
            {
              sourceTag: 'type:feat',
              onlyDependOnLibsWithTags: [
                'type:ui',
                'type:data-access',
                'type:util',
              ],
            },
            {
              sourceTag: 'type:ui',
              onlyDependOnLibsWithTags: ['type:ui', 'type:util'],
            },
            {
              sourceTag: 'type:data-access',
              onlyDependOnLibsWithTags: ['type:data-access', 'type:util'],
            },
            {
              sourceTag: 'type:util',
              onlyDependOnLibsWithTags: ['type:util'],
            },
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: [
                'type:domain',
                'type:application',
                'type:adapter',
                'type:feat',
                'type:ui',
                'type:data-access',
                'type:util',
              ],
            },
            {
              sourceTag: 'app:cli',
              allowedExternalImports: ['zod', ...NODE],
            },
            {
              sourceTag: 'app:askesis-mcp-server',
              allowedExternalImports: [
                '@modelcontextprotocol/sdk/*',
                'zod',
                ...NODE,
              ],
            },
            {
              sourceTag: 'app:vault-mcp-server',
              allowedExternalImports: [
                '@modelcontextprotocol/sdk/*',
                'zod',
                ...NODE,
              ],
            },
            {
              sourceTag: 'app:vault-view-server',
              allowedExternalImports: [...NODE],
            },
          ],
        },
      ],
    },
  },
  ...angular.configs.tsRecommended.map((config) => ({
    ...config,
    files: ['apps/vault-view/**/*.ts', 'libs/vault-view/**/*.ts'],
  })),
  {
    files: ['apps/vault-view/**/*.ts', 'libs/vault-view/**/*.ts'],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'vault', style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'vault', style: 'kebab-case' },
      ],
      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        { accessibility: 'explicit', overrides: { constructors: 'no-public' } },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "Decorator[expression.callee.name='Component'] Property[key.name='styles']",
          message:
            'No inline styles allowed: move component styles to a separate .css file referenced via styleUrl.',
        },
      ],
    },
  },
  ...angular.configs.templateRecommended.map((config) => ({
    ...config,
    files: ['apps/vault-view/**/*.html', 'libs/vault-view/**/*.html'],
  })),
  ...angular.configs.templateAccessibility.map((config) => ({
    ...config,
    files: ['apps/vault-view/**/*.html', 'libs/vault-view/**/*.html'],
  })),
  {
    files: ['apps/vault-view/**/*.html', 'libs/vault-view/**/*.html'],
    rules: {
      '@angular-eslint/template/no-inline-styles': [
        'error',
        { allowBindToStyle: true },
      ],
      '@angular-eslint/template/click-events-have-key-events': 'warn',
      '@angular-eslint/template/interactive-supports-focus': 'warn',
    },
  },
];
