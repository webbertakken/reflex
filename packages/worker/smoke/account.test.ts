import { AxeBuilder } from '@axe-core/playwright'
import { chromium, type Browser } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

const vocabulary = { users: 'visits', steps: ['pull'] }

let browser: Browser

beforeAll(async () => {
  const [, opened] = await Promise.all([
    Reflex.build(),
    chromium.launch({ args: ['--mute-audio'] }),
  ])
  browser = opened
})
afterAll(() => browser.close())

// docs/specs/014-accounts/accounts.md
describe('somebody who is new at a hosted Reflex', { timeout: 20_000 }, () => {
  it('opens an account, and has a project in it with a key and a few words', async () => {
    const [data, folder] = [await Reflex.newFolder(), await Reflex.newFolder()]
    await Reflex.hostedIn(folder, {
      REFLEX_GITHUB_ID: 'an app',
      REFLEX_GITHUB_SECRET: 'a secret',
      REFLEX_PEOPLE: '583231',
    })
    const first = await Reflex.start(data, folder)
    onTestFinished(first.stop)
    // The first question makes the tables.
    await first.ask('POST', '/mona/harbour', { body: {} })
    await first.stop()
    const cookie = await Reflex.signIn(data, { isLetIn: false })

    const reflex = await Reflex.start(data, folder)
    onTestFinished(reflex.stop)
    const context = await browser.newContext({
      colorScheme: 'dark',
      permissions: ['clipboard-read', 'clipboard-write'],
      // A page with the times of another zone is drawn again at once, and keeps all that it can do.
      timezoneId: 'Pacific/Kiritimati',
      hasTouch: true,
      isMobile: true,
    })
    onTestFinished(() => context.close())
    await context.addCookies([{ ...cookie, url: reflex.address.replace('http:', 'https:') }])
    const page = await context.newPage()
    const failsAxe = async () => (await new AxeBuilder({ page }).analyze()).violations
    const copied = () => page.evaluate(() => navigator.clipboard.readText())

    await page.goto(reflex.address)
    expect(await failsAxe()).toEqual([])
    expect(await page.getByRole('textbox').inputValue()).toBe('mona')
    await page.getByRole('button', { name: 'Open this account' }).click()
    await page.getByRole('heading', { name: 'Your first project is three steps away.' }).waitFor()
    expect(new URL(page.url()).pathname).toBe('/mona')
    expect(await failsAxe()).toEqual([])

    // Whoever holds a phone takes the address along to the computer of the agent.
    await page.locator('.there').getByRole('button', { name: 'Copy' }).click()
    await expect.poll(copied).toBe(`${reflex.address}/mona`)

    await page.getByRole('button', { name: 'Make the key' }).click()
    const once = page.locator('.once')
    await once.getByRole('button', { name: 'Copy' }).click()
    await once.getByRole('button', { name: 'Copied' }).waitFor()
    const key = await copied()
    expect(key).toMatch(/^reflex-makers-[\da-f]{64}$/)
    expect(await failsAxe()).toEqual([])

    await page.locator('[data-step=agent]').getByRole('button', { name: 'Copy' }).click()
    await expect.poll(copied).toContain(`Its address at Reflex: ${reflex.address}/mona/<name>`)

    const headers = { authorization: `Bearer ${key}` }
    expect(await reflex.ask('PUT', '/mona/harbour', { body: vocabulary, headers })).toEqual([
      204,
      '',
    ])
    const ofProject = await context.newPage()
    await ofProject.goto(`${reflex.address}/mona/harbour`)
    await ofProject.getByText('It has waited for its first message since').waitFor()
    expect((await new AxeBuilder({ page: ofProject }).analyze()).violations).toEqual([])
    await page.bringToFront()

    // The page goes on by itself, and the key that it shows stays.
    await page.getByRole('heading', { name: 'harbour is set up. Now use it once.' }).waitFor()
    await once.getByText(key).waitFor()
    expect(await failsAxe()).toEqual([])
    await page.getByText('Nothing comes?').click()
    await page.locator('[data-step=message]').getByRole('button', { name: 'Copy' }).click()
    await expect
      .poll(copied)
      .toContain(`no message of it has come to ${reflex.address}/mona/harbour`)

    const message = { place: 'server', version: '1.0.0', by: 'person', runs: 1 }
    expect(await reflex.ask('POST', '/mona/harbour', { body: message, headers })).toEqual([204, ''])
    await page.getByRole('heading', { name: 'The first message of harbour came.' }).waitFor()
    await once.getByText(key).waitFor()
    await page.getByRole('heading', { name: 'Now: Let agents do the repairs' }).waitFor()
    // What stands below the steps goes on with them.
    await page.getByRole('heading', { name: 'Messages in' }).waitFor()
    expect(await failsAxe()).toEqual([])

    await ofProject.bringToFront()
    await ofProject.locator('h1', { hasText: 'harbour' }).waitFor()
    await ofProject.getByText('It has waited').waitFor({ state: 'detached' })
    await ofProject.close()

    await page.goto(`${reflex.address}/mona`)
    expect(await failsAxe()).toEqual([])
    await page.locator('[data-step=repairs]').getByRole('button', { name: 'Copy' }).click()
    await expect.poll(copied).toContain('/docs/instructions/set-up-agents.md')
    await page.getByRole('link', { name: 'harbour', exact: true }).click()
    expect(new URL(page.url()).pathname).toBe('/mona/harbour')
    expect(reflex.said()).not.toContain(key)
  })
})
