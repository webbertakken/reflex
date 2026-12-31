import { exec, execFile } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { rolldown } from 'rolldown'
import { beforeAll, describe, expect, it } from 'vitest'
import { NODE, Package, type Packed } from './package.ts'

const run = promisify(execFile)

/** The compiler that this repository installed. */
const compiler = join(import.meta.dirname, '../../../node_modules/tsrs/bin/tsrs')

const settings = {
  compilerOptions: {
    module: 'NodeNext',
    lib: ['ES2025', 'DOM'],
    types: [],
    strict: true,
    noEmit: true,
  },
}

const NAME = '@webbertakken/reflex'

/** A page that calls it by a function of its own, as a site does whose pages are drawn on a server too. */
const pageThatTells = (event: string): string => `
  import { tellReflex } from '${NAME}/page'
  const vocabulary = { users: 'visits', events: { ticket: { buy: ['day'] }, page: { open: [] } }, steps: ['/'] } as const
  const reflex = tellReflex({ vocabulary, version: '4.8.1' })
  const tell = (...event: Parameters<typeof reflex.event>) => reflex.event(...event)
  tell(${event})
`

/** A page that carries no more than the type of its vocabulary. */
const openPage = (event: string): string => `
  import { SiteVocabulary, tellReflex } from '${NAME}/page'
  declare const ANY: Record<string, Record<string, readonly string[]>>
  const vocabulary = SiteVocabulary.of({ events: ANY })
  tellReflex({ vocabulary, version: '4.8.1' }).event(${event})
`

let made: Packed
beforeAll(async () => {
  made = await Package.pack()
})

/** What the compiler says of these files. */
const typesOf = async (files: Readonly<Record<string, string>>): Promise<string> => {
  const cwd = await made.installed({ 'tsconfig.json': JSON.stringify(settings), ...files })
  return run(process.execPath, [compiler], { cwd }).then(
    ({ stdout }) => stdout,
    ({ stdout }: { readonly stdout: string }) => stdout,
  )
}

