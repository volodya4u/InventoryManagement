// @ts-check
// ESLint for the Angular app (ADR-0014), run by `ng lint` over src/**/*.ts and src/**/*.html with no warning allowed.
// The layout is the one `ng add angular-eslint` generates, with the type-checked typescript-eslint rules instead of the
// plain ones. No stylistic preset: Prettier owns the formatting. A rule turned off below says why; the list is also in
// openspec/changes/archive/2026-12-19-add-linters/design.md.
import eslint from '@eslint/js';
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        // Type information for the type-checked rules, from the tsconfig that owns each file.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
      // Angular's form validators are static methods that never use `this` (`Validators.required`), so passing them
      // unbound is safe; instance methods are still checked.
      '@typescript-eslint/unbound-method': ['error', { ignoreStatic: true }],
    },
  },
  {
    files: ['**/*.spec.ts'],
    rules: {
      // Angular types ComponentFixture.nativeElement and DebugElement.nativeElement as `any`, and the specs query the
      // rendered DOM through them on almost every line. Casting each query would add noise, not safety.
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      // The specs hand mocked methods to expect() and save and restore globals such as URL.createObjectURL, which
      // jsdom does not implement, so binding them is not possible; typescript-eslint suggests a test-aware variant.
      '@typescript-eslint/unbound-method': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
]);
