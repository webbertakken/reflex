import { describe, expect, it } from 'vitest'
import { Beginning } from './beginning.ts'
import { clock, now } from './night.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const known = { origin: 'https://reflex.example', account: 'mona', clock }
const harbour = { project: 'mona/harbour', since: now - HOUR, hasTold: false }
const tram = { project: 'mona/tram', since: now - 60 * HOUR, hasTold: true }

const inShort = (beginning: Beginning | null) =>
  beginning && [
    Wording.text(beginning.says),
    ...beginning.steps.map(({ stands, name }) => `${stands}: ${Wording.text(name)}`),
  ]

// docs/specs/014-accounts/accounts.md, "The first minute"
describe('the way to the first message', () => {
  it('begins with a key, and with an agent once there is one', () => {
    expect(inShort(Beginning.next(known, false))).toEqual([
      'Your first project is three steps away.',
      'now: Make a key',
      'later: Paste some words to your agent',
      'later: Use your project once',
    ])
    expect(inShort(Beginning.next(known, true))).toEqual([
      'Now hand it to your agent.',
      'done: The key is made',
      'now: Paste these words to your agent',
      'later: Use your project once',
    ])
  })

  it('has no key at home', () => {
    const atHome = { ...known, account: null }

    expect(inShort(Beginning.next(atHome, false))).toEqual([
      'Now hand it to your agent.',
      'now: Paste these words to your agent',
      'later: Use your project once',
    ])
    expect(Beginning.awaits(known, harbour).missed).toContain('REFLEX_KEY')
    expect(Beginning.awaits(atHome, harbour).missed).not.toContain('REFLEX_KEY')
  })

  it('waits for the first message once a project was set up, and says since when', () => {
    const beginning = Beginning.first(known, [harbour])

    expect(inShort(beginning)).toEqual([
      'mona/harbour is set up. Now use it once.',
      'done: The key is made',
      'done: Your agent set up mona/harbour',
      'now: Use mona/harbour once',
    ])
    expect(Wording.text(beginning?.below ?? [])).toBe(
      'It has waited for its first message since 07:40. This page shows it by itself.',
    )
    expect(beginning?.missed).toMatch(
      /^Reflex was set up in this repository, and no message of it has come to https:\/\/reflex\.example\/mona\/harbour yet\./,
    )
  })

  it('waits for the one that was set up last', () => {
    const ferry = { ...harbour, project: 'mona/ferry', since: now }

    for (const projects of [
      [harbour, ferry],
      [ferry, harbour],
    ]) {
      expect(Beginning.first(known, projects)?.project).toBe('mona/ferry')
    }
  })

  it('says so when that message came, for a day', () => {
    const told = { ...harbour, hasTold: true }

    expect(inShort(Beginning.first(known, [{ ...harbour, project: 'mona/ferry' }, told]))).toEqual([
      'The first message of mona/harbour came.',
      'done: The key is made',
      'done: Your agent set up mona/harbour',
      'done: The first message came',
    ])
    expect(Beginning.first(known, [{ ...told, since: now - 24 * HOUR }])).toBeNull()
    // The second one that tells something is no first one.
    expect(Beginning.first(known, [told, { ...told, project: 'mona/ferry' }])).toBeNull()
  })

  it('is over where another project told something, or may have', () => {
    expect(Beginning.first(known, [tram, harbour])).toBeNull()
    expect(Beginning.first(known, [{ ...harbour, hasTold: null }])).toBeNull()
  })

  it('leads on to the repairs, once for all projects', () => {
    const told = { ...harbour, hasTold: true }
    const lastOf = (hasAgents: boolean, began: typeof told) =>
      inShort(Beginning.first({ ...known, hasAgents }, [began]))?.slice(1)

    expect(lastOf(false, harbour)?.at(-1)).toBe('later: Let agents do the repairs')
    expect(lastOf(false, told)).toEqual([
      'done: The key is made',
      'done: Your agent set up mona/harbour',
      'done: The first message came',
      'now: Let agents do the repairs',
    ])
    expect(lastOf(true, harbour)?.at(-1)).toBe('done: Agents do the repairs')
    expect(lastOf(true, told)?.at(-1)).toBe('done: Agents do the repairs')
  })
})
