// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const prettier = require('eslint-config-prettier');

module.exports = tseslint.config(
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended,
      prettier,
    ],
    processor: angular.processInlineTemplates,
  },
  {
    // Log through LoggerService, which is quiet in production builds (#264).
    files: ['src/app/**/*.ts'],
    ignores: ['src/app/shared/logger.service.ts', '**/*.spec.ts', 'src/app/testing/**'],
    rules: { 'no-console': 'error' },
  },
  {
    files: ['**/*.html'],
    extends: [
      ...angular.configs.templateRecommended,
      ...angular.configs.templateAccessibility,
      prettier,
    ],
  },
);
