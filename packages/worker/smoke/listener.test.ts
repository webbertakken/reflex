import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

const vocabulary = { users: 'visits', steps: ['pull'] }
const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }

const DID_NOT_HEAR = /did not hear of a new task/g

beforeAll(async () => {
  await Reflex.build()
})

// docs/specs/008-tasks/tasks.md, "Whoever listens". `workerd` reaches no address of this machine,
// so what a listener hears is tried in `listener.test.ts`, and here that a Reflex goes on trying.
describe('a hosted Reflex', () => {
  it('tells of a new task again when nobody heard it', async () => {
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.hostedIn(folder, { REFLEX_ADDRESS: 'https://reflex.example' })
    const first = await Reflex.start(data, folder)
    onTestFinished(first.stop)
    const { makers: headers } = await first.openAccount()
    await first.ask('PUT', '/mona/harbour', { body: vocabulary, headers })
    await first.stop()
    const accounts = await Reflex.onlyOneIn(data, 'Accounts')
    accounts
      .prepare('INSERT INTO listeners SELECT id, ?, ? FROM accounts')
      .run('https://127.0.0.1:9/new-task', `whsec_${Buffer.alloc(24, 7).toString('base64')}`)
    accounts.close()

    const reflex = await Reflex.start(data, folder)
    onTestFinished(reflex.stop)
    await reflex.ask('POST', '/mona/harbour', { body: { ...visit, errors: [{ step: 'pull' }] } })
    await reflex.ask('POST', '/mona/harbour/1', { body: 'does=repair', headers })
    await expect.poll(() => reflex.said().match(DID_NOT_HEAR)).toHaveLength(1)
    expect(reflex.said()).toContain('"project":"mona/harbour"')
    await reflex.stop()

    const projects = join(data, 'reflex-Project')
    const alarms = new DatabaseSync(join(projects, 'metadata.sqlite'))
    const [alarm] = alarms.prepare('SELECT scheduled_time / 1000000 AS at FROM _cf_ALARM').all()
    expect(Number(alarm?.['at']) - Date.now()).toBeLessThanOrEqual(60_000)

    // The same as a minute later: the alarm rings.
    const [file] = (await readdir(projects)).filter((name) => /^[\da-f]+\.sqlite$/.test(name))
    const project = new DatabaseSync(join(projects, String(file)))
    project.exec('UPDATE _cf_METADATA SET value = 1 WHERE key = 1')
    alarms.exec('UPDATE _cf_ALARM SET scheduled_time = 1')
    for (const database of [project, alarms]) database.close()

    const later = await Reflex.start(data, folder)
    onTestFinished(later.stop)
    await expect.poll(() => later.said().match(DID_NOT_HEAR), { timeout: 10_000 }).toHaveLength(1)
  })
})
