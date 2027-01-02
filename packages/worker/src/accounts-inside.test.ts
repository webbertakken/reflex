import { memory } from '@reflex/ledger/memory'
import type { Noted } from '@reflex/strangers'
import { describe, expect, it } from 'vitest'
import { AccountsInside } from './accounts-inside.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const now = Date.parse('2026-12-26T10:00:00Z')
const mona = { number: 583231, name: 'mona' }

describe('an account that somebody opens by themselves', () => {
  it('is one for each, also when they press twice', () => {
    const inside = AccountsInside.on(memory())

    expect(inside.openOwn('mona', mona, now)).toEqual({ opened: true })
    expect(inside.openOwn('mona-2', mona, now)).toEqual({
      refused: 'you have opened one already, or three within 30 days',
    })
  })
})

/** An account that somebody ended with a project in it, and a second project that was ended before that. */
const ended = () => {
  const [inside, logged] = [AccountsInside.on(memory()), [] as Noted[]]
  inside.openOwn('mona', mona, now)
  const objects = ['harbour', 'tram'].map((project) => {
    const enlisted = inside.enlist('mona', project, now)
    if ('refused' in enlisted) throw new Error(enlisted.refused)
    return enlisted.object
  })
  inside.change('mona', { does: 'end', project: 'tram' }, mona.number, now - DAY)
  inside.change('mona', { does: 'end', project: null }, mona.number, now)
  const emptied: string[] = []
  const clear = (
    at: number,
    empty = async (object: string): Promise<void> => void emptied.push(object),
  ) => inside.clear(empty, at, (noted) => void logged.push(noted))
  return { inside, objects, emptied, clear, logged }
}

// docs/specs/014-accounts/accounts.md, "When it ends"
describe('what was ended', () => {
  it('is emptied after 30 days, each at its own time, and forgotten then', async () => {
    const { inside, objects, emptied, clear, logged } = ended()
    const [harbour, tram] = objects

    expect(await clear(now + 28 * DAY)).toBe(now + 29 * DAY)
    expect(emptied).toEqual([])
    expect(await clear(now + 29 * DAY)).toBe(now + 30 * DAY)
    expect(emptied).toEqual([tram])
    expect(await clear(now + 30 * DAY)).toBeNull()
    expect(emptied).toEqual([tram, harbour])
    expect(inside.openOwn('mona', mona, now)).toEqual({
      refused: 'somebody had the name mona before',
    })
    expect(inside.openOwn('mona-2', mona, now)).toEqual({ opened: true })
    expect(logged).toEqual([
      { level: 'info', what: 'a project that was ended is gone', project: 'mona/tram' },
      { level: 'info', what: 'a project that was ended is gone', project: 'mona/harbour' },
      { level: 'info', what: 'an account that was ended is gone', account: 'mona' },
    ])
  })

  it('is tried again an hour later when it cannot be emptied, beside others that can', async () => {
    const { inside, objects, emptied, clear, logged } = ended()
    const at = now + 30 * DAY
    const empty = async (object: string) => {
      if (object === objects[0]) throw new Error('it is not there now')
      emptied.push(object)
    }

    expect(await clear(at, empty)).toBe(at + HOUR)
    expect(emptied).toEqual([objects[1]])
    expect(inside.openOwn('mona', { number: 1, name: 'lisa' }, at)).toHaveProperty('refused')
    expect(logged.find(({ level }) => level === 'error')).toMatchObject({
      what: 'a project that was ended is not gone',
      project: 'mona/harbour',
    })

    expect(await clear(at + HOUR)).toBeNull()
    expect(emptied).toEqual([objects[1], objects[0]])
  })
})

describe('what is changed in an account', () => {
  it('is changed by whoever is in it at that moment, and by nobody else', () => {
    const inside = AccountsInside.on(memory())
    inside.openOwn('mona', mona, now)
    const end = { does: 'end', project: null } as const

    expect(inside.change('mona', end, 480938, now)).toEqual({
      refused: 'you are not in it any more',
    })
    expect(inside.whole('mona', now).gone).toBeNull()
    expect(inside.change('mona', end, mona.number, now)).toEqual({ done: true })
    expect(inside.change('mona', end, mona.number, now)).toEqual({
      refused: 'mona was ended, and can only be taken back',
    })
  })
})

/** An account with a project that is called as its object is, and one from later. */
const withOneFromBefore = () => {
  const [inside, logged] = [AccountsInside.on(memory()), [] as Noted[]]
  inside.openOwn('mona', mona, now)
  inside.enlist('mona', 'harbour', now, 'harbour')
  inside.enlist('mona', 'tram', now)
  const note = (noted: Noted) => void logged.push(noted)
  const bringNear = (move: (object: string) => Promise<string>) => inside.bringNear(move, now, note)
  return { inside, logged, bringNear, place: () => inside.takes('mona', 'harbour')?.object }
}

// docs/specs/003-system-architecture/architecture.md, "Where an object lives"
describe('a project that was there before the accounts', () => {
  it('is moved to another object, and no other project is', async () => {
    const { inside, logged, bringNear, place } = withOneFromBefore()
    expect(inside.hasFarAway()).toBe(true)
    const moved: string[] = []

    expect(await bringNear(async (object) => `near ${moved.push(object)}`)).toBeNull()
    expect(moved).toEqual(['harbour'])
    expect(place()).toBe('near 1')
    expect(inside.hasFarAway()).toBe(false)
    expect(logged).toEqual([
      { level: 'info', what: 'a project was moved near', project: 'harbour' },
    ])
  })

  it('stays where it is when it cannot be moved, and is tried again an hour later', async () => {
    const { logged, bringNear, place } = withOneFromBefore()

    expect(await bringNear(() => Promise.reject(new Error('it is too large')))).toBe(now + HOUR)
    expect(place()).toBe('harbour')
    expect(logged).toMatchObject([{ level: 'error', what: 'a project was not moved near' }])
  })
})
