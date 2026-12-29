import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { SharedNumber } from '@reflex/counting'
import { beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest'
import { NODE, Package, type Packed } from './package.ts'
import { Reflex } from './reflex.ts'
import { Site } from './site.ts'

const run = promisify(execFile)

/** The variables that every program gets here, without those that say that a test runs. */
const CLEAN = Object.fromEntries(
  // Windows starts nothing without its own two.
  ['PATH', 'SystemRoot', 'TEMP', 'NODE_OPTIONS'].flatMap((name) =>
    process.env[name] === undefined ? [] : [[name, process.env[name]]],
  ),
)

/** The same for somebody whose home is this folder. */
const at = (home: string) => ({ ...CLEAN, HOME: home, USERPROFILE: home })

const TOOL = `
  import { tellReflex, ToolVocabulary } from '@webbertakken/reflex/tool'
  export const vocabulary = ToolVocabulary.of({
    commands: ['build', 'crash', 'leave'],
    steps: ['load'],
    events: { ship: { load: ['coal'] } },
  })
  const reflex = await tellReflex({ reflex: process.env.TO ?? null, version: '4.8.1', vocabulary })
  const [command] = process.argv.slice(2)
  if (command === 'vocabulary') console.log(JSON.stringify(vocabulary))
  if (command === 'build') reflex.event('ship', 'load', 'coal')
  await reflex.folder('tug')
  if (command === 'crash') { reflex.step('load'); throw new Error("ENOENT: no such file or directory, open '/secret'") }
  if (command === 'leave') process.exit(3)
  if (command === 'off') console.log(reflex.isOn(), reflex.turn('off'), reflex.isOn())
`

const SERVER = `
  import { createServer } from 'node:http'
  import { tellReflex, ServerVocabulary } from '@webbertakken/reflex/server'
  export const vocabulary = ServerVocabulary.of({
    routes: ['/orders', '/orders/[order]'],
    events: { ship: { load: ['coal'] } },
  })
  if (process.argv[2] === 'vocabulary') { console.log(JSON.stringify(vocabulary)); process.exit() }
  const reflex = tellReflex({ reflex: process.env.TO, version: '4.8.1', vocabulary, folder: process.env.FOLDER })
  const inSource = () => {
    const thrown = new Error('crane is not a function')
    thrown.stack = String(thrown) + '\\n    at lift (' + process.cwd() + '/src/cranes.ts:12:3)'
    return thrown
  }
  process.on('SIGUSR2', async () => { reflex.event('ship', 'load', 'coal'); await reflex.end(); process.kill(process.pid, 'SIGKILL') })
  const later = () => new Promise((then) => setTimeout(then, 5))
  createServer(async ({ url }, response) => {
    await later()
    if (url === '/orders/crash') { await later(); throw new Error('Unexpected end of JSON input') }
    if (url === '/orders/caught') reflex.error(new Error('crane is not a function'))
    if (url === '/orders/in-source') reflex.error(inSource())
    if (url === '/off') console.log(reflex.isOn(), reflex.turn('off'), reflex.isOn())
    if (url === '/on') console.log(reflex.turn('on'), reflex.isOn())
    if (url === '/by-agent') reflex.by('agent').error('Unexpected end of JSON input', '/orders')
    if (url === '/of-another') {
      reflex.error('Unexpected end of JSON input', '/orders', { version: '4.7.0' })
      reflex.ran({ version: '4.7.0' })
    }
    response.statusCode = url === '/' ? 200 : 500
    response.end()
  }).listen(0, '127.0.0.1', function () { console.log(this.address().port) })
`

let made: Packed

/** A repository on some machine, with an address that git knows. */
const repository = async (program: string) => {
  const folder = await made.installed({ 'harbour.js': program, 'ships/tug/README.md': '' })
  // Somebody writes a short word for the host, and has a link to the folder that they work in.
  const git = (...args: readonly string[]) => run('git', args, { cwd: folder })
  await git('init', '--quiet')
  await git('config', 'url.git@git.example:.insteadOf', 'sea:')
  await git('remote', 'add', 'origin', 'sea:Studio/Harbour.git')
  await symlink(join(folder, 'ships/tug'), join(folder, 'tug'), 'junction')
  return folder
}

/** A Reflex that knows the project, with a door before it where the test sees what comes in. */
const reflexFor = async (folder: string) => {
  const reflex = await Reflex.start(await Reflex.newFolder())
  onTestFinished(reflex.stop)
  const { stdout } = await run(NODE, ['harbour.js', 'vocabulary'], {
    cwd: folder,
    env: CLEAN,
  })
  expect((await reflex.ask('PUT', '/harbour', { body: stdout }))[0]).toBeLessThan(300)

  const came: { readonly status: number; readonly message: unknown }[] = []
  const door = await Site.start(async (request) => {
    const body = await request.text()
    const [status, words] = await reflex.ask('POST', '/harbour', { body })
    came.push({ status, message: JSON.parse(body) })
    return new Response(words === '' ? null : words, { status })
  })
  onTestFinished(door.stop)
  return { to: `${door.address}/harbour`, came }
}

/** Runs the tool to its end, and gives back how that was. */
const runsIn = (folder: string) => async (args: readonly string[], env: object) => {
  const child = spawn(NODE, ['harbour.js', ...args], {
    cwd: folder,
    env: { ...at(folder), ...env },
  })
  const said: string[] = []
  for (const stream of [child.stdout, child.stderr])
    stream.setEncoding('utf8').on('data', (text: string) => said.push(text))
  await once(child, 'close')
  return { code: child.exitCode, said: said.join('') }
}

/** The same with somebody at its terminal, who types this. Only Linux has a `script` that can do it. */
const atTerminal = async (folder: string, typed: string, env: object): Promise<string> => {
  const command = `${NODE} harbour.js build`
  const child = spawn('script', ['-qec', command, '/dev/null'], {
    cwd: folder,
    env: { ...at(folder), ...env },
  })
  const said: string[] = []
  child.stdout.setEncoding('utf8').on('data', (text: string) => {
    said.push(text)
    if (text.includes('[y/N]')) child.stdin.write(typed)
  })
  await once(child, 'close')
  return said.join('')
}

/** Starts the server, once it listens. */
const serves = async (folder: string, env: object) => {
  const child = spawn(NODE, ['harbour.js'], { cwd: folder, env: { ...CLEAN, ...env } })
  onTestFinished(() => void child.kill())
  const port = await new Promise((then) => child.stdout.setEncoding('utf8').once('data', then))
  return {
    child,
    ask: (path: string) => fetch(`http://127.0.0.1:${String(port).trim()}${path}`),
  }
}

const PATIENCE = { timeout: 10_000, interval: 20 }

beforeAll(async () => {
  ;[made] = await Promise.all([Package.pack(), Reflex.build()])
})

// docs/specs/009-sending/tool.md
describe('a tool with the package', { timeout: 20_000 }, () => {
  it('tells Reflex of its runs in a pipeline, and ends as it would without', async () => {
    const folder = await repository(TOOL)
    const { to, came } = await reflexFor(folder)
    const tool = runsIn(folder)
    const built = await tool(['build', 'secret'], { CI: 'true', TO: to })
    await vi.waitFor(() => expect(came).toHaveLength(1), PATIENCE)
    const crash = await tool(['crash'], { CI: 'true', TO: to })
    await vi.waitFor(() => expect(came).toHaveLength(2), PATIENCE)
    const leave = await tool(['leave'], { CI: 'true', TO: to })
    await vi.waitFor(() => expect(came).toHaveLength(3), PATIENCE)

    expect([built, crash, leave].map(({ code }) => code)).toEqual([0, 1, 3])
    expect(built.said).toContain('REFLEX_TELEMETRY=0 turns that off')
    expect(crash.said).toContain("open '/secret'")
    expect(came.map(({ status }) => status)).toEqual([204, 204, 204])
    expect(JSON.stringify(came)).not.toMatch(/secret|studio|tug/i)
    const machine = { place: 'machine', version: '4.8.1', by: 'pipeline', runs: 1 }
    const number = await SharedNumber.of('harbour', 'git.example/studio/harbour')
    const tug = await SharedNumber.of('harbour', 'git.example/studio/harbour/ships/tug')
    expect(came.map(({ message }) => message)).toMatchObject([
      {
        ...machine,
        events: [
          ['run', 'command', 'build'],
          ['run', 'end', 'well'],
          ['ship', 'load', 'coal'],
        ],
        errors: [],
        repository: { way: 'pipeline', number, folders: [tug] },
      },
      {
        ...machine,
        events: [
          ['run', 'command', 'crash'],
          ['run', 'end', 'badly'],
        ],
        errors: [{ step: 'load', words: 'ENOENT: no such file or directory' }],
      },
      {
        ...machine,
        events: [
          ['run', 'command', 'leave'],
          ['run', 'end', 'badly'],
        ],
      },
    ])
  })

  it.runIf(process.platform === 'linux')(
    'asks a person once, and remembers the answer',
    async () => {
      const folder = await repository(TOOL)
      const { to, came } = await reflexFor(folder)
      const answer = join(folder, '.config/reflex/harbour')

      expect(await atTerminal(folder, '\n', { TO: to })).toContain('May harbour tell its makers')
      expect(await readFile(answer, 'utf8')).toBe('off\n')
      expect(await atTerminal(folder, 'y\n', { TO: to })).not.toContain('May harbour')
      await writeFile(answer, '')
      expect(await atTerminal(folder, 'y\n', { TO: to })).toContain('May harbour tell its makers')
      expect(await readFile(answer, 'utf8')).toBe('on\n')
      await vi.waitFor(() => expect(came).toHaveLength(1), PATIENCE)
      expect(came).toMatchObject([{ message: { by: 'person', repository: { way: 'terminal' } } }])

      expect((await runsIn(folder)(['off'], { TO: to })).said).toBe('true true false\n')
      expect(await readFile(answer, 'utf8')).toBe('off\n')
    },
  )

  it('shows what it would send, and sends nothing', async () => {
    const folder = await repository(TOOL)
    const TO = 'http://127.0.0.1:9/harbour'
    const { code, said } = await runsIn(folder)(['build'], { REFLEX_TELEMETRY: 'print', TO })

    expect(code).toBe(0)
    expect(said).toMatch(/^This would be sent to http:\/\/127\.0\.0\.1:9\/harbour:\n\{/)
    expect(JSON.parse(said.slice(said.indexOf('{')))).toMatchObject({ by: 'person', runs: 1 })
  })

  it('sends nothing when nobody was asked, when it is off, and without a Reflex', async () => {
    const folder = await repository(TOOL)
    const { to, came } = await reflexFor(folder)
    const tool = runsIn(folder)
    const quiet = [
      { TO: to },
      { TO: to, CLAUDECODE: '1' },
      { TO: to, CI: '1', REFLEX_TELEMETRY: '0' },
      { TO: to, CI: '1', NODE_ENV: 'test' },
      { CI: '1' },
      { TO: new URL('/', to).href, CI: '1' },
    ]
    for (const env of quiet) expect(await tool(['build'], env)).toEqual({ code: 0, said: '' })
    // What a run hands over comes in order, so this one came last.
    await tool(['leave'], { TO: to, CI: '1' })
    await vi.waitFor(() => expect(came).not.toHaveLength(0), PATIENCE)

    expect(came).toMatchObject([{ message: { events: [['run', 'command', 'leave'], {}] } }])
  })
})

// docs/specs/009-sending/server.md
describe('a server with the package', { timeout: 20_000 }, () => {
  it('tells what it answers and what breaks, down to the crash that ends it', async () => {
    const folder = await repository(SERVER)
    const { to, came } = await reflexFor(folder)
    const { ask, child } = await serves(folder, { TO: to })
    const ended = once(child, 'close')

    await Promise.all(['/', '/orders?who=me', '/orders/caught'].map(ask))
    await vi.waitFor(() => expect(came).toHaveLength(1), PATIENCE)
    await ask('/')
    await ask('/orders/crash').catch(() => null)
    expect((await ended)[0]).toBe(1)
    await vi.waitFor(() => expect(came).toHaveLength(2), PATIENCE)

    expect(came.map(({ status }) => status)).toEqual([204, 204])
    expect(JSON.stringify(came)).not.toMatch(/who|caught|crash/)
    const step = '/orders/[order]'
    expect(came.map(({ message }) => message)).toMatchObject([
      { place: 'server', runs: 3 },
      { place: 'server', runs: 1, errors: [{ step, words: 'Unexpected end of JSON input' }] },
    ])
    const told = Object.assign({ errors: [] }, came[0]?.message).errors.map((error) =>
      JSON.stringify(error, ['step', 'words']),
    )
    expect(told.toSorted()).toEqual([
      '{"step":"/orders"}',
      '{"step":"/orders/[order]","words":"[name] is not a function"}',
    ])
  })

  it('tells of another version apart, and nothing while it is off', async () => {
    const folder = await repository(SERVER)
    const { to, came } = await reflexFor(folder)
    const said: string[] = []
    const { ask, child } = await serves(folder, { TO: to })
    child.stdout.on('data', (text: string) => said.push(text))
    await ask('/off')
    await ask('/orders/caught')
    await ask('/on')
    await ask('/of-another')
    await vi.waitFor(() => expect(came).toHaveLength(2), PATIENCE)
    child.kill()

    expect(said.join('')).toBe('true true false\ntrue true\n')
    expect(came.map(({ status }) => status)).toEqual([204, 204])
    const messages = came.map(({ message }) => message)
    expect(messages).toContainEqual(expect.objectContaining({ version: '4.7.0', runs: 1 }))
    // The answer of 500 to the request that told of the other one is an error of this server.
    expect(messages).toContainEqual(expect.objectContaining({ version: '4.8.1', runs: 2 }))
    expect(JSON.stringify(came)).not.toContain('is not a function')
  })

  it.each([
    ['the folder that it starts in', '', ['src/cranes.ts:12:3']],
    ['a folder that its makers name', 'src', ['cranes.ts:12:3']],
    ['another folder', 'ships', undefined],
  ])('tells the line of its source below %s', async (_, FOLDER, line) => {
    const folder = await repository(SERVER)
    const { to, came } = await reflexFor(folder)
    const { ask, child } = await serves(folder, { TO: to, ...(FOLDER !== '' && { FOLDER }) })
    await ask('/orders/in-source')
    await vi.waitFor(() => expect(came).toHaveLength(1), PATIENCE)
    child.kill()

    expect(came[0]?.status).toBe(204)
    expect(Object.assign({ errors: [] }, came[0]?.message).errors).toEqual([
      expect.objectContaining({ step: '/orders/[order]', ...(line && { at: line }) }),
    ])
    expect(JSON.stringify(came).includes('cranes')).toBe(line !== undefined)
  })

  // Windows has no such signal.
  it.skipIf(process.platform === 'win32')('has told all once its end is done', async () => {
    const folder = await repository(SERVER)
    const { to, came } = await reflexFor(folder)
    const { ask, child } = await serves(folder, { TO: to })
    await ask('/')
    const ended = once(child, 'close')
    child.kill('SIGUSR2')

    // Killed outright right after it, so nothing else can have told this.
    expect(await ended).toEqual([null, 'SIGKILL'])
    expect(came).toMatchObject([
      { status: 204, message: { runs: 1, events: [['ship', 'load', 'coal']] } },
    ])
  })

  it('tells what an agent caused apart, and that error only once', async () => {
    const folder = await repository(SERVER)
    const { to, came } = await reflexFor(folder)
    const { ask, child } = await serves(folder, { TO: to })
    await ask('/by-agent')
    await vi.waitFor(() => expect(came.length).toBeGreaterThan(0), PATIENCE)
    child.kill('SIGTERM')

    expect(came).toMatchObject([
      { status: 204, message: { by: 'agent', runs: 0, errors: [{ step: '/orders' }] } },
    ])
  })

  it.each([['0'], ['off']])('is turned on by nothing when it runs with %s', async (word) => {
    const folder = await repository(SERVER)
    const { to } = await reflexFor(folder)
    const { ask, child } = await serves(folder, { TO: to, REFLEX_TELEMETRY: word })
    const answer = new Promise((then) => child.stdout.once('data', then))
    await ask('/on')
    child.kill()

    expect(await answer).toBe('false false\n')
  })
})
