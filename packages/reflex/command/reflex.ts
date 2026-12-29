#!/usr/bin/env node
import { randomBytes } from 'node:crypto'
import { access, glob, readFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { text } from 'node:stream/consumers'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import type { Written } from '../src/command/command.ts'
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
  const module: unknown = await import(pathToFileURL(resolve(file)).href)
  if (typeof module !== 'object' || module === null) return undefined
  if (what === 'vocabulary') return 'vocabulary' in module ? module.vocabulary : undefined
  if (!('names' in module)) return undefined
  return { names: module.names, groups: 'groups' in module ? module.groups : undefined }
}

process.exitCode = await run(process.argv.slice(2), {
  env: process.env,
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  ask: fetch,
  piped: () => text(process.stdin),
  mapsIn,
  writtenIn,
  say: (words) => process.stdout.write(`${words}\n`),
  complain: (words) => process.stderr.write(`${words}\n`),
  wait,
  nameOfItsOwn: () => `agent-${randomBytes(3).toString('hex')}`,
})
