import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const vocabulary = { users: 'visits', steps: ['pull'], platforms: ['ubuntu'] }
const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }

const start = async (data: string, folder?: string) => {
  const reflex = await Reflex.start(data, folder)
  onTestFinished(reflex.stop)
  return reflex
}

beforeAll(async () => {
  await Reflex.build()
})

describe('a Reflex at home', () => {
  it('counts what it is told, and still knows it after a restart', async () => {
    const data = await Reflex.newFolder()
    const reflex = await start(data)
    const line = { at: Date.now(), level: 'error', from: 'api', line: 'connect ECONNREFUSED' }

    expect(await reflex.ask('PUT', '/harbour', { body: vocabulary })).toEqual([204, ''])
    expect(
      await reflex.ask('POST', '/harbour', {
        body: { ...visit, errors: [{ step: 'pull' }], logs: [line] },
      }),
    ).toEqual([204, ''])
    expect(await reflex.ask('POST', '/harbour', { body: { place: 'nowhere' } })).toEqual([
      400,
      'place has to be machine, browser or server',
    ])
    await reflex.stop()

    const again = await start(data)
    const lines = await again.ask('GET', '/harbour/logs?words=refused&since=2026-01-01')
    const [status, page] = await again.ask('GET', '/')
    await again.stop()

    expect(lines).toEqual([
      200,
      expect.stringContaining(
        `\n${new Date(line.at).toISOString()} error api: connect ECONNREFUSED\n`,
      ),
    ])
    expect(status).toBe(200)
    expect(page).toContain('# harbour is quiet again. Nothing needs you now.\n')
    expect(page).toContain('- harbour/1: Something went wrong in the step "pull".\n')
  })

  // The pledge says that errors go after 30 days, also those of a project that never speaks again.
  it('wakes by itself to forget, at least once a day while there is something to forget', async () => {
    const data = await Reflex.newFolder()
    const folder = join(data, 'reflex-Project')
    const reflex = await start(data)
    await reflex.ask('PUT', '/harbour', { body: vocabulary })
    await reflex.ask('POST', '/harbour', { body: { ...visit, errors: [{ step: 'pull' }] } })
    await reflex.stop()

    const alarms = new DatabaseSync(join(folder, 'metadata.sqlite'))
    const ringsIn = () => {
      const [alarm] = alarms.prepare('SELECT scheduled_time / 1000000 AS at FROM _cf_ALARM').all()
      return Number(alarm?.['at']) - Date.now()
    }
    expect(ringsIn()).toBeGreaterThan(DAY - HOUR)
    expect(ringsIn()).toBeLessThanOrEqual(DAY)

    // The same moment 31 days later: the error is that old, and the alarm rings.
    const project = await Reflex.onlyOneIn(data, 'Project')
    project.exec(`UPDATE errors SET began = began - ${31 * DAY}`)
    project.exec('UPDATE _cf_METADATA SET value = 1 WHERE key = 1')
    alarms.exec('UPDATE _cf_ALARM SET scheduled_time = 1')
    for (const database of [project, alarms]) database.close()

    const later = await start(data)
    await expect.poll(later.said, { timeout: 10_000 }).toContain('is forgotten')
    await later.stop()

    project.open()
    expect(project.prepare('SELECT began FROM errors').all()).toEqual([{ began: 0 }])
  })

  it('brings the tables of an older one up to date, and refuses those of a newer one', async () => {
    const data = await Reflex.newFolder()
    const reflex = await start(data)
    await reflex.ask('PUT', '/harbour', { body: vocabulary })
    await reflex.ask('POST', '/harbour', { body: visit })
    await reflex.stop()

    const project = await Reflex.onlyOneIn(data, 'Project')
    project.exec(
      'DROP TABLE tables; DROP TABLE messages; DROP TABLE seen_on; DROP TABLE spots; DROP TABLE maps; DROP TABLE mapped; DROP TABLE blocks; DROP TABLE former_words; DROP TABLE known_events; DROP TABLE left_events; DROP TABLE left_out; DROP TABLE earlier; DROP TABLE names; DROP TABLE steps_called; DROP TABLE closings; DROP TABLE sources; DROP TABLE code_folder; DROP TABLE line_minutes; DROP TABLE line_quarters; DROP TABLE line_hours; DROP TABLE faults; DROP TABLE not_kept; DROP TABLE batches; DROP TABLE rounds; DROP TABLE measurements; DROP TABLE measured; DROP TABLE face; ALTER TABLE whys DROP COLUMN measured; ALTER TABLE about DROP COLUMN autofix; DROP TABLE reports; DROP TABLE answers; DROP TABLE report_pictures; DROP TABLE report_points; DROP TABLE notes; DROP TABLE note_signals; DROP INDEX tasks_by_report; ALTER TABLE tasks DROP COLUMN report; ALTER TABLE tasks DROP COLUMN told',
    )
    project.close()

    const newer = await start(data)
    const [status, page] = await newer.ask('GET', '/harbour')
    await newer.stop()
    expect([status, page]).toEqual([
      200,
      expect.stringMatching(/The last message came (?:just now|\d+ seconds? ago)\./),
    ])
    expect(newer.said()).toContain('tables of a project went from number 2 to 33')

    project.open()
    project.exec('UPDATE tables SET number = 99')
    project.close()

    const older = await start(data)
    const answers = [await older.ask('GET', '/harbour'), await older.ask('GET', '/')]
    await older.stop()
    expect(answers).toEqual([
      [500, 'Something broke here. It is written down.'],
      [200, expect.stringContaining('- harbour, no answer: ')],
    ])
    expect(older.said()).toContain('these tables are number 99, of a newer Reflex')
  })
})

