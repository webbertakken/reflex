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
