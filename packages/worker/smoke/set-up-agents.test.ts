import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { NODE, Package, type Packed } from './package.ts'
import { Reflex } from './reflex.ts'

const steps = resolve(import.meta.dirname, '../../../docs/instructions/set-up-agents.md')

let made: Packed
beforeAll(async () => {
  ;[made] = await Promise.all([Package.pack(), Reflex.build()])
})

/** Runs the script of the steps until it has nothing to start, with this in the place of the agent. */
const runScript = async (address: string, agent: string): Promise<string> => {
  const [, script = ''] = /```bash\n([^]*?)```/.exec(await readFile(steps, 'utf8')) ?? []
  const folder = await Reflex.newFolder()
  const programs = join(folder, 'programs')
  await mkdir(programs)
  const reflex = `"${NODE}" "${made.command}"`
  const stands = {
    npx: `shift 2; exec ${reflex} "$@"`,
    claude: `reflex() { ${reflex} "$@"; }; ${agent}`,
    sleep: 'kill "$PPID"',
  }
  for (const [name, does] of Object.entries(stands)) {
    await writeFile(join(programs, name), `#!/usr/bin/env bash\n${does}\n`)
    await chmod(join(programs, name), 0o755)
  }
  await writeFile(join(folder, 'run.sh'), script.replace('mona/harbour', 'harbour'))

  const env = {
    ...process.env,
    PATH: `${programs}:${process.env['PATH']}`,
    REFLEX_URL: address,
  }
  await once(spawn('bash', ['run.sh'], { cwd: folder, env }), 'exit')
  return readFile(join(folder, 'started.txt'), 'utf8')
}

const withTwoTasks = async () => {
  const reflex = await Reflex.start(await Reflex.newFolder())
  onTestFinished(reflex.stop)
  await reflex.ask('PUT', '/harbour', { body: { users: 'visits', steps: ['pull', 'push'] } })
  const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }
  const errors = [{ step: 'pull' }, { step: 'push' }]
  await reflex.ask('POST', '/harbour', { body: { ...visit, errors } })
  for (const number of [1, 2])
    await reflex.ask('POST', `/harbour/${number}`, { body: 'does=repair' })
  return reflex
}

// docs/instructions/set-up-agents.md, "A script that waits"
describe('the script that waits for a task', () => {
  it('starts one agent for each, and none again for what was given back', async () => {
    const { address, ask } = await withTwoTasks()

    const started = await runScript(
      address,
      'task=$(echo "$2" | cut -d" " -f4); reflex take "$task" && reflex back "$task" "Not mine."',
    )

    expect(started.trim().split('\n').toSorted()).toEqual(['harbour/1', 'harbour/2'])
    expect((await ask('GET', '/harbour/1', { headers: { accept: 'text/markdown' } }))[1]).toContain(
      'Not mine.',
    )
  })

  it('stops after three times when an agent does not even take it', async () => {
    const { address } = await withTwoTasks()

    const started = (await runScript(address, 'exit 1')).trim().split('\n')

    expect(started.toSorted()).toEqual([
      ...Array.from({ length: 3 }, () => 'harbour/1'),
      ...Array.from({ length: 3 }, () => 'harbour/2'),
    ])
  })
})
