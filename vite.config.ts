import { defineConfig } from 'vitest/config';

export default defineConfig({
  // どのパスに置いても動くよう、相対パスで出力する。
  base: './',
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    coverage: {
      include: ['src/domain/**/*.ts'],
      exclude: ['**/*.test.ts'],
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
  },
});