describe('a Reflex at home with keys', () => {
  it('keeps lines for as long as it is told, in the room that it is told', async () => {
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.hostedIn(folder, {
      AT_HOME: 'with keys',
      REFLEX_LINES_DAYS: '60',
      REFLEX_LINES_GB: 'much',
    })
    const reflex = await start(data, folder)
    const { makers: headers } = await reflex.openAccount()
    const line = { at: Date.now() - 40 * 86_400_000, level: 'error', from: 'api', line: 'no room' }

    await reflex.ask('PUT', '/mona/harbour', { body: vocabulary, headers })
    const answers = [
      await reflex.ask('POST', '/mona/harbour', { body: { ...visit, logs: [line] }, headers }),
      await reflex.ask('PUT', '/mona/harbour/sources', { body: { lasting: ['api'] }, headers }),
      await reflex.ask('GET', '/mona/harbour/logs'),
      await reflex.ask('GET', '/mona/harbour/logs?since=2026-01-01', { headers }),
    ]
    await reflex.stop()

    expect(answers).toEqual([
      [204, ''],
      [204, ''],
      [401, 'This takes the key of its makers.'],
      [200, expect.stringContaining('error api: no room')],
    ])
    expect(reflex.said()).toContain('REFLEX_LINES_GB')
  })
})

describe('a hosted Reflex', () => {
  it('opens to the key of an account alone, and has no logs', async () => {
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.hostedIn(folder)
    const reflex = await start(data, folder)
    const { makers: headers } = await reflex.openAccount()
    const line = { at: Date.now(), level: 'error', from: 'api', line: 'a word of a user' }

    const answers = [
      await reflex.ask('PUT', '/mona/harbour', { body: vocabulary }),
      await reflex.ask('PUT', '/mona/harbour', { body: vocabulary, headers }),
      await reflex.ask('POST', '/mona/harbour', { body: visit }),
      await reflex.ask('POST', '/mona/harbour', { body: { ...visit, logs: [line] } }),
      await reflex.ask('GET', '/mona/harbour/logs', { headers }),
    ]
    await reflex.stop()

    expect(answers).toEqual([
      [401, 'This takes the key of its makers.'],
      [204, ''],
      [204, ''],
      [400, 'logs has to go to a Reflex at home'],
      [404, 'There is nothing here.'],
    ])
    expect(reflex.said()).toContain('logs has to go to a Reflex at home')
    expect(reflex.said()).not.toContain('a word of a user')
  })

  it('takes so much a minute from a stranger, all of a site, and fills no log', async () => {
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.hostedIn(folder)
    const reflex = await start(data, folder)
    const { sites: site } = await reflex.openAccount()

    // The minute may end halfway, and then it takes as many again.
    const statuses = { stranger: new Set<number>(), site: new Set<number>() }
    for (let nth = 0; nth < 150; nth++) {
      const [ofStranger] = await reflex.ask('POST', '/mona/nowhere', { body: visit })
      const [ofSite] = await reflex.ask('POST', '/mona/nowhere', { body: visit, headers: site })
      statuses.stranger.add(ofStranger)
      statuses.site.add(ofSite)
    }
    await reflex.stop()

    expect(statuses).toEqual({ stranger: new Set([404, 429]), site: new Set([404]) })
    expect(reflex.said().split('\n').length).toBeLessThan(60)
  })
})
