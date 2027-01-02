import type { DatabaseSync } from 'node:sqlite'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

const vocabulary = { users: 'visits', steps: ['pull'] }
const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }

beforeAll(() => Reflex.build())

/** The data of a Reflex with a project that is called as its object is, as it was before there were accounts. */
const withOneFromBefore = async () => {
  const [data, home, hosted] = [
    await Reflex.newFolder(),
    await Reflex.newFolder(),
    await Reflex.newFolder(),
  ]
  const startIn = async (folder: string) => {
    const reflex = await Reflex.start(data, folder)
    onTestFinished(reflex.stop)
    return reflex
  }
  const ofList = async (ask: (list: DatabaseSync) => void) => {
    const list = await Reflex.onlyOneIn(data, 'Accounts')
    ask(list)
    list.close()
  }

  // At home nothing is moved, so there it can be made by what sends to it.
  await Reflex.hostedIn(home, { AT_HOME: 'with keys' })
  await Reflex.hostedIn(hosted)
  const first = await startIn(home)
  const { makers, sites } = await first.openAccount()
  await first.ask('PUT', '/mona/harbour', { body: vocabulary, headers: makers })
  await first.stop()
  await ofList((list) => list.exec("UPDATE projects SET object = 'harbour'"))
  const second = await startIn(home)
  await second.ask('PUT', '/mona/harbour', { body: vocabulary, headers: makers })
  const send = (reflex: typeof first) =>
    reflex.ask('POST', '/mona/harbour', {
      body: { ...visit, errors: [{ step: 'pull' }] },
      headers: sites,
    })
  expect(await send(second)).toEqual([204, ''])
  await second.stop()

  const placeNow = async () => {
    const places: unknown[] = []
    await ofList((list) => places.push(...list.prepare('SELECT object FROM projects').all()))
    return places
  }
  return { start: () => startIn(hosted), makers, send, placeNow }
}

/** What a page tells but for the moments in it. */
const facts = (text: string) => text.replaceAll(/\d\d:\d\d|\d+ (?:seconds?|minutes?)/g, '')

// docs/specs/003-system-architecture/architecture.md, "Where an object lives"
describe('a project that was there before the accounts', { timeout: 30_000 }, () => {
  it('is moved near them, tells the same there, and loses nothing', async () => {
    const { start, makers, send, placeNow } = await withOneFromBefore()
    expect(await placeNow()).toEqual([{ object: 'harbour' }])

    const hosted = await start()
    expect(await send(hosted)).toEqual([204, ''])
    await expect.poll(hosted.said).toContain('a project was moved near')
    // The Worker remembers the former place for a minute.
    expect(await send(hosted)).toEqual([204, ''])
    const [status, page] = await hosted.ask('GET', '/mona/harbour', { headers: makers })
    expect([status, page]).toEqual([200, expect.stringContaining('3 errors in 24 hours')])
    await hosted.stop()
    expect(JSON.stringify(await placeNow())).toMatch(/^\[\{"object":"[\da-f-]{36}"\}\]$/)

    const again = await start()
    const [, since] = await again.ask('GET', '/mona/harbour', { headers: makers })
    expect(facts(since)).toBe(facts(page))
    expect(again.said()).not.toContain('moved near')
  })
})
