import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import { SiteVocabulary } from '@webbertakken/reflex/site'
import { chromium, type Browser } from 'playwright-core'
import { rolldown } from 'rolldown'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Package, type Packed } from './package.ts'
import { Reflex } from './reflex.ts'
import { Site } from './site.ts'
import { vocabulary } from './tram-page.ts'
import { Tram, type Differs } from './tram.ts'

type Script = { readonly script: string; readonly map: string }

/** The line of what the pages run that holds this. */
const lineOf = async (code: string): Promise<number> => {
  const file = await readFile(join(import.meta.dirname, 'tram-page.ts'), 'utf8')
  return file.split('\n').findIndex((line) => line.includes(code)) + 1
}

/** Packs what the pages run, as a site does. */
const pack = async (users: 'visitors' | 'visits'): Promise<Script> => {
  const packed = await rolldown({
    input: 'main',
    cwd: import.meta.dirname,
    plugins: [
      {
        name: 'the script of the site',
        resolveId: (id) => (id === 'main' ? '\0main' : null),
        load: (id) =>
          id === '\0main'
            ? `import { start } from '${import.meta.dirname}/tram-page.ts'; start('${users}')`
            : null,
      },
    ],
  })
  const { output } = await packed.generate({
    format: 'esm',
    minify: true,
    sourcemap: true,
    file: 'dist/main.js',
  })
  return { script: output[0].code, map: JSON.stringify(output[0].map) }
}

/** One of the pages here that say all for themselves, packed. */
const packedPage = async (file: string): Promise<string> => {
  const packed = await rolldown({ input: join(import.meta.dirname, file) })
  const { output } = await packed.generate({ format: 'esm', minify: true })
  return output[0].code
}

/** Makes the browser an older one, which does not say that its address changed. */
const WITHOUT_NAVIGATION = 'Reflect.deleteProperty(window, "navigation");'

const ferry = SiteVocabulary.of({ pages: ['/', '/news', '/orders/[order]'] })

let scripts: Record<'visitors' | 'visits', Script>
let made: Packed
let browser: Browser

beforeAll(async () => {
  const [packed, visitors, visits, opened] = await Promise.all([
    Package.pack(),
    pack('visitors'),
    pack('visits'),
    // Without this a page is told that a program steers it.
    chromium.launch({
      args: ['--mute-audio', '--disable-blink-features=AutomationControlled'],
    }),
    Reflex.build(),
  ])
  made = packed
  scripts = { visitors, visits }
  browser = opened
})
afterAll(() => browser.close())

const open = async (
  users: 'visitors' | 'visits' = 'visitors',
  by = browser,
  differs: Differs = {},
) => {
  const { script, map } = scripts[users]
  const handOver = async (env: Readonly<Record<string, string>>) => {
    const folder = await Reflex.newFolder()
    // Some packers give a map a name of its own, which its script tells.
    await writeFile(join(folder, '9f2c.js.map'), map)
    await writeFile(join(folder, 'main.js'), `${script}\n//# sourceMappingURL=9f2c.js.map\n`)
    const words = [made.command, 'maps', 'mona/tram', '4.8.1', folder]
    await promisify(execFile)(process.execPath, words, { env })
  }
  const tram = await Tram.start({ ...vocabulary, users }, script, { handOver, ...differs })
  const { context, page } = await tram.visitedBy(by)
  const faults: string[] = []
  page.on('pageerror', ({ message }) => faults.push(message))
  /** Lets the second go by in which a page gathers what it tells, and goes on once it was answered. */
  const told = async (tab = page) => {
    const answer = tab.waitForResponse((one) => one.url().endsWith('/reflex'))
    await tab.clock.runFor(1000)
    return answer
  }
  return { ...tram, context, page, faults, told }
}

