import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { build, type Plugin } from 'rolldown'

const OBJECTS = { project: '../src/project.ts', accounts: '../src/accounts.ts' }

/** A digest of the code that an object runs, which a change of a page alone leaves as it is. */
const versionOf = async (path: string): Promise<string> => {
  const { output } = await build({
    input: fileURLToPath(new URL(path, import.meta.url)),
    write: false,
    platform: 'neutral',
    external: ['cloudflare:workers', 'virtual:versions'],
    resolve: { mainFields: ['module', 'main'] },
    treeshake: { moduleSideEffects: false },
    output: { format: 'esm', minify: true },
  })
  return createHash('sha256').update(output[0].code).digest('hex').slice(0, 12)
}

/** Tells the Worker and its objects which code of theirs came with each other. */
export const versionsOfObjects: Plugin = {
  name: 'versions-of-objects',
  resolveId: (id) => (id === 'virtual:versions' ? id : null),
  load: async (id) => {
    if (id !== 'virtual:versions') return null

    const [project, accounts] = await Promise.all([
      versionOf(OBJECTS.project),
      versionOf(OBJECTS.accounts),
    ])
    return `export default ${JSON.stringify({ project, accounts, built: Date.now() })}`
  },
}
