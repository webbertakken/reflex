import { AxeBuilder } from '@axe-core/playwright'
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { overlaps } from './overlaps.ts'
import { Reflex } from './reflex.ts'

const steps = ['fetch', 'unpack', 'publish', 'sign']
const words = 'no space left on device while unpacking [archive]'
const sentence = { words, owner: 'project', means: 'Downloads run out of disk while they unpack.' }
const run = { place: 'machine', version: '1.0.4', by: 'pipeline' }

let browser: Browser

beforeAll(async () => {
  const [, opened] = await Promise.all([
    Reflex.build(),
    chromium.launch({ args: ['--mute-audio'] }),
  ])
  browser = opened
})
afterAll(() => browser.close())

/** A Reflex at home with three problems of harbour, and a browser that looks at its page. */
const open = async (options: BrowserContextOptions = {}) => {
  const reflex = await Reflex.start(await Reflex.newFolder())
  onTestFinished(reflex.stop)
  const meets = (step: string, told: object = {}) =>
    reflex.ask('POST', '/harbour', { body: { ...run, errors: [{ step, ...told }] } })

  await reflex.ask('PUT', '/harbour', { body: { users: 'visits', steps, sentences: [sentence] } })
  // Each goes on, for what came once can wait.
  for (let nth = 0; nth < 3; nth++) await meets('unpack', { words })
  for (let nth = 0; nth < 3; nth++) await meets('fetch')
  for (let nth = 0; nth < 3; nth++) await meets('sign')

  const context = await browser.newContext({ colorScheme: 'dark', ...options })
  onTestFinished(() => context.close())
  const page = await context.newPage()
  const faults: string[] = []
  page.on('console', (said) => said.type() === 'error' && faults.push(said.text()))
  page.on('pageerror', (error) => faults.push(error.message))
  await page.goto(reflex.address)
  return { page, faults, meets }
}

const timeIn = (timeZone: string, at: number) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, timeStyle: 'short' }).format(at)

/** A link shows its page before the script of that runs, and a key that is pressed sooner is lost. */
const isAt = (page: Page, path: string) => page.waitForURL(`**/${path}`)

const headline = (page: Page) => page.locator('h1').textContent()
const openThings = (page: Page) =>
  page.locator('.thing:has([open]:not([hidden]))').evaluateAll((all) => all.map(({ id }) => id))

