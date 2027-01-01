#!/usr/bin/env node
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { access, constants, glob, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { delimiter, join, resolve, sep } from 'node:path'
import { text } from 'node:stream/consumers'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import own from '../package.json' with { type: 'json' }
import type { Written } from '../src/command/command.ts'
import type { Waiting } from '../src/command/note.ts'
import { run } from '../src/command/run.ts'
import { mapNamedIn, scriptsWithMaps } from '../src/command/source-map.ts'

/** The folder is the root of the site, so a file there has the path that a browser knows it by. */
async function* mapsIn(folder: string) {
  await access(folder)
  const named = new Map<string, string | null>()
  const maps: string[] = []
  for await (const path of glob('**/*.{js,mjs,cjs}{,.map}', { cwd: folder })) {
    const file = path.replaceAll(sep, '/')
    if (file.endsWith('.map')) maps.push(file)
    else named.set(file, mapNamedIn(file, await readFile(join(folder, path), 'utf8')))
  }
  for (const { file, map } of scriptsWithMaps(named, maps)) {
    yield { file, text: await readFile(join(folder, map), 'utf8') }
  }
}

/** Node reads a module as it is, also one in TypeScript, as long as that has types alone beside its code. */
const writtenIn = async (file: string, what: Written): Promise<unknown> => {
  if (file.endsWith('.json')) return JSON.parse(await readFile(file, 'utf8'))
  if (what === 'rounds') throw new Error('it has to end in .json')
  const module: unknown = await import(pathToFileURL(resolve(file)).href)
  if (typeof module !== 'object' || module === null) return undefined
  if (what === 'vocabulary') return 'vocabulary' in module ? module.vocabulary : undefined
  if (!('names' in module)) return undefined
  return {
    names: module.names,
    groups: 'groups' in module ? module.groups : undefined,
    timings: 'timings' in module ? module.timings : undefined,
    steps: 'steps' in module ? module.steps : undefined,
    changesAt: 'changesAt' in module ? module.changesAt : undefined,
    answersBy: 'answersBy' in module ? module.answersBy : undefined,
  }
}

const bytesIn = (file: string): Promise<string> => readFile(file, 'base64')

/** Notes that no Reflex took yet, for whoever wrote them alone: they may hold what Reflex would blank. */
const WAITING = join(
  process.env['XDG_STATE_HOME'] ?? join(homedir(), '.local', 'state'),
  'reflex',
  'notes',
)
const waiting: Waiting = {
  keep: async (words) => {
    await mkdir(WAITING, { recursive: true, mode: 0o700 })
    const file = `${Date.now()}-${randomBytes(3).toString('hex')}.json`
    await writeFile(join(WAITING, file), words, { mode: 0o600 })
  },
  all: async () => {
    const files = await readdir(WAITING).catch(() => [])
    return Promise.all(
      files
        .toSorted((one, other) => one.localeCompare(other))
        .map(async (file) => ({
          file,
          text: await readFile(join(WAITING, file), 'utf8'),
        })),
    )
  },
  drop: (file) => rm(join(WAITING, file), { force: true }),
}

/** What git says in the folder in which this runs, or null when it says no. */
const git = (...words: readonly string[]): Promise<string | null> =>
  new Promise((ends) => {
    execFile('git', words, (error, said) => ends(error === null ? said.trim() : null))
  })

/** A name with a slash is a file already, and any other one is looked for as a shell does. */
const has = async (program: string): Promise<boolean> => {
  const folders = program.includes('/') ? [''] : (process.env['PATH'] ?? '').split(delimiter)
  const found = await Promise.allSettled(
    folders.map((folder) => access(resolve(folder, program), constants.X_OK)),
  )
  return found.some(({ status }) => status === 'fulfilled')
}

/** The agent that runs, if any does. */
let agent: ChildProcess | null = null

/** Nobody would give its signs of life any more. */
const endWithAgent = () => {
  agent?.kill()
  process.exit(143)
}

/** Without a shell, so no word of the brief is ever a command. */
const start = (
  [program = '', ...words]: readonly string[],
  env: Readonly<Record<string, string>>,
  stop: AbortSignal,
): Promise<string> =>
  new Promise((ends) => {
    const child = spawn(program, words, {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'inherit', 'inherit'],
      signal: stop,
    })
    // One that does not listen to that is ended all the same.
    stop.addEventListener('abort', () => setTimeout(() => child.kill('SIGKILL'), 10_000).unref())
    // It stays once an agent ended, for a stop that came as it was taken away would be lost.
    if (agent === null) process.once('SIGTERM', endWithAgent)
    agent = child
    child.on('error', (error) => {
      if (!stop.aborted) ends(String(error))
    })
    child.on('exit', (code, signal) => ends(String(code ?? signal)))
  })

process.exitCode = await run(process.argv.slice(2), {
  env: process.env,
  version: own.version,
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  ask: fetch,
  piped: () => text(process.stdin),
  mapsIn,
  writtenIn,
  bytesIn,
  write: (file, bytes) => writeFile(file, bytes),
  git,
  waiting,
  say: (words) => process.stdout.write(`${words}\n`),
  complain: (words) => process.stderr.write(`${words}\n`),
  wait: (time, stop) =>
    wait(time, undefined, { signal: stop }).catch((error: unknown) => {
      if (!stop?.aborted) throw error
    }),
  now: Date.now,
  has,
  start,
  steps: () => readFile(new URL('do-a-task.md', import.meta.url), 'utf8'),
  nameOfItsOwn: () => `agent-${randomBytes(3).toString('hex')}`,
})
