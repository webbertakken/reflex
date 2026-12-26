import type { BuildOptions } from 'rolldown'

/** One file, which any Node can run as it is. */
export default {
  input: 'bin/reflex.ts',
  platform: 'node',
  output: { file: 'dist/reflex.js', format: 'esm', banner: '#!/usr/bin/env node' },
} satisfies BuildOptions
