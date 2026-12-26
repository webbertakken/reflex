import { execFile } from 'node:child_process'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { build } from 'rolldown'
import { beforeAll, describe, expect, it } from 'vitest'
import config from '../../site/rolldown.config.ts'
import { Reflex } from './reflex.ts'

const run = promisify(execFile)

const smoke = import.meta.dirname
const packed = join(smoke, '../../site/dist')

/** The program that this repository installed. */
const program = (name: string): string => join(smoke, '../../../node_modules/.bin', name)

const settings = {
  compilerOptions: {
    module: 'NodeNext',
    lib: ['ES2025', 'DOM'],
    types: [],
    strict: true,
    noEmit: true,
  },
}

/** Another repository, which has nothing of this one but the package. */
const site = async (files: Readonly<Record<string, string>>): Promise<string> => {
  const folder = await Reflex.newFolder()
  const modules = join(folder, 'node_modules')
  await mkdir(modules)
  await cp(packed, join(modules, 'reflex-site'), { recursive: true })
  await cp(join(smoke, '../../../node_modules/valibot'), join(modules, 'valibot'), {
    recursive: true,
  })

  const all = {
    'package.json': '{ "type": "module" }',
    'tsconfig.json': JSON.stringify(settings),
    ...files,
  }
  await Promise.all(Object.entries(all).map(([name, text]) => writeFile(join(folder, name), text)))
  return folder
}

/** A page that calls it by a function of its own, as a site does whose pages are drawn on a server too. */
const pageThatTells = (event: string): string => `
  import { tellReflex } from 'reflex-site/page'
  const vocabulary = { users: 'visits', events: { ticket: { buy: ['day'] }, page: { open: [] } }, steps: ['/'] } as const
  const reflex = tellReflex({ vocabulary, version: '4.8.1' })
  const tell = (...event: Parameters<typeof reflex.event>) => reflex.event(...event)
  tell(${event})
`

/** What the compiler says of a page. */
const typesOf = async (event: string): Promise<string> => {
  const cwd = await site({ 'page.ts': pageThatTells(event) })
  return run(program('tsrs'), [], { cwd }).then(
    ({ stdout }) => stdout,
    ({ stdout }: { readonly stdout: string }) => stdout,
  )
}

// site.md, "The package".
describe('the package of a site', () => {
  beforeAll(() => build(config))

  it('answers for the server of another repository', async () => {
    const small = `
      import { SmallAddress } from 'reflex-site'
      const small = SmallAddress.of({ reflex: 'https://reflex.example/tram', key: null })
      const answer = await small(new Request('https://tram.example/reflex'), '192.0.2.1')
      console.log(answer.status, await answer.text())
    `
    const cwd = await site({ 'small.js': small })

    expect((await run(process.execPath, ['small.js'], { cwd })).stdout).toBe('200 on\n')
  })

  it('brings types that know the words of the vocabulary', async () => {
    expect(await typesOf("'ticket', 'buy', 'day'")).toBe('')
    expect(await typesOf("'ticket', 'buy', 'year'")).toContain('error TS')
  })

  it('can be installed from its folder, and not be published', async () => {
    const ofThis: unknown = JSON.parse(await readFile(join(packed, 'package.json'), 'utf8'))

    expect(ofThis).toMatchObject({ private: true, dependencies: { valibot: '^1.6.0' } })
  })
})
