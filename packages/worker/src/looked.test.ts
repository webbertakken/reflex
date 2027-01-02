import { describe, expect, it } from 'vitest'
import { Looked } from './looked.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const start = Date.parse('2026-12-26T09:00:00Z')

/** Since when each of these looks was told, by a browser that keeps its cookie. */
const told = (...looks: number[]) => {
  let cookie: string | null = null
  return looks.map((at) => {
    const since = Looked.since(cookie, at)
    cookie = String(Looked.now(cookie, at, true).split(';')[0])
    return since
  })
}

// docs/specs/004-interface-design/agent-native.md, 4: "People come and go, the work goes on"
describe('since when a page tells', () => {
  it('is the last 24 hours for who never looked before', () => {
    expect(told(start)).toEqual([start - 24 * HOUR])
  })

  it('is their last look, once that was an hour ago', () => {
    expect(told(start, start + HOUR, start + 9 * HOUR)).toEqual([
      start - 24 * HOUR,
      start,
      start + HOUR,
    ])
  })

  it('is their last look also when that was the first of its visit, or is this very moment', () => {
    const cookie = `reflex-looked=${start}.${start}`

    expect(Looked.since(cookie, start)).toBe(start)
    expect(Looked.since(cookie, start + 2 * HOUR)).toBe(start)
  })

  it('stays the same for as long as they keep looking', () => {
    const nearly = HOUR - 1

    expect(
      told(start, start + 5 * HOUR, start + 5 * HOUR + nearly, start + 5 * HOUR + 2 * nearly),
    ).toEqual([start - 24 * HOUR, start, start, start])
  })

  it.each([
    ['nothing', null],
    ['another cookie', 'other-reflex-looked=1.2'],
    ['words', 'reflex-looked=now.then'],
    ['one moment', `reflex-looked=${start}`],
    ['a third one', `reflex-looked=${start}.${start}.1`],
    ['a look that is still to come', `reflex-looked=${start}.${start + 2}`],
    ['a visit that tells from after it', `reflex-looked=${start}.${start - 1}`],
  ])('is the last 24 hours when the cookie holds %s', (_, cookies) => {
    expect(Looked.since(cookies, start + 1)).toBe(start + 1 - 24 * HOUR)
  })

  it('is found among other cookies', () => {
    const cookies = `a=1; reflex-looked=${start}.${start + 9 * HOUR}; b=2`

    expect(Looked.since(cookies, start + 9 * HOUR + MINUTE)).toBe(start)
  })
})

describe('a look at a page that was written before', () => {
  it('is older than the last one only where that was at a newer page', () => {
    const cookie = `reflex-looked=${start}.${start + HOUR}`
    const isAfter = (written: number, cookies: string | null = cookie) =>
      Looked.isAfter(cookies, written, start + 2 * HOUR)

    expect(isAfter(start + HOUR - 1)).toBe(true)
    expect(isAfter(start + HOUR)).toBe(false)
    expect(isAfter(start, null)).toBe(false)
    expect(isAfter(start, 'reflex-looked=now.then')).toBe(false)
  })
})

describe('the cookie of a look', () => {
  it('holds two moments, for no script and no other site to read', () => {
    expect(Looked.now(null, start, true)).toBe(
      `reflex-looked=${start - 24 * HOUR}.${start}; Max-Age=34560000; Path=/; HttpOnly; SameSite=Lax; Secure`,
    )
  })

  it('works on a machine that has no certificate', () => {
    expect(Looked.now(null, start, false)).not.toContain('Secure')
  })
})
