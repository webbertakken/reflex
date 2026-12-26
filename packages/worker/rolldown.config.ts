import type { BuildOptions } from 'rolldown'

/** One file, which any `workerd` can run as it is. */
export default {
  input: 'src/index.ts',
  external: ['cloudflare:workers'],
  platform: 'neutral',
  resolve: { mainFields: ['module', 'main'] },
  output: { file: 'dist/worker.js', format: 'esm', minify: true },
} satisfies BuildOptions
