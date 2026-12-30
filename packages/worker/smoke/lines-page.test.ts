import { AxeBuilder } from '@axe-core/playwright'
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

const HOUR = 3_600_000

let browser: Browser

beforeAll(async () => {
  const [, opened] = await Promise.all([
    Reflex.build(),
    chromium.launch({ args: ['--mute-audio'] }),
  ])
  browser = opened
})
afterAll(() => browser.close())

type Sent = { readonly at?: number; readonly level?: string; readonly from?: string }

/** A Reflex at home with two projects and some lines, and a browser that looks at one of its pages. */
const open = async (path: string, options: BrowserContextOptions = {}) => {
  const reflex = await Reflex.start(await Reflex.newFolder())
  onTestFinished(reflex.stop)
  const send = (lines: readonly string[], sent: Sent = {}, project = 'harbour') => {
    const logs = lines.map((line) => ({
      at: Date.now(),
      level: 'info',
      from: 'harbour-api',
      ...sent,
      line,
    }))
    const body = { place: 'server', version: '1.0.0', by: 'person', logs }
    return reflex.ask('POST', `/${project}`, { body })
  }
  for (const project of ['harbour', 'tram']) {
    await reflex.ask('PUT', `/${project}`, { body: { users: 'visits' } })
  }
  const moored = Array.from(
    { length: 60 },
    (_, nth) => `${'moored '.repeat(1 + (nth % 9))}{"n":${nth}}`,
  )
  await send(moored, { at: Date.now() - 2 * HOUR })
  await send(['no room for 3 ships\n    at moor (src/berths.ts:41:7)'], { level: 'error' })
  await send(['the tide is late'], { level: 'warn', from: 'harbour-jobs' })
  await send(['rails are wet'], { level: 'error', from: 'tram-api' }, 'tram')

  const context = await browser.newContext({ colorScheme: 'dark', ...options })
  onTestFinished(() => context.close())
  const page = await context.newPage()
  const wrong: string[] = []
  page.on('console', (said) => said.type() === 'error' && wrong.push(said.text()))
  page.on('pageerror', (error) => wrong.push(error.message))
  await page.goto(`${reflex.address}${path}`)
  return { page, wrong, send }
}

const lastRow = (page: Page) => page.locator('.stream .row-of-line .text').last()
const scrolled = (page: Page) =>
  page.locator('.stream').evaluate(({ scrollTop }) => Math.abs(scrollTop) < 8)

describe('the pages of errors and of lines in a browser', { timeout: 30_000 }, () => {
  it('lead from an error to its lines, and take what a person says of it, without a script', async () => {
    const { page } = await open('/harbour/errors', { javaScriptEnabled: false })

    await page.getByRole('link', { name: 'no room for' }).click()
    expect(await page.locator('h1').textContent()).toBe('no room for <num> ships')
    await page.getByRole('link', { name: 'Lines around it' }).click()
    expect(await page.locator('#around').textContent()).toContain('moored')
    await page.getByRole('button', { name: 'Resolve' }).click()
    expect(await page.getByRole('button', { name: 'Unresolve' }).count()).toBe(1)
  })

  it.each(['dark', 'light'] as const)(
    'are fit for all to read when it is %s',
    async (colorScheme) => {
      const { page, wrong } = await open('/_/errors', { colorScheme })

      for (const path of [
        '/_/errors',
        '/harbour/errors/1?around=every',
        '/harbour/logs',
        '/_/logs',
      ]) {
        await page.goto(new URL(path, page.url()).href)
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect({ path, violations }).toEqual({ path, violations: [] })
      }
      await page.getByRole('link', { name: 'no room for' }).click()
      await page.getByText('As it was written').click()
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(await page.locator('#around').textContent()).toContain('moored')
      expect(wrong).toEqual([])
    },
  )

  it('show lines as they come, and stay where somebody reads', async () => {
    const { page, wrong, send } = await open('/harbour/logs')
    await page.getByRole('button', { name: 'Live' }).click()
    expect(page.url()).toContain('#live')

    await send(['the gate is open'])
    await expect.poll(() => lastRow(page).textContent(), { timeout: 5000 }).toBe('the gate is open')
    expect(await scrolled(page)).toBe(true)

    await page.locator('.stream').evaluate((box) => box.scrollBy(0, -300))
    const [there] = await page.locator('.stream').evaluateAll(([box]) => {
      const [first] = [...(box?.querySelectorAll('li') ?? [])].filter(
        (row) => row.getBoundingClientRect().top > (box?.getBoundingClientRect().top ?? 0),
      )
      first?.setAttribute('data-read', '')
      return [first?.getBoundingClientRect().top]
    })
    await send(['the gate is shut', 'the lamp is lit'])
    const pill = page.getByRole('button', { name: '2 new' })
    await pill.waitFor()
    const now = await page.locator('[data-read]').evaluate((row) => row.getBoundingClientRect().top)
    expect(Math.abs(now - Number(there))).toBeLessThan(2)

    await page.keyboard.press('End')
    expect(await pill.isVisible()).toBe(false)
    expect(await scrolled(page)).toBe(true)
    expect(wrong).toEqual([])
  })

  it('can be gone through by key', async () => {
    const { page } = await open('/harbour/errors')
    const rows = page.locator('.fault a.text')
    expect(await rows.count()).toBe(2)

    await page.keyboard.press('j')
    await page.keyboard.press('j')
    expect(await rows.nth(1).evaluate((row) => row === document.activeElement)).toBe(true)
    await page.keyboard.press('r')
    await expect.poll(() => rows.count()).toBe(1)

    await page.keyboard.press('Enter')
    await page.waitForURL('**/errors/*')
    await page.waitForLoadState()
    await page.keyboard.press('Escape')
    await page.waitForURL('**/harbour/errors?*')
    await page.waitForLoadState()
    await page.keyboard.press(']')
    await page.waitForURL('**/tram/errors?*')
  })

  it('narrow the time to what somebody draws on the strip', async () => {
    const { page } = await open('/harbour/logs')
    const strip = await page.locator('.strip').boundingBox()
    if (strip === null) throw new Error('there is no strip')
    const middle = strip.y + strip.height / 2

    await page.mouse.move(strip.x + strip.width * 0.25, middle)
    await page.mouse.down()
    await page.mouse.move(strip.x + strip.width * 0.5, middle, { steps: 5 })
    expect(await page.locator('.strip .chosen').count()).toBeGreaterThan(20)
    await page.mouse.up()

    await page.waitForURL('**/logs?since=*')
    const query = new URL(page.url()).searchParams
    const hours =
      (Date.parse(query.get('until') ?? '') - Date.parse(query.get('since') ?? '')) / HOUR
    expect(hours).toBeGreaterThan(5.9)
    expect(hours).toBeLessThan(6.6)
  })
})
