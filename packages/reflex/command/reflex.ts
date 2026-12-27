#!/usr/bin/env node
import { randomBytes } from 'node:crypto'
import { access, glob, readFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { text } from 'node:stream/consumers'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { run } from '../src/command/run.ts'

/** The folder is the root of the site, so a file there has the path that a browser knows it by. */
async function* mapsIn(folder: string) {
  await access(folder)
  for await (const path of glob('**/*.{js,mjs,cjs}.map', { cwd: folder })) {
    const file = path.slice(0, -'.map'.length).replaceAll(sep, '/')
    yield { file, text: await readFile(join(folder, path), 'utf8') }
  }
}

/** Node reads a module as it is, also one in TypeScript, as long as that has types alone beside its code. */
const vocabularyIn = async (file: string): Promise<unknown> => {
  if (file.endsWith('.json')) return JSON.parse(await readFile(file, 'utf8'))
  const module: unknown = await import(pathToFileURL(resolve(file)).href)
  return typeof module === 'object' && module !== null && 'vocabulary' in module
    ? module.vocabulary
    : undefined
}

process.exitCode = await run(process.argv.slice(2), {
  env: process.env,
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  ask: fetch,
  piped: () => text(process.stdin),
  mapsIn,
  vocabularyIn,
  say: (words) => process.stdout.write(`${words}\n`),
  complain: (words) => process.stderr.write(`${words}\n`),
  wait,
  nameOfItsOwn: () => `agent-${randomBytes(3).toString('hex')}`,
})
