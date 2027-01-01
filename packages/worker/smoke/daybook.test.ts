import { chromium, type Browser } from 'playwright-core'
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

const open = async (javaScriptEnabled: boolean) => {
  const reflex = await Reflex.start(await Reflex.newFolder())
  onTestFinished(reflex.stop)
  await reflex.ask('PUT', '/harbour', { body: { users: 'visits' } })
  for (const title of ['The first', 'The second']) {
    const body = { id: title.replace(' ', '-'), title, says: 'The tram kept the day.' }
    await reflex.ask('POST', '/harbour/notes', { body })
  }
  const context = await browser.newContext({ colorScheme: 'dark', javaScriptEnabled })
  onTestFinished(() => context.close())
  const page = await context.newPage()
  await page.goto(`${reflex.address}/harbour/days`)
  return { page, title: page.locator('.leaf h2') }
}

// docs/specs/017-daybook/daybook.md
describe('the daybook in a browser', { timeout: 20_000 }, () => {
  it.each([
    ['with', true],
    ['without', false],
  ])('takes a note of a person and gives it back, %s a script', async (_, hasScript) => {
    const { page, title } = await open(hasScript)
    await page.getByText('Write a note').click()
    await page.getByLabel('Your note').fill('Call the pier.')
    await page.getByLabel('What it is').selectOption('idea')
    await page.getByText('Keep it').click()
    await page.waitForURL('**/harbour/days/*note=harbour%2F3')
    expect(await title.textContent()).toBe('Call the pier')

    await page.getByText('Take it back').click()
    await page.waitForURL(/\/harbour\/days\/[\d-]+$/)
    expect(await title.textContent()).toBe('The second')
  })

  it('goes from note to note by key', async () => {
    const { page, title } = await open(true)
    expect(await title.textContent()).toBe('The second')
    await page.keyboard.press('j')
    await page.waitForURL('**note=harbour%2F1')
    expect(await title.textContent()).toBe('The first')
    await page.keyboard.press('k')
    await page.waitForURL('**note=harbour%2F2')
  })
})