describe('the page in a browser', { timeout: 20_000 }, () => {
  it('can be read and decided on without a script', async () => {
    const { page } = await open({ javaScriptEnabled: false })

    expect(await headline(page)).toBe('harbour is failing. Three things need you.')
    await page.getByRole('button', { name: 'Let an agent repair it' }).first().click()
    expect(await headline(page)).toBe('harbour is failing. Two things need you.')
    await page.getByRole('button', { name: 'Take it back' }).click()
    expect(await headline(page)).toBe('harbour is failing. Three things need you.')
  })

  // parts.md, "Focus, keys and motion"
  it('can be gone through by key, and every decision undone', async () => {
    const { page, faults } = await open()
    // The first one says all that is needed as it stands.
    expect(await openThings(page)).toEqual([])

    await page.keyboard.press('1')
    await page.getByText('It is on the queue, for the next agent that is free.').waitFor()
    await page.getByRole('heading', { name: /Two things need you\.$/ }).waitFor()
    expect(await page.locator('.done h3').textContent()).toBe(sentence.means)
    expect(await openThings(page)).toEqual(['harbour-2'])
    expect(await page.locator('.lane').textContent()).toContain('Problem 2 goes on')

    await page.keyboard.press('l')
    expect(await openThings(page)).toEqual(['harbour-3'])
    await page.keyboard.press('k')
    expect(await page.evaluate(() => document.activeElement?.closest('li')?.id)).toBe('harbour-2')

    await page.getByRole('button', { name: 'Undo' }).click()
    await page.getByRole('heading', { name: /Three things need you\.$/ }).waitFor()
    expect(await page.getByRole('button', { name: 'Undo' }).count()).toBe(0)
    expect(faults).toEqual([])
  })

  // parts.md, "A choice"
  it('says what comes of a choice to whoever is about to press it, until Escape', async () => {
    const { page, faults } = await open()
    const shown = () =>
      page
        .locator('.choose p')
        .evaluateAll((all) =>
          all.filter((one) => getComputedStyle(one).opacity === '1').map(({ id }) => id),
        )
    // The first one says it on its buttons.
    expect(await shown()).toEqual([])
    expect(await page.locator('#harbour-1 .choice').nth(1).textContent()).toContain(
      'Nobody repairs',
    )

    await page.locator('#harbour-2 .choice').nth(1).focus()
    expect(await shown()).toEqual(['harbour-2-1'])
    await page.keyboard.press('Escape')
    expect(await shown()).toEqual([])

    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    expect(faults).toEqual([])
  })

  // parts.md, "A fact"
  it('lets somebody ask why at a fact, in place', async () => {
    const { page, faults } = await open()
    const fact = page.getByRole('link', { name: '3 errors' }).first()
    const sheet = page.getByRole('dialog', { name: '3 errors' })

    await fact.click()
    await sheet.getByText('Counted from the first error on.').waitFor()
    // A key means the sheet, and never the choice of the thing under it.
    await page.keyboard.press('1')
    await sheet.getByText('Asked just now. It waits for an agent.').waitFor()
    await sheet.getByRole('button', { name: 'Take it back' }).click()
    await sheet.getByRole('button', { name: 'Find out why' }).waitFor()
    expect(await headline(page)).toBe('harbour is failing. Three things need you.')

    await page.keyboard.press('Escape')
    await sheet.waitFor({ state: 'hidden' })
    expect(await fact.getAttribute('aria-expanded')).toBeNull()
    await fact.click()
    await sheet.waitFor()
    await fact.click()
    await sheet.waitFor({ state: 'hidden' })
    expect(faults).toEqual([])
  })

  it('lets somebody ask why without a script as well', async () => {
    const { page } = await open({ javaScriptEnabled: false })
    await page.getByRole('link', { name: '3 errors' }).first().click()
    expect(await headline(page)).toBe('3 errors')

    await page.getByRole('button', { name: 'Find out why' }).click()
    await page.getByText('Asked just now. It waits for an agent.').waitFor()
    await page.getByRole('link', { name: 'Reflex' }).click()
    await page.getByRole('heading', { name: 'Why 3 errors?' }).waitFor()
  })

  // parts.md, "Autofix"
  it('sends each problem to an agent by itself once its switch is on', async () => {
    const { page, faults, meets } = await open()
    await page.getByRole('link', { name: 'harbour', exact: true }).last().click()
    await isAt(page, 'harbour#autofix')
    const turned = page.getByRole('switch', { name: 'Autofix' })
    expect(await turned.getAttribute('aria-checked')).toBe('false')

    await turned.press('Space')
    await page.getByRole('switch', { name: 'Autofix', checked: true }).waitFor()
    expect(await turned.evaluate((its) => its === document.activeElement)).toBe(true)
    expect(await page.getByRole('region', { name: 'Decide' }).count()).toBe(0)
    await meets('publish')
    await page.reload()
    const repairs = page.getByRole('region', { name: 'Repairs' })
    expect(await repairs.locator('.work').count()).toBe(4)

    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    await turned.click()
    await page.getByRole('switch', { name: 'Autofix', checked: false }).waitFor()
    expect(faults).toEqual([])
  })

  // pages.md, "The page of a project"
  it('lets somebody go through all that a project asks on its own page', async () => {
    const { page, faults } = await open()
    await page.getByRole('heading', { name: 'harbour', exact: true }).getByRole('link').click()
    await isAt(page, 'harbour')
    const toDecide = page.getByRole('region', { name: 'Decide' }).locator('.thing')
    const first = await toDecide.first().getAttribute('id')
    // What can be done stands at each, so none is open, and a key means the first.
    expect(await openThings(page)).toEqual([])
    await page.keyboard.press('2')
    await page.locator(`#${first}[data-decided]`).waitFor()
    expect(await openThings(page)).toEqual(['harbour-2'])

    await page.reload()
    const counted = page.getByRole('region', { name: 'Only counted' })
    await counted.getByText('Only counted').click()
    expect(await counted.getByRole('heading', { level: 3 }).allTextContents()).toEqual([
      'Downloads run out of disk while they unpack.',
    ])
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    expect(faults).toEqual([])
  })

  it('lays no text of a project over another, on a wide screen and on a phone', async () => {
    const { page } = await open()
    await page.getByRole('heading', { name: 'harbour', exact: true }).getByRole('link').click()
    await isAt(page, 'harbour')
    await page.getByRole('region', { name: 'Decide' }).waitFor()

    for (const width of [1440, 1000, 760, 390]) {
      await page.setViewportSize({ width, height: 900 })
      expect([width, await overlaps(page)]).toEqual([width, []])
    }
  })

  // parts.md, "Find"
  it('finds in place while somebody types, and opens the first by Enter', async () => {
    const { page, faults } = await open()
    await page.keyboard.press('/')
    const sheet = page.getByRole('dialog', { name: 'Find' })
    await sheet.getByRole('link', { name: 'harbour' }).waitFor()

    // The keys of the page are letters here.
    await page.keyboard.type('unknown 1j')
    await sheet.getByText('Nothing has "unknown 1j" in it.').waitFor()
    await sheet.getByRole('searchbox').fill('harbour disk')
    await sheet.getByRole('link', { name: 'Downloads run out of disk' }).waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toMatch(/^Downloads/)
    await sheet.getByRole('button', { name: 'Close' }).focus()
    await page.keyboard.press('2')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])

    await page.keyboard.press('Escape')
    expect(await sheet.isVisible()).toBe(false)
    // Nor did the 2 choose anything on the page behind it.
    await page.reload()
    expect(await headline(page)).toBe('harbour is failing. Three things need you.')

    await page.keyboard.press('/')
    await sheet.getByRole('searchbox').fill('1')
    await page.keyboard.press('Enter')
    await page.waitForURL('**/harbour/1')

    // Its own page takes the words as they are sent, and the same key leads to its field.
    await page.goto(new URL('/?find=', page.url()).href)
    await page.keyboard.press('/')
    await page.keyboard.type('disk')
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { name: '1 problem has "disk".' }).waitFor()
    expect(faults).toEqual([])
  })

  it('finds without a script as well', async () => {
    const { page } = await open({ javaScriptEnabled: false })
    await page.getByRole('link', { name: 'Find', exact: true }).click()
    await page.getByRole('searchbox').fill('disk')
    await page.getByRole('button', { name: 'Find' }).click()

    expect(await headline(page)).toBe('1 problem has "disk".')
    await page.getByRole('link', { name: 'Downloads run out of disk' }).click()
    expect(new URL(page.url()).pathname).toBe('/harbour/1')
  })

  // pages.md, "The page of a problem"
  it('lets somebody decide on the page of a problem, and tells what was done', async () => {
    const { page, faults } = await open()
    await page.getByRole('link', { name: 'More about it' }).first().click()
    await isAt(page, 'harbour/1')
    await page.getByRole('heading', { name: 'Downloads run out of disk' }).waitFor()

    await page.keyboard.press('2')
    await page.getByText('Somebody chose to only count it.').first().waitFor()
    await page.getByRole('button', { name: 'Let it ask me again' }).click()
    await page.getByRole('button', { name: 'Let an agent repair it' }).click()
    await page.getByText('A person asked for it.').waitFor()

    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    expect(faults).toEqual([])
  })

  it('takes no second choice while the first is under way, and says so', async () => {
    const { page } = await open()
    await page.goto(new URL('/harbour/1', page.url()).href)
    const [asked, answered] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
    await page.route('**/harbour/1', async (route) => {
      asked.resolve()
      await answered.promise
      await route.continue()
    })
    const repair = page.getByRole('button', { name: 'Let an agent repair it' })
    await repair.click()
    await asked.promise

    expect(await repair.isDisabled()).toBe(true)
    expect(await repair.evaluate((button) => button === document.activeElement)).toBe(true)
    answered.resolve()
    await page.getByText('A person asked for it.').waitFor()
    expect(await page.getByRole('button', { name: 'Take it back' }).isEnabled()).toBe(true)
  })

  it('never shows an older page than what somebody decided', async () => {
    const { page, faults } = await open({ timezoneId: 'Pacific/Kiritimati' })
    await page.context().clearCookies({ name: 'reflex-zone' })
    const [asked, released] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
    // The page asks for itself in the zone of its reader, and that answer comes late.
    let isHeld = false
    await page.route('**/harbour/1', async (route) => {
      if (isHeld || route.request().resourceType() !== 'fetch') return route.continue()
      isHeld = true
      const response = await route.fetch()
      asked.resolve()
      await released.promise
      return route.fulfill({ response })
    })
    await page.goto(new URL('/harbour/1', page.url()).href)
    await asked.promise

    await page.keyboard.press('2')
    const said = page.getByText('Somebody chose to only count it.')
    await said.first().waitFor()
    await page.evaluate(() => {
      document.addEventListener('shown', () => document.body.classList.add('is-shown-again'))
    })
    released.resolve()
    await page.locator('body.is-shown-again').waitFor()

    expect(await said.count()).toBeGreaterThan(0)
    expect(faults).toEqual([])
  })

  it('says what each hour held', async () => {
    const { page, faults } = await open()
    await page.goto(new URL('/harbour/1', page.url()).href)

    await page.getByRole('group', { name: 'Errors by the hour.' }).focus()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowRight')
    const latest = await page.locator('.hour').first().textContent()
    await page.keyboard.press('ArrowLeft')
    const before = await page.locator('.hour').first().textContent()

    expect(latest).toMatch(/^\d\d:00 to \d\d:00, /)
    // The hour may turn between the errors and the page.
    const held = [latest, before].map((said) => said?.split(', ')[1])
    expect(new Set(held)).toEqual(new Set(['0 errors', '3 errors']))
    expect(faults).toEqual([])
  })

  it('says that within the chart on the page of a problem as well', async () => {
    const { page } = await open()
    await page.goto(new URL('/harbour/1', page.url()).href)
    await page.getByRole('group', { name: 'Errors by the hour.' }).focus()
    await page.keyboard.press('ArrowLeft')

    const [chart, hour] = await Promise.all(
      ['.chart', '.hour'].map((selector) => page.locator(selector).first().boundingBox()),
    )
    if (!chart || !hour) throw new Error('the chart says nothing')
    expect(hour.x).toBeGreaterThanOrEqual(chart.x)
    expect(hour.y).toBeGreaterThanOrEqual(chart.y)
  })

  it('counts what is new, and changes nothing until that is pressed', async () => {
    const { page, meets } = await open()
    for (let nth = 0; nth < 3; nth++) await meets('publish')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

    const news = page.getByRole('button', { name: '1 new' })
    await news.waitFor()
    expect(await headline(page)).toBe('harbour is failing. Three things need you.')
    await news.click()
    await page.getByRole('heading', { name: /Four things need you\.$/ }).waitFor()
  })

  it('counts it as new when a problem comes to stand elsewhere while its page is open', async () => {
    const { page } = await open()
    await page.goto(new URL('/harbour/1', page.url()).href)
    // Somebody else decides, so this page is not told.
    const { status } = await page.request
      .post(page.url(), { form: { does: 'repair' } })
      .then((answer) => ({ status: answer.status() }))
    expect(status).toBeLessThan(400)
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

    await page.getByRole('button', { name: '1 new' }).click()
    await page.getByText('Waiting', { exact: true }).waitFor()
    expect(await page.getByText('Repair it?').count()).toBe(0)
  })

  it('tells the time of the reader, also of one far from the server', async () => {
    const { page, faults } = await open({ timezoneId: 'Pacific/Kiritimati' })
    const cookies = await page.context().cookies()
    const since = Number(cookies.find(({ name }) => name === 'reflex-looked')?.value.split('.')[0])
    const there = timeIn('Pacific/Kiritimati', since)
    expect(there).not.toBe(timeIn('UTC', since))

    const told = () => page.locator('.since summary').textContent()
    await expect.poll(told).toContain(there)
    await page.reload()
    expect(await told()).toContain(there)
    expect(faults).toEqual([])
  })

  // agent-native.md, 4: "People come and go, the work goes on"
  it('remembers a look, and none that it takes by itself', async () => {
    const { page } = await open()
    const remembered = async () =>
      (await page.context().cookies()).find(({ name }) => name === 'reflex-looked')?.value
    const first = await remembered()
    expect(first).toMatch(/^\d+\.\d+$/)

    const peeked = page.waitForResponse((answer) => answer.request().method() === 'GET')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    expect((await (await peeked).allHeaders())['set-cookie']).toBeUndefined()
    expect(await remembered()).toBe(first)

    await page.reload()
    const again = await remembered()
    expect(again).not.toBe(first)
    expect(again?.split('.')[0]).toBe(first?.split('.')[0])
  })

  it.each([
    ['wide and dark', 1440, 'dark'],
    ['wide and light', 1440, 'light'],
    ['small and dark', 390, 'dark'],
  ] as const)('can be used by everybody: %s', async (_, width, colorScheme) => {
    const { page, faults } = await open({ colorScheme, viewport: { width, height: 844 } })
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()

    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    expect(faults).toEqual([])
  })
})
