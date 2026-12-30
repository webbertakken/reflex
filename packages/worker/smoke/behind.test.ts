import { chromium, type Browser } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'
import { Site } from './site.ts'

let browser: Browser
beforeAll(async () => {
  ;[browser] = await Promise.all([chromium.launch({ args: ['--mute-audio'] }), Reflex.build()])
})
afterAll(() => browser.close())

/** Software that hands on what lies under `/reflex/` with a key, and shows it in a frame of its own page. */
const desk = async (path: string) => {
  const folder = await Reflex.newFolder()
  await Reflex.hostedIn(folder, { AT_HOME: 'with keys' })
  const reflex = await Reflex.start(await Reflex.newFolder(), folder)
  onTestFinished(reflex.stop)
  const { makers } = await reflex.openAccount()
  await reflex.ask('PUT', '/mona/harbour', { body: { users: 'visits' }, headers: makers })
  const send = (line: string) => {
    const logs = [{ at: Date.now(), level: 'error', from: 'api', line }]
    const body = { place: 'server', version: '1.0.0', by: 'person', logs }
    return reflex.ask('POST', '/mona/harbour', { body, headers: makers })
  }
  await send('no room for 3 ships')

  const software = await Site.start(async (request) => {
    const { pathname, search, host } = new URL(request.url)
    if (!pathname.startsWith('/reflex/')) {
      const frame = `<!doctype html><title>Desk</title><iframe src="/reflex${path}" width="1200" height="700"></iframe>`
      return new Response(frame, { headers: { 'content-type': 'text/html' } })
    }
    const headers = new Headers(request.headers)
    for (const name of ['connection', 'host', 'content-length']) headers.delete(name)
    headers.set('authorization', makers.authorization)
    headers.set('x-forwarded-prefix', '/reflex')
    headers.set('x-forwarded-host', host)
    headers.set('x-forwarded-proto', 'http')
    const { method } = request
    const body = method === 'GET' ? null : await request.arrayBuffer()
    const at = `${reflex.address}${pathname.slice('/reflex'.length)}${search}`
    const answer = await fetch(at, { method, headers, body, redirect: 'manual' })
    const { status } = answer
    return new Response(status === 303 ? null : await answer.arrayBuffer(), {
      status,
      headers: answer.headers,
    })
  })
  onTestFinished(software.stop)

  const context = await browser.newContext({ colorScheme: 'dark' })
  onTestFinished(() => context.close())
  const page = await context.newPage()
  const [wrong, asked]: [string[], string[]] = [[], []]
  page.on('console', (said) => said.type() === 'error' && wrong.push(said.text()))
  page.on('pageerror', (error) => wrong.push(error.message))
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  await page.goto(software.address)
  const [, frame] = page.frames()
  if (frame === undefined) throw new Error('there is no frame')
  return { page, frame, wrong, asked, send }
}

describe('the pages of a Reflex behind another server', { timeout: 30_000 }, () => {
  it('lead on, take a choice and find, all under that path', async () => {
    const { page, frame, wrong, asked } = await desk('/mona/harbour/errors')

    await frame.getByRole('link', { name: 'no room for' }).click()
    await frame.getByRole('button', { name: 'Resolve' }).click()
    await frame.getByRole('button', { name: 'Unresolve' }).waitFor()
    await page.keyboard.press('/')
    await frame.getByRole('searchbox', { name: 'Find' }).fill('harbour')
    await frame.locator('.found h3').first().waitFor()

    expect(asked.filter((path) => path !== '/' && !path.startsWith('/reflex/'))).toEqual([])
    expect(asked.some((path) => path.endsWith('.woff2'))).toBe(true)
    expect(wrong).toEqual([])
  })

  it('show lines as they come', async () => {
    const { frame, wrong, send } = await desk('/mona/harbour/logs#live')

    await send('the gate is open')
    await expect
      .poll(() => frame.locator('.stream .row-of-line .text').last().textContent(), {
        timeout: 5000,
      })
      .toBe('Error the gate is open')
    expect(wrong).toEqual([])
  })
})
