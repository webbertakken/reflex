import { chromium, type Browser, type Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

let browser: Browser

beforeAll(async () => {
  const [, opened] = await Promise.all([
    Reflex.build(),
    chromium.launch({ args: ['--mute-audio'] }),
  ])
  browser = opened
})
afterAll(() => browser.close())

const run = { place: 'machine', version: '1.0.4', by: 'pipeline' }

/** The first page of a Reflex with a problem, and the link to what happens on it. */
const open = async () => {
  const reflex = await Reflex.start(await Reflex.newFolder())
  onTestFinished(reflex.stop)
  await reflex.ask('PUT', '/harbour', { body: { users: 'visits', steps: ['fetch'] } })
  for (let nth = 0; nth < 3; nth++)
    await reflex.ask('POST', '/harbour', { body: { ...run, errors: [{ step: 'fetch' }] } })

  const context = await browser.newContext({ colorScheme: 'dark' })
  onTestFinished(() => context.close())
  const page = await context.newPage()
  const faults: string[] = []
  page.on('console', (said) => said.type() === 'error' && faults.push(said.text()))
  await page.goto(reflex.address)

  const told = await context.newCDPSession(page)
  await told.send('Preload.enable')
  const ready = new Promise<void>((resolve) => {
    told.on('Preload.prefetchStatusUpdated', ({ status }) => status === 'Ready' && resolve())
  })
  const link = page.locator('#to-happened')
  return { page, context, faults, link, restOnIt: () => Promise.all([ready, link.hover()]) }
}

/** How the page that is open came, and when it was written. */
const howItCame = (page: Page) =>
  page.evaluate(() => {
    const [opened] = performance.getEntriesByType('navigation')
    return {
      wasAhead: opened !== undefined && 'deliveryType' in opened && opened.deliveryType !== '',
      written: Number(document.documentElement.dataset['at']),
    }
  })

// docs/specs/004-interface-design/pages.md, "How fast"
describe('a page that is fetched ahead', { timeout: 20_000 }, () => {
  it('is there by the time that the link is pressed on which a pointer rested', async () => {
    const { page, link, faults, restOnIt } = await open()
    await restOnIt()
    const pressed = Date.now()
    await link.click()
    await page.waitForURL('**/happened')

    const { wasAhead, written } = await howItCame(page)
    expect(wasAhead).toBe(true)
    expect(written).toBeLessThanOrEqual(pressed)
    expect(faults).toEqual([])
  })

  it('is asked for anew where it lay ready for long', async () => {
    const { page, context, link, restOnIt } = await open()
    await restOnIt()
    await context.addInitScript(() => {
      const begun = Date.now()
      Date.now = () => begun + 60_000
    })
    await link.click()
    await page.waitForFunction(() =>
      performance
        .getEntriesByType('navigation')
        .some((one) => one instanceof PerformanceNavigationTiming && one.type === 'reload'),
    )

    expect(await howItCame(page)).toMatchObject({ wasAhead: false })
  })

  it('is none from before a choice that its reader made since', async () => {
    const { page, link, restOnIt } = await open()
    await restOnIt()
    const began = Date.now()
    await page.keyboard.press('1')
    await page.getByText('It is on the queue, for the next agent that is free.').waitFor()
    await link.evaluate((its: HTMLElement) => its.click())
    await page.waitForURL('**/happened')

    expect((await howItCame(page)).written).toBeGreaterThanOrEqual(began)
  })
})
