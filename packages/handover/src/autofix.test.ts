import type { AutofixNow, News } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Autofix } from './autofix.ts'
import { now, quiet } from './night.ts'
import { Wording } from './wording.ts'

const off: AutofixNow = { since: null, open: 0, most: 30, isFull: false }
const on: AutofixNow = { ...off, since: now }

const told = (about: AutofixNow) => Autofix.text(Autofix.of(about))

const at = (project: string, isAutofixed: boolean, more: Partial<News> = {}) => ({
  project,
  news: { ...quiet, isAutofixed, ...more },
})

const together = (...those: ReturnType<typeof at>[]) => {
  const says = Autofix.together(those)
  return says && Wording.text(says)
}

// docs/specs/004-interface-design/parts.md, "Autofix"
describe('autofix on the page of its project', () => {
  const offers =
    'autofix: off. Each problem waits for you. With autofix it goes to an agent by itself, once, however many errors it has.'

  it.each([
    [0, offers],
    [1, `${offers} The one that is open goes at once.`],
    [12, `${offers} The twelve that are open go at once.`],
    [55, `${offers} The 55 that are open go as well, at most 30 in 24 hours.`],
  ])('says what it would do, with %i open', (open, says) => {
    expect(told({ ...off, open })).toBe(says)
  })

  it('says what it does while it is on, and which wait for room', () => {
    const does =
      'autofix: on. Each problem goes to an agent by itself, once, however many errors it has.'

    expect(told(on)).toBe(does)
    // Those go within the hour.
    expect(told({ ...on, open: 2 })).toBe(does)
    expect(told({ ...on, isFull: true })).toBe(does)
    expect(told({ ...on, open: 1, isFull: true })).toBe(
      `${does} 30 went in 24 hours, so one waits until there is room.`,
    )
    expect(told({ ...on, open: 2, isFull: true })).toBe(
      `${does} 30 went in 24 hours, so two wait until there is room.`,
    )
  })
})

describe('autofix of several projects', () => {
  it('leads to where it can be turned on', () => {
    expect(together(at('tram', false))).toBe(
      'Autofix is off, so each problem waits for you. Turn it on at tram.',
    )
    expect(together(at('tram', false), at('ferry', false))).toBe(
      'Autofix is off, so each problem waits for you. Turn it on at tram and ferry.',
    )
    expect(together(at('tram', true), at('ferry', false), at('quay', false))).toBe(
      'Autofix is on at tram. You can turn it on at ferry and quay as well.',
    )
  })

  it('is short once it is on everywhere', () => {
    expect(together(at('tram', true))).toBe('Autofix is on at tram.')
    expect(together(at('tram', true), at('ferry', true))).toBe('Autofix is on at all two projects.')
  })

  it('leaves out what never told anything', () => {
    expect(together()).toBeNull()
    expect(together(at('tram', false, { lastMessage: null }))).toBeNull()
  })
})
