import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: './packages/worker/smoke/temp-folder.ts',
    include: ['packages/*/src/**/*.test.ts', 'packages/*/smoke/**/*.test.ts'],
    coverage: {
      include: ['packages/*/src/**/*.ts'],
      // The Worker's own objects run in `workerd` alone, where packages/worker/smoke tries them.
      exclude: [
        '**/index.ts',
        'packages/worker/src/{accounts,files,project,sql-of,with-pages}.ts',
        // What only the tests use.
        'packages/handover/src/{night,rounds-story}.ts',
        'packages/ledger/src/reported.ts',
        'packages/worker/src/{try-door,try-sign-in}.ts',
        'packages/reflex/src/command/try-run.ts',
      ],
      thresholds: { 100: true },
    },
  },
})
