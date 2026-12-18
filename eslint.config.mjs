import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import eslintPluginBetterTailwindcss from 'eslint-plugin-better-tailwindcss';
import { defineConfig, globalIgnores } from 'eslint/config';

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
    ignores: ['components/ui/**', 'components/bare-page-shell.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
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
