import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

const DAY = 86_400_000

const vocabulary = { users: 'visits', steps: ['pull'] }
const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }

const alarmsOf = (data: string, kind: 'Project' | 'Accounts') =>
  new DatabaseSync(join(data, `reflex-${kind}`, 'metadata.sqlite'))

beforeAll(() => Reflex.build())

// docs/specs/014-accounts/accounts.md, "When it ends"
describe('an account that somebody ends', { timeout: 30_000 }, () => {
  it('can be taken along first, and leaves nothing behind after 30 days', async () => {
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.hostedIn(folder, { REFLEX_GITHUB_ID: 'an app', REFLEX_GITHUB_SECRET: 'a secret' })
    const start = async () => {
      const reflex = await Reflex.start(data, folder)
      onTestFinished(reflex.stop)
      return reflex
    }
    const first = await start()
    const { makers } = await first.openAccount()
    await first.ask('PUT', '/mona/harbour', { body: vocabulary, headers: makers })
    await first.ask('POST', '/mona/harbour', { body: { ...visit, errors: [{ step: 'pull' }] } })
    await first.stop()
    const { name, value } = await Reflex.signIn(data, { isLetIn: true })
    // More than one piece of it.
    const filled = await Reflex.onlyOneIn(data, 'Project')
    filled.exec(
      `INSERT INTO visitors WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 3000)
      SELECT i % 7, 'word ' || i, 1 FROM n`,
    )
    filled.close()

    const reflex = await start()
    const cookie = `${name}=${value}`
    const json = await reflex.ask('GET', '/mona/harbour/kept.json', { headers: { cookie } })
    expect(json[0]).toBe(200)
    const kept: unknown = JSON.parse(json[1])
    expect(kept).toMatchObject({ problems: [{ step: 'pull' }], runs: [{ person: 3 }] })
    expect(kept).toHaveProperty('visitors.length', 3000)

    const ended = await fetch(`${reflex.address}/mona`, {
      method: 'POST',
      headers: { cookie, origin: reflex.address },
      body: new URLSearchParams({ does: 'end', what: 'mona' }),
      redirect: 'manual',
    })
    expect(ended.status).toBe(303)
    expect((await reflex.ask('GET', '/mona', { headers: { cookie } }))[1]).toContain(
      '# mona was ended.',
    )
    expect((await reflex.ask('GET', '/mona', { headers: makers }))[0]).toBe(401)
    await reflex.stop()

    const alarms = alarmsOf(data, 'Accounts')
    const [alarm] = alarms.prepare('SELECT scheduled_time / 1000000 AS at FROM _cf_ALARM').all()
    expect(Math.abs(Number(alarm?.['at']) - Date.now() - 30 * DAY)).toBeLessThan(60_000)

    // The same 30 days later: the alarm rings.
    const accounts = await Reflex.onlyOneIn(data, 'Accounts')
    accounts.exec(`UPDATE accounts SET ended = ended - ${30 * DAY}`)
    accounts.exec('UPDATE _cf_METADATA SET value = 1 WHERE key = 1')
    alarms.exec('UPDATE _cf_ALARM SET scheduled_time = 1')
    for (const database of [accounts, alarms]) database.close()

    const later = await start()
    await expect
      .poll(later.said, { timeout: 10_000 })
      .toContain('an account that was ended is gone')
    expect(later.said()).toContain('"project":"mona/harbour"')
    await later.openAccount()
    await later.stop()

    const project = await Reflex.onlyOneIn(data, 'Project')
    expect(
      project
        .prepare(`SELECT name FROM sqlite_master WHERE name NOT LIKE '\\_cf%' ESCAPE '\\'`)
        .all(),
    ).toEqual([])
    expect(alarmsOf(data, 'Project').prepare('SELECT * FROM _cf_ALARM').all()).toEqual([])
  })
})
