import { randomBytes } from 'node:crypto'
import { access, glob, readFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { text } from 'node:stream/consumers'
import { setTimeout as wait } from 'node:timers/promises'
import { run } from '../src/run.ts'

/** The folder is the root of the site, so a file there has the path that a browser knows it by. */
async function* mapsIn(folder: string) {
  await access(folder)
  for await (const path of glob('**/*.{js,mjs,cjs}.map', { cwd: folder })) {
    const file = path.slice(0, -'.map'.length).replaceAll(sep, '/')
    yield { file, text: await readFile(join(folder, path), 'utf8') }
  }
}

process.exitCode = await run(process.argv.slice(2), {
  env: process.env,
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  ask: fetch,
  piped: () => text(process.stdin),
  mapsIn,
  say: (words) => process.stdout.write(`${words}\n`),
  complain: (words) => process.stderr.write(`${words}\n`),
  wait,
  nameOfItsOwn: () => `agent-${randomBytes(3).toString('hex')}`,
})
