import type { SiteVocabulary } from '@webbertakken/reflex/site'
import { chromium, type Browser, type Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'
import { Site } from './site.ts'
import { Tram } from './tram.ts'

const DAY = 86_400_000

const vocabulary: SiteVocabulary = {
  users: 'visitors',
  steps: ['/', '/timetable'],
  events: { page: { open: ['timetable'] } },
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

const open = async () => {
  const tram = await Tram.start(vocabulary)
  const { context, page } = await tram.visitedBy(browser)
  return { ...tram, context, page }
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
    const { counted, page, context, clock, logged } = await open()
    clock.now -= DAY
    const first = await ask(page, post(visit))
    expect(first).toEqual([204, ''])
    clock.now += DAY
    expect(await ask(page, post(visit))).toEqual([204, ''])

    const [cookie] = await context.cookies(`${page.url()}reflex`)
    expect(cookie).toMatchObject({ name: 'reflex', httpOnly: true, secure: true, path: '/reflex' })
    expect(cookie?.value).toMatch(/^last=[\d-]{10}&first=[\d-]{7}&since=[\d-]{7}$/)
    expect(await context.cookies(page.url())).toEqual([])

    expect(await counted()).toMatchObject({
      visits: { person: 2 },
      visitors: { 'Day.New': 1, 'Month.New': 1, 'Day.Returning': 1 },
    })
    expect(logged).toEqual([])
  })

  it('passes nothing on for a browser that is switched off', async () => {
    const { counted, page, context } = await open()
    await ask(page, { method: 'PUT', body: 'off' })

    expect(await ask(page, post(visit))).toEqual([204, ''])
    expect(await ask(page, { method: 'GET' })).toEqual([200, 'off'])
    expect((await context.cookies(`${page.url()}reflex`)).map(({ name }) => name)).toEqual([
      'reflex-off',
    ])
    expect(await counted()).toMatchObject({ visits: {}, visitors: {} })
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
