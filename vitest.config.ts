import { defineConfig } from 'vitest/config';

// Vitest se limita al código puro y módulos propios del proyecto,
// excluyendo carpetas generadas y futuros tests E2E de Playwright.
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    exclude: ['node_modules', 'dist', '.astro', 'e2e/**'],
  },
});