// docs/specs/009-sending/package.md
describe('the package', { timeout: 20_000 }, () => {
  it('has a file for each door and for the command, and says so', async () => {
    const files = await readdir(made.packed)
    const told: unknown = JSON.parse(await readFile(join(made.packed, 'package.json'), 'utf8'))

    expect(files.toSorted().join(' ')).toBe(
      'LICENSE LICENSE-valibot.md README.md do-a-task.md package.json page.d.ts page.js reflex.js ' +
        'server.d.ts server.js site.d.ts site.js tool.d.ts tool.js worker.d.ts worker.js',
    )
    expect(told).toMatchObject({ name: NAME, sideEffects: false, engines: { node: '>=22.1' } })
    expect(told).not.toHaveProperty('dependencies')
    expect(told).not.toHaveProperty('private')
  })

  it('has nothing that npm would mend as it is published', async () => {
    const cwd = await made.installed({})
    const folder = join(cwd, 'node_modules', NAME)
    await promisify(exec)('npm pkg fix', { cwd: folder })

    expect(await readFile(join(folder, 'package.json'), 'utf8')).toBe(
      await readFile(join(made.packed, 'package.json'), 'utf8'),
    )
  })

  it.each([
    ['page', 2],
    ['site', 2],
    ['tool', 2],
    ['server', 3],
    ['worker', 2],
  ])('opens /%s with nothing beside it', async (door, things) => {
    const cwd = await made.installed({
      'main.js': `import * as door from '${NAME}/${door}'; console.log(Object.keys(door).length)`,
    })

    expect((await run(NODE, ['main.js'], { cwd })).stdout).toBe(`${things}\n`)
  })

  it.each(['page', 'site', 'worker'])(
    'gives a bundler a /%s without a word of Node',
    async (door) => {
      const cwd = await made.installed({ 'main.js': `export * from '${NAME}/${door}'` })
      const warnings: string[] = []
      const packed = await rolldown({
        cwd,
        input: 'main.js',
        platform: 'browser',
        onLog: (_, { message }) => warnings.push(message),
      })
      const { output } = await packed.generate({ format: 'esm' })

      expect(warnings).toEqual([])
      expect(output).toHaveLength(1)
      expect(output[0].imports).toEqual([])
      expect(output[0].code).toMatch(/SiteVocabulary|ServerVocabulary/)
      expect(output[0].code).not.toMatch(/node:|\bprocess\b|\brequire\b/)
    },
  )

  it('leaves out what a page does not use', async () => {
    const cwd = await made.installed({ 'main.js': `import '${NAME}/page'; console.log('tram')` })
    const packed = await rolldown({ cwd, input: 'main.js', platform: 'browser' })
    const { output } = await packed.generate({ format: 'esm', minify: true })

    expect(output[0].code.trim()).toBe('console.log(`tram`);')
  })

  it('answers for the server of another repository', async () => {
    const small = `
      import { SmallAddress } from '${NAME}/site'
      const small = SmallAddress.of({ reflex: 'https://reflex.example/tram', key: null })
      const answer = await small(new Request('https://tram.example/reflex'), '192.0.2.1')
      console.log(answer.status, await answer.text())
    `
    const cwd = await made.installed({ 'small.js': small })

    expect((await run(NODE, ['small.js'], { cwd })).stdout).toBe('200 on\n')
  })

  it('stops waiting for a Reflex that does not answer, whatever Node clears away meanwhile', async () => {
    const patient = `
      import { createServer } from 'node:http'
      import { SmallAddress } from '${NAME}/site'
      const silent = createServer(() => {}).listen(0, '127.0.0.1', async () => {
        const small = SmallAddress.of(
          { reflex: \`http://127.0.0.1:\${silent.address().port}/tram\`, key: null },
          { fetch, now: Date.now, strangers: { waitOf: () => 0 }, note: () => {}, patience: 60 },
        )
        const body = JSON.stringify({ version: '1.0.0', by: 'person', runs: 1 })
        const told = small(new Request('https://tram.example/reflex', { method: 'POST', body }), '192.0.2.1')
        for (const at of [1, 10, 30]) setTimeout(gc, at)
        const late = new Promise((then) => setTimeout(then, 2000, { status: 'waits on' }))
        console.log((await Promise.race([told, late])).status)
        process.exit()
      })
    `
    const cwd = await made.installed({ 'patient.js': patient })

    expect((await run(NODE, ['--expose-gc', 'patient.js'], { cwd })).stdout).toBe('502\n')
  })

  it('brings types that know the words of the vocabulary', async () => {
    expect(await typesOf({ 'page.ts': pageThatTells("'ticket', 'buy', 'day'") })).toBe('')
    expect(await typesOf({ 'page.ts': pageThatTells("'ticket', 'buy', 'year'") })).toContain(
      'error TS',
    )
  })

  it('takes two words or three where only the type of a vocabulary is known', async () => {
    expect(await typesOf({ 'page.ts': openPage("'ticket', 'removed'") })).toBe('')
    expect(await typesOf({ 'page.ts': openPage("'ticket', 'buy', 'day'") })).toBe('')
    expect(await typesOf({ 'page.ts': openPage("'ticket'") })).toContain('error TS')
  })

  it('takes the fetch of a binding, whose types are not those of a browser', async () => {
    const binding = `
      type Init = { method?: string; headers?: Record<string, string>; body?: string | null; redirect?: string; signal?: AbortSignal | null; cf?: object }
      declare const REFLEX: { fetch(to: URL | string, init?: Init): Promise<{ readonly ok: boolean; readonly status: number; text(): Promise<string>; readonly webSocket: null }> }
    `
    const files = {
      'worker.ts': `import { ServerVocabulary, tellReflex } from '${NAME}/worker'
        ${binding}
        tellReflex({
          reflex: null, version: null, waitUntil: () => {},
          vocabulary: ServerVocabulary.of({ routes: ['/'] }),
          fetch: (address, init) => REFLEX.fetch(address, init),
        })`,
      'small.ts': `import { SmallAddress } from '${NAME}/site'
        ${binding}
        SmallAddress.of({ reflex: 'https://reflex.example/tram', key: null, fetch: (address, init) => REFLEX.fetch(address, init) })`,
    }

    expect(await typesOf(files)).toBe('')
  })

  it('lets one vocabulary serve a server and its pages', async () => {
    const files = {
      'pages.ts': `import { SiteVocabulary } from '${NAME}/page'
        export const pages = SiteVocabulary.of({ pages: ['/', '/news'] })`,
      'server.ts': `import { ServerVocabulary } from '${NAME}/server'
        import { pages } from './pages.js'
        export const vocabulary = ServerVocabulary.of({ routes: ['/orders'], beside: pages })`,
      'tool.ts': `import { ToolVocabulary } from '${NAME}/tool'
        export const vocabulary = ToolVocabulary.of({ commands: ['build'] })`,
    }

    expect(await typesOf(files)).toBe('')
  })
})