describe('what runs in the page of a site', { timeout: 20_000 }, () => {
  it('is small', () => {
    expect(gzipSync(scripts.visitors.script).length).toBeLessThan(3250)
  })

  it('tells of a visit once, with its events and its errors', async () => {
    const { counted, page, told, site, logged } = await open()
    await told()
    await page.goto(`${site.address}/timetable/night`)
    await page.evaluate(() => {
      for (let nth = 0; nth < 3; nth++) {
        window.tram.event('page', 'open', 'timetable')
        window.breakWith("can't load holiday.png")
      }
      void Promise.reject(new Error('of holiday.png'))
    })
    await told()
    await page.reload()
    await page.evaluate(() => window.tram.event('page', 'open', 'timetable'))
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    await told()

    expect(logged).toEqual([])
    expect(await counted()).toMatchObject({
      visits: { person: 1, test: 0 },
      visitors: { 'Day.New': 1 },
      events: [
        ['page', 'open', 'timetable', 1],
        ['ticket', 'buy', '', 1],
      ],
      spots: [['tram-page.ts', await lineOf('throw new Error(words)'), '4.8.1', 1]],
      problems: [
        ['/timetable', "can't load [file]"],
        ['/timetable', ''],
      ],
    })
  })

  it('tells an unknown error once for each file of the makers, on every page of its visit', async () => {
    const { counted, page, told, site, logged } = await open()
    await told()
    await page.goto(`${site.address}/timetable`)
    await page.evaluate(() => window.breakWith('of ada'))
    await told()
    await page.goto(`${site.address}/timetable/night`)
    await page.evaluate(() => {
      window.breakWith('of ben')
      window.breakOnTheMap('of ada')
    })
    await told()

    expect(logged).toEqual([])
    expect(await counted()).toMatchObject({
      unknown: [
        ['/timetable', 'tram-page.ts', 1],
        ['/timetable', 'tram-map.ts', 1],
      ],
    })
  })

  it('begins another visit when somebody comes back to a tab on another day', async () => {
    const { counted, page, told } = await open()
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    await told()
    await page.clock.fastForward('24:00:00')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    await told()

    expect(await counted()).toMatchObject({
      visits: { person: 2 },
      events: [['ticket', 'buy', '', 2]],
    })
  })

  it('makes one visitor of tabs that open together', async () => {
    const { counted, context, told, site } = await open()
    await told()
    await context.clearCookies()
    const tabs = await Promise.all(Array.from({ length: 6 }, () => context.newPage()))
    await Promise.all(
      tabs.map(async (tab) => {
        await tab.goto(site.address)
        await told(tab)
      }),
    )

    expect(await counted()).toMatchObject({ visits: { person: 7 }, visitors: { 'Day.New': 2 } })
  })

  it('tells an error of a script that comes from another host, and where in the code it broke', async () => {
    const { counted, page, told } = await open('visitors', browser, { isScriptElsewhere: true })
    await page.evaluate(() => window.breakWith("can't load holiday.png"))
    await told()

    expect(await counted()).toMatchObject({
      spots: [['tram-page.ts', await lineOf('throw new Error(words)'), '4.8.1', 1]],
      problems: [['/', "can't load [file]"]],
    })
  })

  it('is told of what broke before it was there, and not of what the site dealt with', async () => {
    const { counted, page, told, site } = await open()
    await told()
    await page.addInitScript(() => {
      for (const kind of ['error', 'unhandledrejection'])
        addEventListener(kind, (event) => event.preventDefault())
    })
    await page.reload()
    await page.evaluate((script) => {
      window.breakWith('of the site')
      void Promise.reject(new Error('of the site as well'))
      window.tram.uncaught(new Error('of another'), 'https://elsewhere.example/a.js')
      window.tram.uncaught(new Error("can't load holiday.png"), script)
    }, `${site.address}/main.js`)
    await told()

    expect((await counted()).problems).toEqual([['/', "can't load [file]"]])
  })

  it('knows a visitor again within the frame of another site', async () => {
    const tram = await Tram.start(vocabulary, scripts.visitors.script, { isFramed: true })
    const frame = `<!doctype html><title>Desk</title><iframe src="${tram.site.address}"></iframe>`
    const desk = await Site.start(async () => {
      return new Response(frame, { headers: { 'content-type': 'text/html' } })
    })
    onTestFinished(desk.stop)
    const elsewhere = desk.address.replace('127.0.0.1', 'localhost')

    const today = tram.clock.now
    tram.clock.now -= 86_400_000
    const { context, page } = await tram.visitedBy(browser, elsewhere)
    await page.clock.runFor(1000)
    await expect.poll(() => tram.answered).toEqual([204])
    tram.clock.now = today
    const tab = await context.newPage()
    await tab.goto(elsewhere)
    await tab.clock.runFor(1000)
    await expect.poll(() => tram.answered).toEqual([204, 204])

    expect((await tram.counted()).visitors).toMatchObject({ 'Day.New': 1, 'Day.Returning': 1 })
  })

  it('tells what waits when the page is left at once', async () => {
    const { counted, page, answered } = await open()
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    expect(answered).toEqual([])
    await page.goto('about:blank')
    await expect.poll(() => answered).toEqual([204])

    expect(await counted()).toMatchObject({
      visits: { person: 1 },
      events: [['ticket', 'buy', '', 1]],
    })
  })

  it('stops with the switch, which says how it stands', async () => {
    const { counted, page, told, context, site } = await open()
    await told()
    const [before, turned, after] = await page.evaluate(async () => [
      await window.tram.isOn(),
      await window.tram.turn('off'),
      await window.tram.isOn(),
    ])
    const other = await context.newPage()
    await other.goto(site.address)
    const answer = await told(other)

    expect([before, turned, after]).toEqual([true, true, false])
    expect(answer.status()).toBe(204)
    expect((await counted()).visits).toMatchObject({ person: 1 })
  })

  it('turns off while a visit is under way, whose answer does not count the browser again', async () => {
    const { page, context, site } = await open()
    const { promise: isHeld, resolve: hold } = Promise.withResolvers<void>()
    const { promise: isFree, resolve: free } = Promise.withResolvers<void>()
    await context.route('**/reflex', async (route) => {
      const response = await route.fetch()
      if (route.request().method() === 'POST') {
        hold()
        await isFree
      }
      await route.fulfill({ response })
    })
    const visit = page.waitForResponse((one) => one.request().method() === 'POST')
    await page.clock.runFor(1000)
    await isHeld

    expect(await page.evaluate(() => window.tram.turn('off'))).toBe(true)
    free()
    await visit

    const names = async () =>
      (await context.cookies(`${site.address}/reflex`)).map(({ name }) => name)
    await expect.poll(names).toEqual(['reflex-off', 'reflex'])
    expect(await page.evaluate(() => window.tram.isOn())).toBe(false)
  })

  it('gives up what is never answered, so that nothing holds what comes after it', async () => {
    const { page, context } = await open()
    const asked = (method: string) => page.waitForRequest((one) => one.method() === method)
    await context.route('**/reflex', () => {})
    const visit = asked('POST')
    await page.clock.runFor(1000)
    await visit

    const put = asked('PUT')
    const turned = page.evaluate(() => window.tram.turn('off'))
    await put
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    const next = asked('POST')
    await page.clock.runFor(10_000)

    expect(await turned).toBe(false)
    await next
  })

  it('says that it did not turn off when the browser keeps no cookie', async () => {
    const { page, context, told } = await open()
    await told()
    await context.route('**/reflex', async (route) => {
      const response = await route.fetch()
      await context.clearCookies()
      const { 'set-cookie': _, ...headers } = response.headers()
      await route.fulfill({ response, headers })
    })

    expect(await page.evaluate(() => window.tram.turn('off'))).toBe(false)
    expect(await page.evaluate(() => window.tram.turn('on'))).toBe(true)
  })

  it('does not say how the switch stands when nobody answers that', async () => {
    const { page, context, told } = await open()
    await told()
    await context.route('**/reflex', (route) => route.fulfill({ status: 500, body: 'off' }))

    expect(
      await page.evaluate(() => window.tram.isOn().catch((error: unknown) => String(error))),
    ).toContain('500')
    expect(await page.evaluate(() => window.tram.turn('off'))).toBe(false)
  })

  it('does not take another page of the site for an answer', async () => {
    const { page, context, told } = await open()
    await told()
    await context.route('**/reflex', (route) => route.fulfill({ body: '<title>Tram</title>' }))

    expect(
      await page.evaluate(() => window.tram.isOn().catch((error: unknown) => String(error))),
    ).toContain('neither on nor off')
    expect(await page.evaluate(() => window.tram.turn('off'))).toBe(false)
  })

  it('is never in the way while Reflex is away', async () => {
    const { reflex, page, told, faults } = await open()
    await reflex.stop()
    expect((await told()).status()).toBe(502)
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    await told()

    expect(faults).toEqual([])
    expect(await page.title()).toBe('Tram')
  })

  it('is never in the way while the small address is away', async () => {
    const { page, faults, context } = await open()
    await context.route('**/reflex', (route) => route.abort())
    const lost = page.waitForEvent('requestfailed')
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    await page.clock.runFor(1000)
    await lost

    expect(faults).toEqual([])
  })

  it('says that a test did it when a program steers the browser', async () => {
    const steered = await chromium.launch({ args: ['--mute-audio'] })
    onTestFinished(() => steered.close())
    const { counted, told } = await open('visitors', steered)
    await told()

    expect(await counted()).toMatchObject({ visits: { person: 0, test: 1 }, visitors: {} })
  })
})

