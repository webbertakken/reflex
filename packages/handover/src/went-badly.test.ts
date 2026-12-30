import type { ProjectEvent } from '@reflex/counting'
import type { BadFelt } from '@reflex/ledger'
import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import * as ferry from './ferry.ts'
import { LastHours } from './last-hours.ts'
import { WentBadly } from './went-badly.ts'

const HOUR = 3_600_000
const from = ferry.at('2026-11-25T15:00')
const clock = Clock.at(ferry.now, 'UTC')

/** So many in the hour that is so many after the first, and so many in the same one a day earlier. One came long before. */
const inHour = (nth: number, count: number, earlier = 0) =>
  ferry.hourly(
    ...Array.from({ length: 49 }, (_, hour) => {
      if (hour === nth + 25) return count
      if (hour === 0) return 1
      return hour === nth + 1 ? earlier : 0
    }),
  )

/** Of those, so many came to people themselves, and so many came a day earlier. */
type Came = readonly [
  event: ProjectEvent,
  nth: number,
  count: number,
  people?: number,
  earlier?: number,
]

const badlyOf = (
  came: readonly Came[],
  names: EventNames['names'],
  {
    timings,
    versions = [],
    knownFrom = from - 24 * HOUR,
    mostRows,
    felt,
  }: Pick<EventNames, 'timings'> & {
    readonly knownFrom?: number
    readonly mostRows?: number
    readonly felt?: readonly BadFelt[]
    readonly versions?: readonly { readonly name: string; readonly cameOut: number }[]
  } = {},
) => {
  const there = ferry.thereWith({
    daily: came.map(([event, nth, count, people = 0, earlier = 0]) =>
      ferry.event(event, inHour(nth, people), inHour(nth, count - people, earlier)),
    ),
    names: { names, groups: [], ...(timings && { timings }) },
    versions,
    began: knownFrom,
  })
  const thereFor = { count: 1000, kinds: new Set(['ship']) }
  const about = { ...there, thereFor, ...(felt && { felt }) }
  return WentBadly.of(LastHours.in(there, clock), about, clock, mostRows)
}

const bad = (name: string, ...events: readonly ProjectEvent[]) =>
  ({ name, events, means: `${name}, told.`, more: 'bad' }) as const

const rowsOf = (badly: WentBadly | null) => badly?.rows.map(({ name, count }) => [name, count])

