import { cp, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pack } from '../../reflex/pack.ts'
import { Reflex } from './reflex.ts'

/** The Node that what somebody installs runs in, for a product may have an older one than this repository. */
export const NODE = process.env['PACKAGE_NODE'] ?? process.execPath

/** The package as it comes out, in a folder of its own for each file of tests. */
export const Package = {
  pack: async () => {
    const packed = join(await Reflex.newFolder(), 'package')
    await pack(packed)

    return {
      packed,
      command: join(packed, 'reflex.js'),

      /** Another repository with these files, which has nothing of this one but the package. */
      installed: async (files: Readonly<Record<string, string>>): Promise<string> => {
        const folder = await Reflex.newFolder()
        const all = { 'package.json': '{ "type": "module" }', ...files }
        await cp(packed, join(folder, 'node_modules/@webbertakken/reflex'), { recursive: true })
        await Promise.all(
          Object.entries(all).map(async ([name, text]) => {
            await mkdir(dirname(join(folder, name)), { recursive: true })
            await writeFile(join(folder, name), text)
          }),
        )
        return folder
      },
    }
  },
} as const

export type Packed = Awaited<ReturnType<typeof Package.pack>>
