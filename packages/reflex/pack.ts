import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build, type BuildOptions } from 'rolldown'
import { dts } from 'rolldown-plugin-dts'
import own from './package.json' with { type: 'json' }

const cwd = import.meta.dirname

/** The doors of the package, each by the part of a product that comes in there. */
const DOORS = ['page', 'site', 'tool', 'server'] as const

/** What somebody installs. While it is private no registry takes it. */
const installed = {
  name: own.name,
  version: '0.0.0',
  private: true,
  license: own.license,
  repository: 'github:webbertakken/reflex',
  type: 'module',
  sideEffects: false,
  exports: Object.fromEntries(
    DOORS.map((door) => [`./${door}`, { types: `./${door}.d.ts`, default: `./${door}.js` }]),
  ),
  bin: { reflex: './reflex.js' },
}

/** Where each file that is no code comes from. */
const BESIDE = {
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