const known = (when: string) => [
  null,
  `How long anybody waited the day before is not known yet. It is from ${when} on.`,
]

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('what went badly in the last 24 hours', () => {
  it('says what became of it and where to ask why, but not of several events together', () => {
    const became = { name: 'Ships that left', says: 'left after all' }
    const badly = badlyOf(
      [
        [['crane', 'stuck', 'rust'], 2, 9],
        [['crane', 'stuck', 'ice'], 12, 5],
        [['ship', 'late'], 3, 7],
        [['ship', 'left'], 3, 5],
      ],
      [
        { ...bad('Ships that were late', ['ship', 'late']), became },
        bad('Cranes that were stuck', ['crane', 'stuck']),
        { name: 'Ships that left', events: [['ship', 'left']], means: 'They left.' },
      ],
    )

    expect(badly?.rows).toMatchObject([
      { name: 'Cranes that were stuck', became: null, ask: null },
      {
        became: 'All but 2 of them left after all.',
        ask: '2026-11-25/happened/ship/late',
      },
    ])
  })

  it('says how it stands with what needs a decision, in the place of the press that finds out why', () => {
    const event = ['ship', 'late'] as const
    const left = { at: 0, count: 4 }
    const felt: BadFelt = {
      name: 'Ships that were late',
      count: 3,
      event,
      isOfVital: true,
      among: 5,
      day: 0,
      became: null,
      left,
      asked: null,
    }
    const badly = badlyOf(
      [
        [['ship', 'late'], 3, 7],
        [['crane', 'stuck', 'ice'], 12, 5],
        [['crane', 'stuck', 'rust'], 2, 5],
      ],
      [bad('Ships that were late', event), bad('Cranes that were stuck', ['crane', 'stuck'])],
      { felt: [felt] },
    )

    expect(badly?.rows.map(({ ask, stands }) => [ask, stands])).toEqual([
      [null, null],
      [null, 'You left it at 4 a day.'],
    ])
  })

  it('is what its makers call bad, by the hour, the most frequent first', () => {
    const badly = badlyOf(
      [
        [['crane', 'stuck', 'rust'], 2, 3, 0, 2],
        [['crane', 'stuck', 'ice'], 12, 5, 0, 4],
        [['ship', 'late'], 3, 1],
        [['ship', 'left'], 3, 90],
      ],
      [
        bad('Ships that were late', ['ship', 'late']),
        // No crane stuck in the wind, which has no word then.
        bad('Cranes that stuck', ['crane', 'stuck'], ['crane', 'stuck', 'wind']),
        { name: 'Ships that left', events: [['ship', 'left']], means: 'One left.', more: 'good' },
      ],
    )

    expect(badly?.rows).toEqual([
      {
        name: 'Cranes that stuck',
        means: 'Cranes that stuck, told.',
        count: 8,
        // Told for a day and an hour, and so for no whole day before this one.
        beside: null,
        madeOf: 'Ice 5, Rust 3',
        waited: null,
        hours: Array.from({ length: 24 }, (_, hour) => (hour === 2 ? 3 : 0)).map((count, nth) =>
          nth === 12 ? 5 : count,
        ),
        at: null,
        ask: null,
        became: null,
        stands: null,
        when: 'The most between 03:00 and 04:00',
      },
      {
        name: 'Ships that were late',
        means: 'Ships that were late, told.',
        count: 1,
        beside: null,
        madeOf: null,
        waited: null,
        hours: Array.from({ length: 24 }, (_, hour) => (hour === 3 ? 1 : 0)),
        at: 'ship/late',
        ask: '2026-11-25/happened/ship/late',
        became: null,
        stands: null,
        when: 'Between 18:00 and 19:00',
      },
    ])
    expect(badly?.marks).toEqual(['15:00', '21:00', '03:00', '09:00'])
    expect([badly?.more, badly?.versions]).toEqual([null, []])
  })

  it('is nothing where the makers call nothing bad', () => {
    expect(badlyOf([[['ship', 'late'], 3, 1]], [])).toBeNull()
  })

  it('counts nothing twice under two names', () => {
    const rust: Came = [['crane', 'stuck', 'rust'], 2, 3]
    const ice: Came = [['crane', 'stuck', 'ice'], 2, 4]
    const all = bad('Cranes that stuck', ['crane', 'stuck'])
    const byRust = bad('Rusty cranes', ['crane', 'stuck', 'rust'])
    const child = bad('Cranes that stuck · Rust', ['crane', 'stuck', 'rust'])
    const both = bad('Rust or ice', ['crane', 'stuck', 'rust'], ['crane', 'stuck', 'ice'])
    const each = bad('Cranes: [type]', ['crane', 'stuck'])

    // The one for all of them has more to tell.
    expect(rowsOf(badlyOf([rust, ice], [all, byRust, child, each]))).toEqual([
      ['Cranes that stuck', 7],
    ])
    // The one for fewer types says better what it was, once it was all of it.
    expect(rowsOf(badlyOf([rust], [all, byRust]))).toEqual([['Rusty cranes', 3]])
    expect(rowsOf(badlyOf([rust], [both, byRust]))).toEqual([['Rusty cranes', 3]])
    expect(rowsOf(badlyOf([rust], [all, child]))).toEqual([['Cranes that stuck', 3]])
    expect(
      rowsOf(badlyOf([rust, [['ship', 'late'], 1, 3]], [all, bad('Late', ['ship', 'late'])])),
    ).toEqual([
      ['Cranes that stuck', 3],
      ['Late', 3],
    ])
  })

  it('has room for five, and says of the others how many there were', () => {
    const came = Array.from({ length: 8 }, (_, nth): Came => [['late', `s${nth}`], 1, 9 - nth])
    const badly = badlyOf(
      came,
      came.map(([event]) => bad(`Late ${event[1]}`, event)),
    )

    expect(badly?.rows).toHaveLength(5)
    expect(badly?.more).toBe('Late s5: 4, Late s6: 3, Late s7: 2')
    expect(
      badlyOf(
        came,
        came.map(([event]) => bad(`Late ${event[1]}`, event)),
        { mostRows: 3 },
      )?.rows,
    ).toHaveLength(3)
  })

  it('says nothing of what did not happen', () => {
    expect(badlyOf([], [bad('Sunk', ['ship', 'sunk'])])).toMatchObject({ rows: [], more: null })
  })

  it('leaves how long something took to the timings', () => {
    const slow: ProjectEvent = ['door', 'opened', 'over 5 s']
    const timings = [{ name: 'Doors', means: 'How long.', ranges: [{ events: [slow] }] }]

    expect(badlyOf([[slow, 1, 9]], [bad('Slow doors', slow)], { timings })).toMatchObject({
      rows: [],
    })
  })

  describe('says how long somebody was held up', () => {
    const soon: ProjectEvent = ['wait', 'took', 'in 1 min']
    const late: ProjectEvent = ['wait', 'took', 'over 1 h']
    const timings = [
      {
        name: 'A wait',
        means: 'How long.',
        unit: 'ms' as const,
        ranges: [{ events: [soon], upTo: 60_000 }, { events: [late] }],
      },
      {
        name: 'A pause',
        means: 'How long.',
        unit: 'ms' as const,
        ranges: [{ events: [['pause', 'took', 'in 5 min']] as const, upTo: 300_000 }],
      },
    ]
    const waits = { ...bad('Ships that waited', ['ship', 'waited']), lasts: 'A wait' }
    const pauses = { ...bad('Cranes that paused', ['crane', 'paused']), lasts: 'A pause' }
    const others = bad('Ships that were late', ['ship', 'late'])
    const heldBy = (...came: readonly Came[]) => badlyOf(came, [others, pauses, waits], { timings })

    const whoseOf = (people: number) =>
      heldBy([['ship', 'waited'], 1, 60, people], [soon, 1, 60, people])?.held?.whose

    it('by the longest wait and never by a sum, behind what never got done', () => {
      const badly = heldBy([['ship', 'waited'], 2, 20], [['ship', 'late'], 2, 500], [soon, 4, 20])

      expect(badly?.rows.map(({ name }) => name)).toEqual([
        'Ships that were late',
        'Ships that waited',
      ])
      expect(badly?.held).toEqual({
        name: 'Ships that waited',
        longest: 'up to 1 minute',
        half: 'half of them took 1 minute or less',
        timed: null,
        before: 'the day before nobody was held up',
        whose: null,
      })
      // The top of the page says it, and how often it came says when.
      expect(badly?.rows[1]).toMatchObject({
        waited: null,
        when: 'The most between 17:00 and 18:00',
      })
    })

    it('and of two that were only late that one first which took the most of their time', () => {
      const badly = heldBy(
        [['ship', 'waited'], 2, 30],
        [soon, 2, 30],
        [['crane', 'paused'], 2, 20],
        [['pause', 'took', 'in 5 min'], 2, 20],
      )

      expect(badly?.rows.map(({ name }) => name)).toEqual([
        'Cranes that paused',
        'Ships that waited',
      ])
    })

    it('at each row but that of which the top tells, which is the one that held the longest', () => {
      const badly = heldBy(
        [['ship', 'waited'], 2, 1],
        [late, 2, 1],
        [['crane', 'paused'], 2, 900],
        [['pause', 'took', 'in 5 min'], 2, 100],
      )

      expect(badly?.held).toMatchObject({
        name: 'Ships that waited',
        longest: 'over 1 minute',
        half: null,
      })
      expect(badly?.rows.map(({ name, waited }) => [name, waited])).toEqual([
        [
          'Cranes that paused',
          {
            longest: 'up to 5 minutes',
            half: 'half of them took 5 minutes or less',
            timed: 100,
          },
        ],
        ['Ships that waited', null],
      ])
    })

    it('but not where nobody timed any', () => {
      expect(heldBy([['ship', 'waited'], 2, 9])?.held).toBeNull()
    })

    it('and whose work that was, by how often', () => {
      expect(whoseOf(20)).toBe('agents 40 times, people 20 times')
      expect(whoseOf(40)).toBe('people 40 times, agents 20 times')
      expect([whoseOf(60), whoseOf(0)]).toEqual([null, null])
    })

    it('beside the day before, once that is known', () => {
      const besideOf = (
        [waited, timed]: readonly [Came, Came],
        knownFrom = from - 24 * HOUR,
      ): readonly unknown[] => {
        const badly = badlyOf([waited, timed], [waits], { timings, knownFrom })
        return [badly?.held?.before, badly?.heldKnownFrom]
      }
      const waited: Came = [['ship', 'waited'], 2, 60, 0, 120]
      expect(besideOf([waited, [soon, 2, 60, 0, 120]])).toEqual([
        'the day before up to 1 minute',
        null,
      ])
      // Of a project that is a day old there is no day before.
      expect(besideOf([waited, [soon, 2, 60, 0, 120]], from)).toEqual(known('27 November, 14:00'))
      // Two days after the first hour in which nearly all were timed there are two days of them.
      expect(besideOf([waited, [soon, 2, 60]])).toEqual(known('27 November, 16:00'))
      // Where many are never timed nobody can tell.
      expect(besideOf([waited, [soon, 2, 9]])).toEqual([null, null])
      expect(besideOf([waited, [soon, 2, 0, 0, 9]])).toEqual([undefined, null])
    })
  })

  it('is held against the day before, or against those hours of it that are known', () => {
    const besideOf = (count: number, earlier: number, knownFrom = from - 24 * HOUR) =>
      badlyOf([[['ship', 'sunk'], 20, count, 0, earlier]], [bad('Sunk', ['ship', 'sunk'])], {
        knownFrom,
      })?.rows[0]?.beside
    const lateIn = from - 12 * HOUR

    expect(besideOf(60, 1200, from - 48 * HOUR)).toBe('the day before 1,200')
    expect(besideOf(60, 40, lateIn)).toBe('50 % more often since 04:00')
    // Of so few a share is no fact, and with none before it nothing can be a share.
    expect(besideOf(6, 4, lateIn)).toBeNull()
    expect(besideOf(60, 0, lateIn)).toBeNull()
    expect(besideOf(60, 40, from)).toBeNull()
  })

  it('has no row for what is a part of another, also where some kinds of it never came', () => {
    const [fog, ice, rust] = [
      ['ship', 'late', 'fog'] as const,
      ['ship', 'late', 'ice'] as const,
      ['ship', 'late', 'rust'] as const,
    ]
    const badly = badlyOf(
      [
        [fog, 2, 9],
        [ice, 2, 4],
      ],
      [bad('Late', ['ship', 'late']), bad('Late for the weather', ice, rust)],
    )

    expect(rowsOf(badly)).toEqual([['Late', 13]])
  })

  it('has each version where it came out, and none from before', () => {
    const versions = [
      { name: '1', cameOut: from - 1 },
      { name: '2', cameOut: from + 6 * HOUR },
      { name: '3', cameOut: from + 12 * HOUR },
    ]

    expect(badlyOf([], [bad('Sunk', ['ship', 'sunk'])], { versions })).toMatchObject({
      versions: [
        { name: '2', place: 0.25, at: '21:00' },
        { name: '3', place: 0.5, at: '03:00' },
      ],
    })
    // Of so many nobody sees which one did it.
    const many = Array.from({ length: 7 }, (_, nth) => ({ name: `${nth}`, cameOut: from + HOUR }))
    expect(badlyOf([], [bad('Sunk', ['ship', 'sunk'])], { versions: many })?.versions).toEqual([])
  })
})