describe('a site that names its pages alone', { timeout: 20_000 }, () => {
  it.each([
    ['newer', false],
    ['older', true],
  ])(
    'has them counted with its parts and its errors as it moves in a %s browser',
    async (_, isOld) => {
      const script = await packedPage('ferry-page.ts')
      expect(gzipSync(script).length).toBeLessThan(3800)
      const old = isOld ? WITHOUT_NAVIGATION : ''
      const { visitedBy, counted, logged } = await Tram.start(ferry, old + script)
      const { page } = await visitedBy(browser)
      expect(await page.evaluate(() => 'navigation' in window)).toBe(!isOld)
      await page.evaluate(() => {
        history.pushState(null, '', '/orders/of-ada')
        history.pushState(null, '', '/orders/of-ben')
        dispatchEvent(new Event('break'))
        history.replaceState(null, '', '/a-secret')
        dispatchEvent(new Event('break'))
      })
      await page.goBack()
      await page.evaluate(() => history.pushState(null, '', '/news'))
      const answer = page.waitForResponse((one) => one.url().endsWith('/reflex'))
      await page.clock.runFor(1000)
      await answer

      expect(logged).toEqual([])
      expect(await counted()).toMatchObject({
        visits: { person: 1 },
        visitors: { 'Day.New': 1 },
        events: [
          ['visit', 'page', '/', 1],
          ['visit', 'page', '/news', 1],
          ['visit', 'page', '/orders/[order]', 1],
          ['visit', 'part', '/', 1],
          ['visit', 'part', '/news', 1],
          ['visit', 'part', '/orders', 1],
        ],
        problems: [
          ['/orders', "Cannot read properties of undefined (reading '[name]')"],
          ['/', "Cannot read properties of undefined (reading '[name]')"],
        ],
        // One of the two broke on a page that is not listed.
        pages: [['/orders/[order]', 1]],
      })
    },
  )

  it('has them counted behind a `#` as well, once it says where it is', async () => {
    const script = WITHOUT_NAVIGATION + (await packedPage('pier-page.ts'))
    const { visitedBy, counted, site } = await Tram.start(ferry, script)
    const { page } = await visitedBy(browser, `${site.address}/app#/orders/of-ada`)
    await page.evaluate(async () => {
      const moved = new Promise((then) => addEventListener('hashchange', then))
      location.hash = '#/news'
      await moved
    })
    const answer = page.waitForResponse((one) => one.url().endsWith('/reflex'))
    await page.clock.runFor(1000)
    await answer

    expect(await counted()).toMatchObject({
      visits: { person: 1 },
      events: [
        ['visit', 'page', '/news', 1],
        ['visit', 'page', '/orders/[order]', 1],
        ['visit', 'part', '/news', 1],
        ['visit', 'part', '/orders', 1],
      ],
    })
  })
})

