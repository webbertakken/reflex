import { AxeBuilder } from '@axe-core/playwright'
import { chromium, type Browser } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'
import { Site } from './site.ts'

const vocabulary = { users: 'visits', steps: ['pull'] }
const visit = { place: 'browser', version: '1.0.4', by: 'person', runs: 1 }

let browser: Browser

beforeAll(async () => {
  const [, opened] = await Promise.all([
    Reflex.build(),
    chromium.launch({ args: ['--mute-audio'] }),
  ])
  browser = opened
})
afterAll(() => browser.close())

// docs/specs/013-signing-in/signing-in.md. GitHub's own part is tried in packages/sign-in.
describe('a hosted Reflex in a browser', { timeout: 20_000 }, () => {
  it('leads to GitHub, knows who is signed in, takes a choice, and lets go of them', async () => {
    const shown = { frame: '' }
    const software = await Site.start(
      async () => new Response(shown.frame, { headers: { 'content-type': 'text/html' } }),
    )
    onTestFinished(software.stop)
    const desk = software.address.replace('127.0.0.1', 'localhost')
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.hostedIn(folder, {
      REFLEX_GITHUB_ID: 'an app',
      REFLEX_GITHUB_SECRET: 'a secret',
      REFLEX_FRAMED_BY: desk,
    })
    const first = await Reflex.start(data, folder)
    onTestFinished(first.stop)
    const { makers: headers } = await first.openAccount()
    expect(await first.ask('PUT', '/mona/harbour', { body: vocabulary, headers })).toEqual([
      204,
      '',
    ])
    const errors = [{ step: 'pull' }]
    expect(await first.ask('POST', '/mona/harbour', { body: { ...visit, errors } })).toEqual([
      204,
      '',
    ])

    const context = await browser.newContext({ colorScheme: 'dark' })
    onTestFinished(() => context.close())
    const page = await context.newPage()
    expect((await page.goto(`${first.address}/mona/harbour/1`))?.status()).toBe(401)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    const wayIn = await page.getByRole('link', { name: 'Sign in with GitHub' }).getAttribute('href')
    // A browser would go on to GitHub from here, and no test may.
    const answer = await context.request.get(`${first.address}${wayIn}`, { maxRedirects: 0 })
    const asked = new URL(String(answer.headers()['location'])).searchParams
    expect(asked.get('redirect_uri')).toBe(`${first.address}/_/signed-in`)

    await first.stop()
    const cookie = await Reflex.signIn(data, { isLetIn: true })
    await context.addCookies([{ ...cookie, url: first.address.replace('http:', 'https:') }])

    const reflex = await Reflex.start(data, folder)
    onTestFinished(reflex.stop)
    expect((await page.goto(`${reflex.address}/mona/harbour/1`))?.status()).toBe(200)
    await expect.poll(() => page.locator('footer').textContent()).toContain('Signed in as mona.')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await page.getByRole('button', { name: 'Repair it' }).click()
    await expect.poll(() => reflex.said()).toContain('"who":583231')

    // Another host shows it in a frame, where the cookie of this page does not come along.
    shown.frame = `<!doctype html><title>Desk</title><iframe src="${reflex.address}/mona/harbour/1" title="harbour 1" width="600" height="700"></iframe>`
    const around = await context.newPage()
    await around.goto(desk)
    const frame = around.frameLocator('iframe')
    const [window] = await Promise.all([
      context.waitForEvent('page'),
      frame.getByRole('link', { name: 'Sign in with GitHub' }).click(),
    ])
    await frame.getByText('Signed in as mona.').waitFor()
    await expect.poll(() => window.isClosed()).toBe(true)

    await page.getByRole('link', { name: 'Sign out' }).click()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.getByRole('button', { name: 'In this browser' }).click()
    await page.getByRole('heading', { name: 'Sign in to read this.' }).waitFor()
    await around.reload()
    await frame.getByRole('heading', { name: 'Sign in to read this.' }).waitFor()
  })
})
