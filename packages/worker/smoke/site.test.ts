import { SmallAddress } from '@reflex/site'
import { Strangers, type Noted } from '@reflex/strangers'
import { chromium, type Browser, type Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'
import { Site } from './site.ts'

const DAY = 86_400_000

const headers = { authorization: 'Bearer a key' }
const vocabulary = {
  users: 'visitors',
  steps: ['/timetable'],
  events: [[['page'], ['open'], ['timetable']]],
}
const visit = { version: '4.8.1', by: 'person', runs: 1, visitor: true }

let browser: Browser

beforeAll(async () => {
  const [, opened] = await Promise.all([
    Reflex.build(),
    chromium.launch({ args: ['--mute-audio'] }),
  ])
  browser = opened
})
afterAll(() => browser.close())

/** A hosted Reflex, the site of a tram company that passes on to it, and a browser on that site. */
const open = async () => {
  const folder = await Reflex.newFolder()
  await Reflex.toldIn(folder, { REFLEX_KEY: 'a key', REFLEX_SITE_KEY: 'a site' })
  const data = await Reflex.newFolder()
  const reflex = await Reflex.start(data, folder)
  onTestFinished(reflex.stop)
  expect(await reflex.ask('PUT', '/tram', { body: vocabulary, headers })).toEqual([204, ''])

  const clock = { now: Date.now() }
  const logged: Noted[] = []
  const small = SmallAddress.of(
    { reflex: `${reflex.address}/tram`, key: 'a site' },
    {
      fetch: (request) => fetch(request),
      now: () => clock.now,
      strangers: Strangers.count(() => clock.now),
      note: (noted) => logged.push(noted),
      patience: 5000,
    },
  )
  const site = await Site.start(async (request, from) =>
    new URL(request.url).pathname === '/reflex'
      ? small(request, from)
      : new Response('<title>Tram</title>', { headers: { 'content-type': 'text/html' } }),
  )
  onTestFinished(site.stop)

  const context = await browser.newContext({ colorScheme: 'dark' })
  onTestFinished(() => context.close())
  const page = await context.newPage()
  await page.goto(site.address)
  /** What visitors told of themselves, as Reflex counted it. It stops for that. */
  const words = async () => {
    await reflex.stop()
    const product = await Reflex.onlyProductIn(data)
    const all = product.prepare('SELECT word, sum(told) AS told FROM visitors GROUP BY word').all()
    product.close()
    return Object.fromEntries(
      all.map(({ word, told }): [string, number] => [String(word), Number(told)]),
    )
  }
  return { reflex, words, site, page, context, clock, logged }
}

type Told = { readonly method: string; readonly body?: string }

/** What a script in the page is answered at the small address. */
const ask = (page: Page, told: Told, address = '/reflex') =>
  page.evaluate(
    async ([at, asked]) => {
      const answer = await fetch(at, asked)
      return [answer.status, await answer.text()] as const
    },
    [address, told] as const,
  )

const post = (told: object): Told => ({ method: 'POST', body: JSON.stringify(told) })

describe('the small address of a site', () => {
  it('counts a browser as new, and as returning a day later', async () => {
    const { words, page, context, clock, logged } = await open()
    clock.now -= DAY
    const first = await ask(page, post(visit))
    expect(first).toEqual([204, ''])
    clock.now += DAY
    expect(await ask(page, post(visit))).toEqual([204, ''])

    const [cookie] = await context.cookies(`${page.url()}reflex`)
    expect(cookie).toMatchObject({ name: 'reflex', httpOnly: true, secure: true, path: '/reflex' })
    expect(cookie?.value).toMatch(/^last=[\d-]{10}&first=[\d-]{7}&since=[\d-]{7}$/)
    expect(await context.cookies(page.url())).toEqual([])

    expect(await words()).toMatchObject({ 'Day.New': 1, 'Month.New': 1, 'Day.Returning': 1 })
    expect(logged).toEqual([])
  })

  it('passes nothing on for a browser that is switched off', async () => {
    const { words, page, context } = await open()
    await ask(page, { method: 'PUT', body: 'off' })

    expect(await ask(page, post(visit))).toEqual([204, ''])
    expect(await ask(page, { method: 'GET' })).toEqual([200, 'off'])
    expect((await context.cookies(`${page.url()}reflex`)).map(({ value }) => value)).toEqual([
      'off',
    ])
    expect(await words()).toEqual({})
  })

  it('takes nothing from the page of another site', async () => {
    const { site, context, logged } = await open()
    const elsewhere = await Site.start(async () => new Response('Another site'))
    onTestFinished(elsewhere.stop)
    const page = await context.newPage()
    await page.goto(elsewhere.address)

    await expect(ask(page, post(visit), `${site.address}/reflex`)).rejects.toThrow(
      'Failed to fetch',
    )
    expect(logged).toEqual([{ level: 'warn', what: 'a page of another site asked' }])
  })

  it('keeps the dates as they were while Reflex is away', async () => {
    const { reflex, page, context, logged } = await open()
    await reflex.stop()

    expect(await ask(page, post(visit))).toEqual([502, 'Reflex did not take this.'])
    expect(await context.cookies(`${page.url()}reflex`)).toEqual([])
    expect(logged).toMatchObject([{ level: 'error', what: 'Reflex did not take what a page told' }])
  })
})
