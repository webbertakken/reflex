import type { LeftOutAlike, News } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { LeftOutTold } from './left-out-told.ts'
import { clock, now, quiet } from './night.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

const alike = (more: Partial<LeftOutAlike> = {}): LeftOutAlike => ({
  kind: 'event',
  beside: [],
  count: 40,
  last: now - 2 * HOUR,
  place: 'browser',
  version: 'c0ffee1',
  ...more,
})

const lately = (...all: readonly LeftOutAlike[]) => ({
  all: all.reduce((sum, { count }) => sum + count, 0),
  days: 7,
  last: now - 2 * HOUR,
  alike: all,
})

const told = (...all: readonly LeftOutAlike[]) => {
  const its = LeftOutTold.of(lately(...all), clock)
  if (its === null) throw new Error('nothing is told')
  return its
}

const at = (project: string, leftOut: News['leftOut']) => ({
  project,
  news: { ...quiet, leftOut },
})

// docs/specs/004-interface-design/parts.md, "Left out"
describe('what was left out', () => {
  it('is nothing where nothing was', () => {
    expect(LeftOutTold.of(null, clock)).toBeNull()
  })

  it('says how much, how often, from where, and what to do', () => {
    const its = told(alike(), alike({ beside: ['page', 'open'], count: 1, place: 'server' }))

    expect(LeftOutTold.text('mona/harbour', its)).toEqual([
      '41 things were left out in 7 days, for a word of each is on no list. The last one came 2 hours ago. All else of their messages counts. Reflex keeps no word that it does not know, so look in your code for what the vocabulary lacks, and hand that over again.',
      '',
      '- An event whose first word is on no list. 40 times. The last one came 2 hours ago, of c0ffee1 in a browser.',
      '- The event page/open with a type that does not fit its list. Once. The last one came 2 hours ago, of c0ffee1 on a server.',
      '- to hand it over: reflex vocabulary mona/harbour <file>',
    ])
  })

  it.each([
    [{ beside: ['page'] }, 'An event of page whose second word is on no list'],
    [{ kind: 'step' }, 'An error in a step that is on no list'],
    [
      { kind: 'sentence', beside: ['pull'] },
      'The sentence of an error in pull, which counts as an unknown one',
    ],
    [{ kind: 'page', beside: ['pull'] }, 'The page of an error in pull'],
    [{ kind: 'platform', beside: ['pull'] }, 'What an error in pull ran on'],
    [{ kind: 'way' }, 'A repository that came by a way on no list'],
  ] as const)('of %j is called by the words that are known', (more, name) => {
    expect(told(alike(more)).rows[0]?.name).toBe(name)
  })

  it('names eight kinds, and says how many more there are', () => {
    const its = told(...Array.from({ length: 10 }, (_, nth) => alike({ beside: [`c${nth}`] })))

    expect(its.rows).toHaveLength(8)
    expect(LeftOutTold.text('tram', its)).toContain('- And 2 more.')
  })

  it('of several projects is a line for each that has any', () => {
    const lines = LeftOutTold.together(
      [at('tram', null), at('ferry', lately(alike({ count: 1 })))],
      clock,
    )

    expect(lines.map(Wording.text)).toEqual([
      '1 thing was left out at ferry in 7 days, for its vocabulary lacks a word. The last one came 2 hours ago.',
    ])
    expect(lines[0]).toContainEqual({ is: 'project', text: 'ferry', part: 'Left out' })
  })
})
