import { defineConfig } from 'vitest/config';

export default defineConfig({
  // どのパスに置いても動くよう、相対パスで出力する。
  base: './',
  server: {
    // 開発中は、`npm run dev:room` で動かした部屋につなぐ。
    proxy: { '/api': { target: 'http://localhost:8787', ws: true } },
  },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    coverage: {
      include: ['src/domain/**/*.ts'],
      exclude: ['**/*.test.ts'],
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
  },
});
