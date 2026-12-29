import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chmod, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { NODE, Package, type Packed } from './package.ts'
import { Reflex } from './reflex.ts'

let made: Packed
beforeAll(async () => {
  ;[made] = await Promise.all([Package.pack(), Reflex.build()])
})

/** A Reflex with one task, and the command that does its work with this in the place of the agent. */
const withWork = async (agent: string) => {
  const reflex = await Reflex.start(await Reflex.newFolder())
  onTestFinished(reflex.stop)
  await reflex.ask('PUT', '/harbour', { body: { users: 'visits', steps: ['pull'] } })
  const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }
  await reflex.ask('POST', '/harbour', { body: { ...visit, errors: [{ step: 'pull' }] } })
  await reflex.ask('POST', '/harbour/1', { body: 'does=repair' })

  const folder = await Reflex.newFolder()
  const program = join(folder, 'mender')
  await writeFile(program, `#!${NODE}\nif (process.env.REFLEX_TASK) {${agent}\n}\n`)
  await chmod(program, 0o755)

  const env = { ...process.env, REFLEX_URL: reflex.address, REFLEX_COMMAND: made.command }
  const child = spawn(NODE, [made.command, 'work', 'harbour', '--', program, 'a "word"'], {
    env,
    cwd: folder,
  })
  const ended = once(child, 'exit')
  onTestFinished(async () => {
    child.kill()
    await ended
  })
  const text = async () =>
    (await reflex.ask('GET', '/harbour/1', { headers: { accept: 'text/markdown' } }))[1]
  return { child, ended, text, told: () => readFile(join(folder, 'told.json'), 'utf8') }
}

// docs/specs/012-command-line/commands.md, "Work that starts by itself"
describe.skipIf(process.platform === 'win32')('work that starts by itself', () => {
  it('hands a task to a program, with its brief as one word, and that ends it', async () => {
    const { text, told } = await withWork(`
      const { execFileSync } = require('node:child_process')
      const { writeFileSync } = require('node:fs')
      writeFileSync('told.json', JSON.stringify(process.argv.slice(2)))
      const { REFLEX_COMMAND, REFLEX_TASK } = process.env
      execFileSync(process.execPath, [REFLEX_COMMAND, 'done', REFLEX_TASK, '1.0.5'])`)

    await expect.poll(text, { timeout: 5000 }).toContain('1.0.5')
    const words: unknown = JSON.parse(await told())
    expect(words).toEqual([
      'a "word"',
      expect.stringMatching(
        /^Do one task from the queue of Reflex: harbour\/1\n[^]*\n# Do a task\n/,
      ),
    ])
  })

  it('ends when it is stopped just as its agent ends', async () => {
    const { child, ended, told } = await withWork(`
      require('node:fs').writeFileSync('told.json', String(process.pid))`)
    await expect.poll(() => told().catch(() => ''), { timeout: 5000 }).not.toBe('')

    const agent = Number(await told())
    const isGone = () => {
      try {
        return !process.kill(agent, 0)
      } catch {
        return true
      }
    }
    // Without a pause, for a stop used to be lost within a millisecond of this.
    while (!isGone());
    child.kill()

    expect(await ended).toEqual([143, null])
  })

  it('stops its agent when it is stopped itself', async () => {
    const { child, ended, told } = await withWork(`
      require('node:fs').writeFileSync('told.json', String(process.pid))
      setInterval(() => {}, 1000)`)
    await expect.poll(() => told().catch(() => ''), { timeout: 5000 }).not.toBe('')

    child.kill()
    await ended

    const isThere = async () => {
      try {
        return process.kill(Number(await told()), 0)
      } catch {
        return false
      }
    }
    await expect.poll(isThere).toBe(false)
  })
})
