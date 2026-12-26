import { execFile } from 'node:child_process'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import { build } from 'rolldown'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import config from '../../command-line/rolldown.config.ts'
import { Reflex } from './reflex.ts'

const tool = resolve(import.meta.dirname, '../../command-line')

const vocabulary = { users: 'visits', steps: ['pull'] }
const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }

beforeAll(async () => {
  await Promise.all([Reflex.build(), build({ ...config, cwd: tool })])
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
      (await promisify(execFile)(process.execPath, [`${tool}/dist/reflex.js`, ...args], { env }))
        .stdout

    expect(await run('list')).toContain(
      '- harbour/1, waiting: An unknown error in the step "pull".',
    )
    expect(await run('take', 'harbour/1')).toMatch(/^harbour\/1 is yours[^]*\n\n# An unknown error/)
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
