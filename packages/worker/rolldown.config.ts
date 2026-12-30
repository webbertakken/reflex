import type { BuildOptions } from 'rolldown'
import { filesOfThePage } from './build/files-of-the-page.ts'
import { versionsOfObjects } from './build/versions-of-objects.ts'

/** One file, which any `workerd` can run as it is. */
export default {
  input: 'src/index.ts',
  external: ['cloudflare:workers'],
  platform: 'neutral',
  plugins: [filesOfThePage, versionsOfObjects],
  resolve: { mainFields: ['module', 'main'] },
  output: { file: 'dist/worker.js', format: 'esm', minify: true },
} satisfies BuildOptions
