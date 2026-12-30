import { chromium, type Browser, type BrowserContextOptions, type Frame } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'
import { Site } from './site.ts'

const KILOBYTE = 1024
const MINUTE = 60_000

const run = { place: 'machine', version: '1.0.4', by: 'pipeline', runs: 1 }

let browser: Browser
beforeAll(async () => {
  ;[browser] = await Promise.all([chromium.launch({ args: ['--mute-audio'] }), Reflex.build()])
})
afterAll(() => browser.close())

/** Other software, on another host than Reflex, that shows this page with frames in it. */
const desk = async (isNamed: boolean, options: BrowserContextOptions = {}) => {
  const shown = { page: '' }
  const software = await Site.start(
    async () =>
      new Response(`<!doctype html>${shown.page}`, { headers: { 'content-type': 'text/html' } }),
  )
  onTestFinished(software.stop)
  const origin = software.address.replace('127.0.0.1', 'localhost')

  const folder = await Reflex.newFolder()
  await Reflex.toldIn(folder, {
    AT_HOME: 'yes',
    ...(isNamed && { REFLEX_FRAMED_BY: `https://desk.example ${origin}` }),
  })
  const reflex = await Reflex.start(await Reflex.newFolder(), folder)
  onTestFinished(reflex.stop)
  await reflex.ask('PUT', '/harbour', { body: { users: 'visits', steps: ['fetch', 'pull'] } })
  for (const step of ['fetch', 'pull', 'fetch', 'pull', 'fetch', 'pull'])
    await reflex.ask('POST', '/harbour', { body: { ...run, errors: [{ step }] } })

  const context = await browser.newContext({ colorScheme: 'dark', ...options })
  onTestFinished(() => context.close())
  const asked: string[] = []
  context.on('request', (request) => {
    if (request.url().startsWith(reflex.address)) asked.push(new URL(request.url()).pathname)
  })

  return {
    reflex,
    context,
    /** What was asked of Reflex, in its order. */
    asked,
    /** Opens the software with a view of Reflex in it, and gives back that frame. */
    showing: async (path: string, attributes = '') => {
      shown.page = `<iframe src="${reflex.address}${path}" ${attributes}></iframe>`
      const page = await context.newPage()
      await page.goto(origin)
      const [, frame] = page.frames()
      if (frame === undefined) throw new Error('there is no frame')
      return { page, frame }
    },
  }
}

/** The hour of now somewhere, as in `07:`, for the minute may be over before it is read. */
const timeOf = (timeZone: string): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone, timeStyle: 'short' }).format().slice(0, 3)

const headline = (frame: Frame) => frame.locator('h1').textContent()

/** What a frame cost: how many files came over the network, and how many bytes. */
const costOf = (frame: Frame) =>
  frame.evaluate(() => {
    const files = [
      ...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource'),
    ].map((entry) => (entry instanceof PerformanceResourceTiming ? entry.transferSize : 0))
    return {
      requests: files.filter((bytes) => bytes > 0).length,
      bytes: files.reduce((a, b) => a + b),
    }
  })

// docs/specs/004-interface-design/embedded.md
describe('a view of Reflex in other software', { timeout: 20_000 }, () => {
  it('is shown to whom the makers named, and to nobody else', async () => {
    const [named, stranger] = await Promise.all([desk(true), desk(false)])
    const [{ frame }, refused] = await Promise.all([named.showing('/'), stranger.showing('/')])

    expect(await headline(frame)).toBe('harbour is failing. Two things need you.')
    await expect.poll(() => refused.frame.url()).toMatch(/^chrome-error:/)
  })

  it('takes a decision, and stays where it is', async () => {
    const { showing } = await desk(true)
    const { frame, page } = await showing('/')
    await frame.getByRole('button', { name: 'Let an agent repair it' }).first().click()
    await frame.getByRole('heading', { name: /One thing needs you\.$/ }).waitFor()

    expect(new URL(page.url()).pathname).toBe('/')
  })

  it('is one document after the first time, which brings two typefaces and a script', async () => {
    const { showing } = await desk(true)
    const { frame } = await showing('/')
    await frame.waitForLoadState('load')
    const once = await costOf(frame)
    await frame.goto(`${new URL(frame.url()).origin}/harbour/1`)
    const again = await costOf(frame)

    expect(once.requests).toBeLessThanOrEqual(5)
    expect(once.bytes).toBeLessThan(80 * KILOBYTE)
    expect(again.requests).toBe(1)
    expect(again.bytes).toBeLessThan(50 * KILOBYTE)
  })

  it('costs nothing for as long as it is not displayed', async () => {
    const { showing, asked } = await desk(true)
    const { page } = await showing('/', 'loading="lazy" style="display:none"')
    await page.evaluate(() => new Promise((then) => requestIdleCallback(then)))
    expect(asked).toEqual([])
    await page.locator('iframe').evaluate((frame) => frame.removeAttribute('style'))

    await expect.poll(() => asked).toContain('/')
  })

  it('asks for news while it is on the screen alone, and at once when it comes back', async () => {
    const { showing, asked, context } = await desk(true)
    await context.clock.install()
    const { page, frame } = await showing('/')
    await frame.waitForLoadState('load')
    const looks = () => asked.filter((path) => path === '/').length
    const before = looks()
    await context.clock.runFor(MINUTE)
    await expect.poll(looks).toBe(before + 1)

    const style = (css: string) =>
      page.locator('iframe').evaluate((one, now) => one.setAttribute('style', now), css)
    await style('display:none')
    // A browser tells its observers in the order in which they came, so the page knows it by then.
    await frame.evaluate(
      () =>
        new Promise<void>((resolve) => {
          new IntersectionObserver((changes) => {
            if (changes.at(-1)?.isIntersecting === false) resolve()
          }).observe(document.body)
        }),
    )
    await context.clock.runFor(10 * MINUTE)
    expect(looks()).toBe(before + 1)
    await style('')

    await expect.poll(looks).toBe(before + 2)
  })

  it('tells the time of its reader, and is drawn at once with it from then on', async () => {
    const { showing } = await desk(true, { timezoneId: 'Pacific/Kiritimati' })
    const { frame } = await showing('/harbour/1')
    await frame.getByText(`since ${timeOf('Pacific/Kiritimati')}`).waitFor()
    await frame.goto(`${new URL(frame.url()).origin}/harbour/1`)

    expect(await frame.locator('html').getAttribute('data-zone')).toBe('Pacific/Kiritimati')
  })

  it('does so by its address in a browser that keeps no cookie for a frame', async () => {
    const { showing, context } = await desk(true, { timezoneId: 'Pacific/Kiritimati' })
    await context.addInitScript(() => {
      Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} })
    })
    const { frame } = await showing('/harbour/1')
    await frame.getByText(`since ${timeOf('Pacific/Kiritimati')}`).waitFor()

    expect(new URL(frame.url()).searchParams.get('zone')).toBe('Pacific/Kiritimati')
  })
})