describe('a page that a browser prepares', { timeout: 20_000 }, () => {
  it('tells of its visit and what happened once somebody opens it', async () => {
    const { context, told, site, answered, counted } = await open()
    await told()
    const page = await context.newPage()
    await page.addInitScript(() => {
      Object.defineProperty(document, 'prerendering', { value: true, configurable: true })
    })
    await page.goto(site.address)
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    await page.clock.runFor(5000)
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
    expect(answered).toHaveLength(1)

    await page.evaluate(() => document.dispatchEvent(new Event('prerenderingchange')))
    await told(page)
    expect(await counted()).toMatchObject({
      visits: { person: 2 },
      events: [['ticket', 'buy', '', 1]],
    })
  })
})

describe('where a site counts visits alone', { timeout: 20_000 }, () => {
  it('counts whoever comes from elsewhere, and leaves nothing in the browser', async () => {
    const { counted, context, page, told, site } = await open('visits')
    const elsewhere = await Site.start(
      async () =>
        new Response(`<a href="${site.address}">Tram</a>`, {
          headers: { 'content-type': 'text/html', 'referrer-policy': 'unsafe-url' },
        }),
    )
    onTestFinished(elsewhere.stop)
    await told()

    await page.evaluate(() => window.location.assign('/timetable'))
    await page.waitForURL('**/timetable')
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    await told()
    await page.goto(elsewhere.address)
    await page.getByRole('link').click()
    await told()
    await page.reload()
    await page.evaluate(() => window.tram.event('ticket', 'buy'))
    await told()

    expect(await context.cookies(`${site.address}/reflex`)).toEqual([])
    expect(await page.evaluate(() => sessionStorage.length + localStorage.length)).toBe(0)
    expect(await counted()).toMatchObject({ visits: { person: 2 }, visitors: {} })
  })
})
