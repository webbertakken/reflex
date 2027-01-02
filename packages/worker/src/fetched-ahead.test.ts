import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { mona, now, open, visit, vocabulary } from './try-door.ts'

const start = async () => {
  const opened = open()
  await opened.put(vocabulary)
  await opened.post({ ...visit, errors: [{ step: 'pull', words: 'no such file' }] })
  return (method: string, headers: Record<string, string> = mona) => {
    const body = method === 'POST' ? new URLSearchParams({ does: 'repair' }) : null
    const address = 'https://reflex.example/mona/harbour/1'
    return opened.door(new Request(address, { method, body, headers }))
  }
}

// docs/specs/004-interface-design/pages.md, "How fast"
describe('a page that a browser may have fetched ahead', () => {
  it('names to the letter which ones it may, and says when it was written itself', async () => {
    const ask = await start()
    const answer = await ask('GET', { ...mona, accept: 'text/html' })
    const page = await answer.text()
    const [, rules = ''] = /<script type="speculationrules">([^<]*)</.exec(page) ?? []
    const digest = createHash('sha256').update(rules).digest('base64')

    expect(rules).toContain('/:account/:project')
    expect(answer.headers.get('content-security-policy')).toContain(
      `; script-src 'self' 'sha256-${digest}'; `,
    )
    expect(page).toContain(` data-at="${now}"`)
  })

  it('is let go of once its reader did something, for that is on it by then', async () => {
    const ask = await start()
    const gone = async (...[method, headers]: Parameters<typeof ask>) =>
      (await ask(method, headers)).headers.get('clear-site-data')

    expect(await gone('POST')).toBe('"prefetchCache"')
    expect(await gone('GET')).toBeNull()
    expect(await gone('POST', {})).toBeNull()
  })
})

// docs/specs/004-interface-design/agent-native.md, 4: "People come and go, the work goes on"
describe('the first page, fetched ahead', () => {
  const HOUR = 3_600_000
  const [since, last] = [now - 24 * HOUR, now - 9 * HOUR]
  const person = { ...mona, accept: 'text/html' }

  const looking = () => {
    const { door, clock } = open()
    const ask = (headers: Record<string, string>) => {
      const cookie = `reflex-looked=${since}.${last}`
      return door(new Request('https://reflex.example/', { headers: { cookie, ...headers } }))
    }
    return { ask, clock }
  }

  it('is no look at it, until the page tells of one', async () => {
    const { ask, clock } = looking()
    const ahead = await ask({ ...person, 'sec-purpose': 'prefetch' })
    const opened = await ask(person)
    clock.now += 5000
    const told = await ask({ ...mona, 'reflex-looked': String(now) })

    expect(ahead.headers.get('set-cookie')).toBeNull()
    expect(await ahead.text()).toMatch(new RegExp(`<html [^>]* data-at="${now}" +data-ahead`))
    expect(await opened.text()).not.toContain('data-ahead')
    expect(told.status).toBe(204)
    expect(told.headers.get('set-cookie')).toContain(`reflex-looked=${last}.${now};`)
    expect(told.headers.get('set-cookie')).toBe(opened.headers.get('set-cookie'))
  })

  it.each([
    ['one that they saw last', String(last), mona, 204, true],
    ['one from before that', String(last - 1), mona, 204, false],
    ['one that is still to come', String(now + 1), mona, 400, false],
    ['one of no moment', 'lately', mona, 400, false],
    ['one that they may not see', String(now), {}, 401, false],
  ])('remembers a look at %s as far as it can be', async (_, looked, who, status, isKept) => {
    const answer = await looking().ask({ ...who, 'reflex-looked': looked })

    expect(answer.status).toBe(status)
    expect(answer.headers.has('set-cookie')).toBe(isKept)
  })
})
