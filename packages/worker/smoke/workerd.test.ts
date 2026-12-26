import { readdir } from 'node:fs/promises'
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

/** The database of the only product in this folder. */
const onlyProductIn = async (folder: string): Promise<DatabaseSync> => {
  const files = (await readdir(folder)).filter((file) => /^[\da-f]+\.sqlite$/.test(file))
  return new DatabaseSync(join(folder, String(files)))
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
    const lines = await again.ask('GET', '/harbour/logs?words=refused')
    const [status, page] = await again.ask('GET', '/')
    await again.stop()

    expect(lines).toEqual([
      200,
      `${new Date(line.at).toISOString()} error api: connect ECONNREFUSED\n`,
    ])
    expect(status).toBe(200)
    expect(page).toContain('# One thing needs you.\n')
    expect(page).toContain('- harbour/1: An unknown error in the step "pull".\n')
  })

  // The pledge says that errors go after 30 days, also those of a product that never speaks again.
  it('wakes by itself to forget, at least once a day while there is something to forget', async () => {
    const data = await Reflex.newFolder()
    const folder = join(data, 'reflex-Product')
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
    const product = await onlyProductIn(folder)
    product.exec(`UPDATE errors SET began = began - ${31 * DAY}`)
    product.exec('UPDATE _cf_METADATA SET value = 1 WHERE key = 1')
    alarms.exec('UPDATE _cf_ALARM SET scheduled_time = 1')
    for (const database of [product, alarms]) database.close()

    const later = await start(data)
    await expect.poll(later.said, { timeout: 10_000 }).toContain('is forgotten')
    await later.stop()

    product.open()
    expect(product.prepare('SELECT began FROM errors').all()).toEqual([{ began: 0 }])
  })

  it('brings the tables of an older one up to date, and refuses those of a newer one', async () => {
    const data = await Reflex.newFolder()
    const folder = join(data, 'reflex-Product')
    const reflex = await start(data)
    await reflex.ask('PUT', '/harbour', { body: vocabulary })
    await reflex.ask('POST', '/harbour', { body: visit })
    await reflex.stop()

    const product = await onlyProductIn(folder)
    product.exec('DROP TABLE tables; ALTER TABLE tasks DROP COLUMN told')
    product.close()

    const newer = await start(data)
    const [status, page] = await newer.ask('GET', '/harbour')
    await newer.stop()
    expect([status, page]).toEqual([
      200,
      expect.stringContaining('The last message came just now.'),
    ])
    expect(newer.said()).toContain('its tables went from number 2 to 4')

    product.open()
    product.exec('UPDATE tables SET number = 99')
    product.close()

    const older = await start(data)
    const answers = [await older.ask('GET', '/harbour'), await older.ask('GET', '/')]
    await older.stop()
    expect(answers).toEqual([
      [500, 'Something broke here. It is written down.'],
      [200, expect.stringContaining('Harbour did not answer')],
    ])
    expect(older.said()).toContain('these tables are number 99, of a newer Reflex')
  })
})

describe('a hosted Reflex', () => {
  it('opens to its key alone, and has no logs', async () => {
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.toldIn(folder, { REFLEX_KEY: 'a key' })
    const reflex = await start(data, folder)
    const headers = { authorization: 'Bearer a key' }
    const line = { at: Date.now(), level: 'error', from: 'api', line: 'a word of a user' }

    const answers = [
      await reflex.ask('PUT', '/harbour', { body: vocabulary }),
      await reflex.ask('PUT', '/harbour', { body: vocabulary, headers }),
      await reflex.ask('POST', '/harbour', { body: visit }),
      await reflex.ask('POST', '/harbour', { body: { ...visit, logs: [line] } }),
      await reflex.ask('GET', '/harbour/logs', { headers }),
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
    await Reflex.toldIn(folder, { REFLEX_KEY: 'a key', REFLEX_SITE_KEY: 'a site' })
    const reflex = await start(data, folder)
    const site = { authorization: 'Bearer a site' }

    // The minute may end halfway, and then it takes as many again.
    const statuses = { stranger: new Set<number>(), site: new Set<number>() }
    for (let nth = 0; nth < 150; nth++) {
      const [ofStranger] = await reflex.ask('POST', '/nowhere', { body: visit })
      const [ofSite] = await reflex.ask('POST', '/nowhere', { body: visit, headers: site })
      statuses.stranger.add(ofStranger)
      statuses.site.add(ofSite)
    }
    await reflex.stop()

    expect(statuses).toEqual({ stranger: new Set([404, 429]), site: new Set([404]) })
    expect(reflex.said().split('\n').length).toBeLessThan(60)
  })
})
