import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build, type BuildOptions } from 'rolldown'
import { dts } from 'rolldown-plugin-dts'
import own from './package.json' with { type: 'json' }

const cwd = import.meta.dirname

/** The doors of the package, each by the part of a project that comes in there. */
const DOORS = ['page', 'site', 'tool', 'server', 'worker'] as const

const REPOSITORY = 'https://github.com/webbertakken/reflex'

/** What somebody installs. The workspace itself is private, so nobody publishes its sources. */
const installed = {
  name: own.name,
  version: own.version,
  description: own.description,
  keywords: ['telemetry', 'error-reporting', 'anonymous', 'privacy', 'cli', 'agents'],
  license: own.license,
  author: 'Webber Takken <webber@takken.io>',
  homepage: `${REPOSITORY}#readme`,
  bugs: `${REPOSITORY}/issues`,
  // As npm wants it: it holds this against where the package was published from.
  repository: { type: 'git', url: `git+${REPOSITORY}.git`, directory: 'packages/reflex' },
  publishConfig: { access: 'public' },
  type: 'module',
  engines: { node: '>=22.1' },
  sideEffects: false,
  exports: Object.fromEntries(
    DOORS.map((door) => [`./${door}`, { types: `./${door}.d.ts`, default: `./${door}.js` }]),
  ),
  // Without a dot before it, or npm mends that and warns as if it took the command out.
  bin: { reflex: 'reflex.js' },
}

/** Where each file that is no code comes from. */
const BESIDE = {
  'README.md': 'README.md',
  // What `reflex work` hands to an agent.
  'do-a-task.md': '../../docs/instructions/do-a-task.md',
  LICENSE: '../../LICENSE',
  'LICENSE-valibot.md': '../../node_modules/valibot/LICENSE.md',
}

/** One file for each, so that a program reads no more than it needs as it starts. */
const packed = (options: BuildOptions, folder: string) =>
  build({
    cwd,
    platform: 'node',
    ...options,
    output: { dir: folder, format: 'esm', entryFileNames: '[name].js' },
  })

/**
 * Makes the one folder that a site, a tool or a server installs as it is, with its types and the
 * command: docs/specs/009-sending/package.md.
 */
export const pack = async (folder: string): Promise<void> => {
  await rm(folder, { recursive: true, force: true })
  await mkdir(folder, { recursive: true })
  await Promise.all([
    ...DOORS.map((door) => {
      const plugins = [dts({ generator: 'tsrs', cwd, tsconfig: 'tsconfig.types.json' })]
      return packed({ input: { [door]: `${door}/index.ts` }, plugins }, folder)
    }),
    packed({ input: { reflex: 'command/reflex.ts' } }, folder),
    writeFile(join(folder, 'package.json'), `${JSON.stringify(installed, null, 2)}\n`),
    ...Object.entries(BESIDE).map(async ([name, from]) =>
      writeFile(join(folder, name), await readFile(join(cwd, from))),
    ),
  ])
}

if (import.meta.main) await pack(join(cwd, 'dist'))
