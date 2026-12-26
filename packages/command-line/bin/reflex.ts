import { randomBytes } from 'node:crypto'
import { text } from 'node:stream/consumers'
import { setTimeout as wait } from 'node:timers/promises'
import { run } from '../src/run.ts'

process.exitCode = await run(process.argv.slice(2), {
  env: process.env,
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  ask: fetch,
  piped: () => text(process.stdin),
  say: (words) => process.stdout.write(`${words}\n`),
  complain: (words) => process.stderr.write(`${words}\n`),
  wait,
  nameOfItsOwn: () => `agent-${randomBytes(3).toString('hex')}`,
})
