import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import eslintPluginBetterTailwindcss from 'eslint-plugin-better-tailwindcss';
import { defineConfig, globalIgnores } from 'eslint/config';

const baseUiRestrictedSyntax = [
  {
    selector:
      'JSXOpeningElement[name.name=/^(button|select|textarea|dialog|table|details)$/]',
    message: 'Use a shared shadcn component from @/components/ui.',
  },
  {
    selector:
      'JSXOpeningElement[name.name="input"]:not(:has(> JSXAttribute[name.name="type"][value.value="hidden"]))',
    message: 'Use a shared input component unless type="hidden".',
  },
];

const sharedUiRestrictedSyntax = [
  ...baseUiRestrictedSyntax,
  {
    selector: 'JSXOpeningElement[name.name="fieldset"]',
    message: 'Use FieldSet from @/components/ui/field.',
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    extends: [eslintPluginBetterTailwindcss.configs.recommended],
    rules: {
      // prettier-plugin-tailwindcss owns ordering and Prettier owns wrapping.
      'better-tailwindcss/enforce-consistent-class-order': 'off',
      'better-tailwindcss/enforce-consistent-line-wrapping': 'off',
    },
    settings: {
      'better-tailwindcss': {
        entryPoint: 'app/globals.css',
      },
    },
  },
  {
    files: ['app/(saas)/**/*.{jsx,tsx}', 'components/**/*.{jsx,tsx}'],
    ignores: ['components/ui/**'],
    rules: {
      'no-restricted-syntax': ['error', ...sharedUiRestrictedSyntax],
    },
  },
  {
    files: [
      'app/(saas)/(dashboard)/**/*.{jsx,tsx}',
      'app/(saas)/(admin)/**/*.{jsx,tsx}',
    ],
    rules: {
      'better-tailwindcss/no-restricted-classes': [
        'warn',
        {
          restrict: [
            {
              pattern: '^.*\\[[^\\]]+\\]$',
              message:
                'Avoid arbitrary Tailwind values; use standard scale utilities and semantic tokens from app/globals.css.',
            },
            {
              pattern:
                '^(bg|text|border|ring|fill|stroke)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)(-[0-9]{2,3})?(\\/[0-9]+)?$',
              message:
                'Use semantic color tokens from app/globals.css instead of raw Tailwind palette colors.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...sharedUiRestrictedSyntax,
        {
          selector: 'JSXOpeningElement[name.name="h1"]',
          message:
            'Use <PageHeader /> from @/components/saas-page-header for SaaS page headings.',
        },
      ],
    },
  },
  {
    files: ['components/invitation/**/*.{jsx,tsx}'],
    rules: {
      // The invitation renderer owns these semantic classes outside Tailwind.
      'better-tailwindcss/no-unknown-classes': ['error', { ignore: ['^tw-'] }],
    },
  },
  {
    // The invitation theme owns the layout of the meal fieldset.
    files: ['components/invitation/rsvp-occasion-card.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...baseUiRestrictedSyntax] },
  },
  eslintConfigPrettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    '.agents/skills/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'playwright-report/**',
    'test-results/**',
  ]),
]);

export default eslintConfig;
