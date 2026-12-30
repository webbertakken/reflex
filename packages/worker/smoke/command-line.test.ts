import { execFile } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { NODE, Package, type Packed } from './package.ts'
import { Reflex } from './reflex.ts'

const vocabulary = { users: 'visits', steps: ['pull'] }
const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }

let made: Packed
beforeAll(async () => {
  ;[made] = await Promise.all([Package.pack(), Reflex.build()])
})

// docs/specs/012-command-line/commands.md
describe('an agent at a terminal', () => {
  it('takes a repair from the queue, asks a person, and says where it is done', async () => {
    const reflex = await Reflex.start(await Reflex.newFolder())
    onTestFinished(reflex.stop)
    await reflex.ask('PUT', '/harbour', { body: vocabulary })
    await reflex.ask('POST', '/harbour', { body: { ...visit, errors: [{ step: 'pull' }] } })
    await reflex.ask('POST', '/harbour/1', { body: 'does=repair' })
    const env = { ...process.env, REFLEX_URL: reflex.address, REFLEX_AGENT: 'mender-1' }
    const run = async (...args: string[]) =>
      (await promisify(execFile)(NODE, [made.command, ...args], { env })).stdout

    expect(await run('list')).toContain(
      '- harbour/1, waiting: Something went wrong in the step "pull".',
    )
    expect(await run('take', 'harbour/1')).toMatch(
      /^harbour\/1 is yours[^]*\n\n# Something went wrong/,
    )
    const ask = ['ask', 'harbour/1', 'Which?', '--choice', 'Ours', '--choice', 'Theirs'] as const
    expect(await run(...ask)).toContain('Nobody has chosen yet.')
    await reflex.ask('POST', '/harbour/1', { body: 'does=choose&choice=1' })
    expect(await run(...ask, '--wait')).toContain('Somebody chose "Theirs".')
    expect(await run('done', 'harbour/1', '1.0.5')).toContain('said to be repaired in 1.0.5.')
    await expect(run('back', 'harbour/1', 'No.')).rejects.toMatchObject({
      code: 1,
      stderr: 'Nothing changed: it has ended.\n',
    })
  })
})

// docs/specs/006-counting/names.md, "How it reaches Reflex"
describe('the makers at a terminal', () => {
  it('hand over what a project may tell, and what its events are called, from one module', async () => {
    const reflex = await Reflex.start(await Reflex.newFolder())
    onTestFinished(reflex.stop)
    const file = join(await Reflex.newFolder(), 'words.mjs')
    await writeFile(
      file,
      `export const vocabulary = { users: 'visits', events: { ticket: { buy: ['day'], check: [] } } }
      export const names = [{ events: [['ticket', 'buy']], name: 'Tickets', means: 'Somebody bought one.' }]
      export const groups = [{ name: 'Counter', means: 'What is sold.', holds: ['Tickets'] }]`,
    )
    const env = { ...process.env, REFLEX_URL: reflex.address }
    const run = async (...args: string[]) =>
      (await promisify(execFile)(NODE, [made.command, ...args], { env })).stdout

    expect(await run('vocabulary', 'harbour', file)).toBe('Reflex knows what harbour may tell.\n')
    expect(await run('names', 'harbour', file)).toBe(
      'Events without a name: 1 of 2, such as ticket, check.\n',
    )
  })
})
