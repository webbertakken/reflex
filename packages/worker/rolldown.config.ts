import type { BuildOptions } from 'rolldown'
import { filesOfThePage } from './build/files-of-the-page.ts'
import { versionsOfObjects } from './build/versions-of-objects.ts'

/**
 * Three files, which any `workerd` can run as they are. An object that starts anew reads `worker.js` and
 * `shared.js`, and what the Worker answers with, a page for one, lies in `at-the-door.js`.
 */
export default {
  input: 'src/index.ts',
  external: ['cloudflare:workers'],
  platform: 'neutral',
  plugins: [filesOfThePage, versionsOfObjects],
  // Without this an object would read all that any of its packages has.
  treeshake: { moduleSideEffects: false },
  resolve: { mainFields: ['module', 'main'] },
  output: {
    dir: 'dist',
    entryFileNames: 'worker.js',
    chunkFileNames: ({ isDynamicEntry }) => (isDynamicEntry ? '[name].js' : 'shared.js'),
    cleanDir: true,
    format: 'esm',
    minify: true,
  },
} satisfies BuildOptions
