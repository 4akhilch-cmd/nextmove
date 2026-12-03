/**
 * @file Vitest configuration: unit tests plus enforced v8 coverage thresholds
 * (95% on src/core and src/lib, see AGENTS.md and SPEC section 8).
 */
import { defineConfig } from 'vitest/config';

const STRICT_THRESHOLD = {
  statements: 95,
  branches: 95,
  functions: 95,
  lines: 95,
} as const;

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts', 'src/lib/**/*.ts', 'src/data/**/*.ts', 'api/**/*.ts'],
      reporter: ['text', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      thresholds: {
        ...STRICT_THRESHOLD,
        'src/core/**/*.ts': STRICT_THRESHOLD,
        'src/lib/**/*.ts': STRICT_THRESHOLD,
      },
    },
  },
});
