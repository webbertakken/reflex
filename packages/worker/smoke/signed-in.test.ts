import { createHash } from 'node:crypto'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { AxeBuilder } from '@axe-core/playwright'
import { chromium, type Browser } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

const headers = { authorization: 'Bearer a key' }
const vocabulary = { users: 'visits', steps: ['pull'] }
const visit = { place: 'browser', version: '1.0.4', by: 'person', runs: 1 }
const token = 'a1'.repeat(32)

let browser: Browser

beforeAll(async () => {
  const [, opened] = await Promise.all([
    Reflex.build(),
    chromium.launch({ args: ['--mute-audio'] }),
  ])
  browser = opened
})
afterAll(() => browser.close())

/** Signs mona in without GitHub, which no test may ask anything. */
const signInWithin = async (data: string): Promise<void> => {
  const folder = join(data, 'reflex-SignedIn')
  const files = (await readdir(folder)).filter((file) => /^[\da-f]+\.sqlite$/.test(file))
  const kept = new DatabaseSync(join(folder, String(files)))
  kept
    .prepare('INSERT INTO sessions (digest, account, name, until) VALUES (?, ?, ?, ?)')
    .run(createHash('sha256').update(token).digest('hex'), 583231, 'mona', Date.now() + 60_000)
  kept.close()
}

// docs/specs/013-signing-in/signing-in.md. GitHub's own part is tried in packages/sign-in.
describe('a hosted Reflex in a browser', () => {
  it('leads to GitHub, knows who is signed in, takes a choice, and lets go of them', async () => {
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.toldIn(folder, {
      REFLEX_KEY: 'a key',
      REFLEX_GITHUB_ID: 'an app',
      REFLEX_GITHUB_SECRET: 'a secret',
      REFLEX_PEOPLE: '583231',
    })
    const first = await Reflex.start(data, folder)
    onTestFinished(first.stop)
    expect(await first.ask('PUT', '/harbour', { body: vocabulary, headers })).toEqual([204, ''])
    const errors = [{ step: 'pull' }]
    expect(await first.ask('POST', '/harbour', { body: { ...visit, errors } })).toEqual([204, ''])

    const context = await browser.newContext({ colorScheme: 'dark' })
    onTestFinished(() => context.close())
    const page = await context.newPage()
    expect((await page.goto(`${first.address}/harbour/1`))?.status()).toBe(401)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    const wayIn = await page.getByRole('link', { name: 'Sign in with GitHub' }).getAttribute('href')
    // A browser would go on to GitHub from here, and no test may.
    const answer = await context.request.get(`${first.address}${wayIn}`, { maxRedirects: 0 })
    const asked = new URL(String(answer.headers()['location'])).searchParams
    expect(asked.get('redirect_uri')).toBe(`${first.address}/_/signed-in`)

    const session = { name: '__Host-reflex-session', value: token, secure: true, httpOnly: true }
    await context.addCookies([{ ...session, url: first.address.replace('http:', 'https:') }])
    expect((await page.goto(`${first.address}/harbour/1`))?.status()).toBe(401)
    await first.stop()
    await signInWithin(data)

    const reflex = await Reflex.start(data, folder)
    onTestFinished(reflex.stop)
    expect((await page.goto(`${reflex.address}/harbour/1`))?.status()).toBe(200)
    await expect.poll(() => page.locator('footer').textContent()).toContain('Signed in as mona.')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await page.getByRole('button', { name: 'Repair it' }).click()
    await expect.poll(() => reflex.said()).toContain('"who":583231')

    await page.getByRole('link', { name: 'Sign out' }).click()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.getByRole('button', { name: 'Everywhere' }).click()
    await page.getByRole('heading', { name: 'Sign in to read this.' }).waitFor()
  })
})
