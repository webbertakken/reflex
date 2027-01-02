import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

const front = {
  ...mona,
  'x-forwarded-prefix': '/reflex',
  'x-forwarded-host': 'desk.example',
  accept: 'text/html',
}
const line = { at: Date.parse('2026-12-26T08:00:00Z'), level: 'error', from: 'api' }

const start = async () => {
  const opened = open({ keepsLines: true, framedBy: ['https://port.example'] })
  await opened.put(vocabulary)
  const logs = [{ ...line, line: 'no room href="/x" for <a href="/y">' }]
  await opened.post({ place: 'server', version: '1.0.4', by: 'person', logs }, mona)
  const get = (headers: HeadersInit = front, path = '/mona/harbour/errors/1') =>
    opened.door(new Request(`https://reflex.example${path}`, { headers }))
  const resolve = (headers: Record<string, string>) =>
    opened.door(
      new Request('https://reflex.example/mona/harbour/errors/1', {
        method: 'POST',
        headers: { ...front, 'content-type': 'application/x-www-form-urlencoded', ...headers },
        body: 'does=resolve',
      }),
    )
  return { get, resolve }
}

const digestOf = async (text: string): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Buffer.from(bytes).toString('base64')
}

describe('a page behind another server', () => {
  it('has every address under the path that it stands at', async () => {
    const { get } = await start()
    const html = await (await get()).text()

    expect(html).toContain('<html data-under="/reflex" lang="en-GB"')
    expect(html).toContain(' href="/reflex/mona/harbour/errors')
    expect(html).toContain(' src="/reflex/_/')
    expect(html).toContain('url(/reflex/_/sentences.woff2)')
    expect(html).not.toMatch(/ (?:href|src|action)="\/(?!reflex\/)/)
    expect(html).toContain('no room href=&quot;/x&quot; for &lt;a href=&quot;/y&quot;&gt;')
  })

  it('may load, ask and send under that path alone, with its styles as they are there', async () => {
    const { get } = await start()
    const answer = await get()
    const bounds = String(answer.headers.get('content-security-policy'))
    const styles = [...(await answer.text()).matchAll(/<style>([^]*?)<\/style>/g)]

    for (const what of ['script', 'font', 'connect'])
      expect(bounds).toContain(`; ${what}-src https://desk.example/reflex/;`)
    expect(bounds).toContain('; form-action https://desk.example/reflex/;')
    expect(bounds).toContain("; frame-ancestors 'self' https://port.example")
    expect(styles.length).toBeGreaterThan(1)
    for (const [, style] of styles)
      expect(bounds).toContain(`'sha256-${await digestOf(String(style))}'`)
  })

  it('has nothing fetched ahead, nor lets go of what that software fetched', async () => {
    const { get, resolve } = await start()
    const answer = await resolve({ origin: 'https://desk.example' })

    expect(await (await get()).text()).not.toContain('speculationrules')
    expect(answer.status).toBe(303)
    expect(answer.headers.get('clear-site-data')).toBeNull()
  })

  it('remembers a look under that path', async () => {
    const { get } = await start()
    const [cookie] = (await get(front, '/')).headers.getSetCookie()

    expect(cookie).toMatch(/^reflex-looked=.*; Path=\/reflex\/; HttpOnly/)
  })

  it('takes a choice from there, and leads back to where it was made', async () => {
    const { resolve } = await start()
    const from = 'https://desk.example/reflex/mona/harbour/errors/1?within=7d'
    const answer = await resolve({ origin: 'https://desk.example', referer: from })

    expect(answer.status).toBe(303)
    expect(answer.headers.get('location')).toBe('/reflex/mona/harbour/errors/1?within=7d')
  })

  it('takes none from another site', async () => {
    const { resolve } = await start()

    expect((await resolve({ origin: 'https://else.example' })).status).toBe(403)
  })

  it('is a text without another word in it', async () => {
    const { get } = await start()
    const text = await (await get({ ...front, accept: '*/*' })).text()

    expect(text).toBe(await (await get(mona)).text())
  })

  it.each([
    ['no key', { authorization: '' }],
    ['no host', { 'x-forwarded-host': '' }],
    ['a path that is none', { 'x-forwarded-prefix': '/reflex"><script>' }],
    ['a host that is none', { 'x-forwarded-host': "desk.example; script-src 'unsafe-inline'" }],
    ['another scheme', { 'x-forwarded-proto': 'ftp' }],
  ])('is as it is with %s', async (_, changes) => {
    const { get } = await start()
    const headers = Object.fromEntries(
      Object.entries({ ...front, ...changes }).filter(([, value]) => value !== ''),
    )

    expect(await (await get(headers)).text()).not.toContain('"/reflex')
  })
})
