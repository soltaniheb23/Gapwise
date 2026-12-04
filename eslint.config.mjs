// ESLint flat config, shared by every TypeScript package.
// Each package runs `eslint .`; ESLint finds this file at the repository root.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // Never lint build output, coverage, dependencies, generated files or Python.
  globalIgnores([
    '**/dist/**',
    '**/build/**',
    '**/coverage/**',
    '**/node_modules/**',
    '**/*.generated.*',
    '**/generated/**',
    'services/**',
  ]),

  // Plain JavaScript files (for example this config file).
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },

  // TypeScript files: type-aware rules. projectService finds the nearest
  // tsconfig.json for each file, so every package uses its own settings.
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Type-only imports are written as `import type`, matching verbatimModuleSyntax.
      '@typescript-eslint/consistent-type-imports': 'error',
      // Allow numbers in template strings (for example in error messages).
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },

  // Turn off every rule that would fight Prettier. Must be last.
  eslintConfigPrettier,
);
