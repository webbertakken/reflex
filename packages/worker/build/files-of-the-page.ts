import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build, type Plugin } from 'rolldown'

const FACES = {
  sentences: '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
  mono: '@fontsource-variable/atkinson-hyperlegible-mono/files/atkinson-hyperlegible-mono-latin-wght-normal.woff2',
}

const pathOf = (inPackage: string): string => fileURLToPath(import.meta.resolve(inPackage))

const scriptOf = async (inPackage: string): Promise<Buffer> => {
  const input = pathOf(inPackage)
  const { output } = await build({
    input,
    write: false,
    platform: 'browser',
    output: { format: 'esm', minify: true },
  })
  return Buffer.from(output[0].code)
}

/** A file that a page asks for by itself. Its address changes with what is in it. */
const fileOf = (name: string, ending: string, type: string, bytes: Buffer) => {
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  return { path: `/_/${name}-${digest}.${ending}`, type, base64: bytes.toString('base64') }
}

/** Puts what a page asks for by itself into the one file of the Worker. */
export const filesOfThePage: Plugin = {
  name: 'files-of-the-page',
  resolveId: (id) => (id === 'virtual:files' ? id : null),
  load: async (id) => {
    if (id !== 'virtual:files') return null

    const [sentences, mono] = await Promise.all(
      Object.values(FACES).map((face) => readFile(pathOf(face))),
    )
    if (sentences === undefined || mono === undefined) throw new Error('a typeface is gone')
    const files = {
      sentences: fileOf('sentences', 'woff2', 'font/woff2', sentences),
      mono: fileOf('mono', 'woff2', 'font/woff2', mono),
      script: fileOf(
        'page',
        'js',
        'text/javascript; charset=utf-8',
        await scriptOf('@reflex/page/script'),
      ),
      account: fileOf(
        'account',
        'js',
        'text/javascript; charset=utf-8',
        await scriptOf('@reflex/page/account'),
      ),
      lines: fileOf(
        'lines',
        'js',
        'text/javascript; charset=utf-8',
        await scriptOf('@reflex/page/lines'),
      ),
      wayIn: fileOf(
        'way-in',
        'js',
        'text/javascript; charset=utf-8',
        await scriptOf('@reflex/page/way-in'),
      ),
    }
    return `export default ${JSON.stringify(files)}`
  },
}
