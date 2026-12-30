import type { ProjectEvent } from '@reflex/counting'
import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import * as ferry from './ferry.ts'
import { WentBadly } from './went-badly.ts'

const HOUR = 3_600_000
const from = ferry.at('2026-11-25T15:00')
const clock = Clock.at(ferry.now, 'UTC')

/** So many in the hour that is so many after the first. */
const inHour = (nth: number, count: number): readonly number[] =>
  Array.from({ length: 24 }, (_, hour) => (hour === nth ? count : 0))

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
  }: Pick<EventNames, 'timings'> & {
    readonly knownFrom?: number
    readonly mostRows?: number
    readonly versions?: readonly { readonly name: string; readonly cameOut: number }[]
  } = {},
) =>
  WentBadly.of(
    {
      from,
      knownFrom,
      events: came.map(([event, nth, count, people = 0, earlier = 0]) => ({
        event,
        hours: inHour(nth, count),
        byPeople: inHour(nth, people),
        before: inHour(nth, earlier),
      })),
    },
    {
      daily: came.map(([event]) => ferry.event(event, ferry.course(1))),
      names: { names, groups: [], ...(timings && { timings }) },
      versions,
    },
    clock,
    mostRows,
  )

const bad = (name: string, ...events: readonly ProjectEvent[]) =>
  ({ name, events, means: `${name}, told.`, more: 'bad' }) as const

const rowsOf = (badly: WentBadly | null) => badly?.rows.map(({ name, count }) => [name, count])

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
        before: 6,
        madeOf: 'Ice 5, Rust 3',
        lasted: null,
        timed: null,
        hours: inHour(2, 3).map((count, nth) => (nth === 12 ? 5 : count)),
        at: null,
        ask: null,
        became: null,
        when: 'The most between 03:00 and 04:00',
      },
      {
        name: 'Ships that were late',
        means: 'Ships that were late, told.',
        count: 1,
        before: 0,
        madeOf: null,
        lasted: null,
        timed: null,
        hours: inHour(3, 1),
        at: 'ship/late',
        ask: '2026-11-25/happened/ship/late',
        became: null,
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

  it('says how long all of it lasted, by the timing that its makers name', () => {
    const soon: ProjectEvent = ['wait', 'took', 'in 1 min']
    const late: ProjectEvent = ['wait', 'took', 'over 1 h']
    const never: ProjectEvent = ['wait', 'took', 'for good']
    const timings = [
      {
        name: 'A wait',
        means: 'How long.',
        unit: 'ms' as const,
        ranges: [{ events: [soon], upTo: 60_000 }, { events: [late, never] }],
      },
    ]
    const waits = { ...bad('Ships that waited', ['ship', 'waited']), lasts: 'A wait' }
    const others = bad('Ships that were late', ['ship', 'late'])
    const heldBy = (soonest: number, latest: number, waited = soonest + latest) =>
      badlyOf(
        [
          [['ship', 'waited'], 2, waited],
          [['ship', 'late'], 2, 500],
          [soon, 4, soonest],
          [late, 5, latest],
        ],
        [others, waits],
        { timings },
      )
    const [timed, few] = [heldBy(20, 0), heldBy(20, 0, 100)]

    // It comes before what is more frequent, and its worst hour is the longest one.
    expect(timed?.rows[0]).toMatchObject({
      name: 'Ships that waited',
      lasted: 'about 10 minutes',
      when: 'The most between 19:00 and 20:00',
    })
    expect(timed?.rows[0]?.timed).toBeNull()
    expect(timed?.held).toEqual({
      whose: null,
      lasted: 'about 10 minutes',
      before: 'The day before nobody was held up',
      most: null,
      when: 'The most between 19:00 and 20:00',
    })
    // What is only known to be over a bound was longer than that.
    expect(heldBy(0, 300)?.held?.lasted).toBe('over 5 hours')
    // Of those that nobody timed nothing is made up: a busy hour is no measure of a quiet one.
    expect(few?.rows[0]).toMatchObject({
      lasted: 'over 10 minutes',
      timed: 20,
      when: 'The most between 17:00 and 18:00',
    })
    expect(few?.held?.when).toBeNull()
    expect(heldBy(0, 0, 100)?.held).toBeNull()
  })

  it('goes by the geometric middle of a range, for most of it is near its shorter end', () => {
    const [soon, long]: readonly [ProjectEvent, ProjectEvent] = [
      ['wait', 'took', 'in 1 min'],
      ['wait', 'took', 'in 1 h'],
    ]
    const ranges = [
      { events: [soon], upTo: 60_000 },
      { events: [long], upTo: 3_600_000 },
    ]
    const timings = [{ name: 'A wait', means: 'How long.', ranges }]
    const each = ['Ships', 'Cranes'].map((name) => ({
      ...bad(name, [name, 'waited']),
      lasts: name,
    }))
    const both = each.map(({ lasts }, nth) => ({
      name: lasts,
      means: 'How long.',
      ranges:
        nth === 0 ? ranges : [{ events: [['crane', 'took', 'in 1 min']] as const, upTo: 60_000 }],
    }))
    const heldBy = (cranes: number) =>
      badlyOf(
        [
          [['Ships', 'waited'], 1, 60],
          [['Cranes', 'waited'], 1, cranes],
          [long, 1, 60],
          [['crane', 'took', 'in 1 min'], 1, cranes],
        ],
        each,
        { timings: [...timings, ...both] },
      )?.held

    expect(heldBy(60)).toMatchObject({ most: { name: 'Ships', lasted: 'nearly all' } })
    expect(heldBy(600)).toMatchObject({ most: { name: 'Ships', lasted: 'about 8 hours' } })
    expect(heldBy(60)).toEqual({
      whose: null,
      lasted: 'about 8 hours',
      before: 'The day before nobody was held up',
      most: { name: 'Ships', lasted: 'nearly all' },
      when: 'The most between 16:00 and 17:00',
    })
  })

  it('says whose work was held up, by time once nearly all of it was timed', () => {
    const soon: ProjectEvent = ['wait', 'took', 'in 1 min']
    const timings = [
      { name: 'A wait', means: 'How long.', ranges: [{ events: [soon], upTo: 60_000 }] },
    ]
    const waits = { ...bad('Ships that waited', ['ship', 'waited']), lasts: 'A wait' }
    const whoseOf = (timed: number, people: number) =>
      badlyOf(
        [
          [['ship', 'waited'], 1, 60, people],
          [soon, 1, timed, people],
        ],
        [waits],
        { timings },
      )?.held?.whose

    expect(whoseOf(60, 20)).toBe('agents about 20 minutes, people about 10 minutes')
    expect(whoseOf(20, 40)).toBe('people 40 times, agents 20 times')
    expect([whoseOf(60, 60), whoseOf(60, 0)]).toEqual([null, null])
  })

  it('is held against the day before, once that is known', () => {
    const soon: ProjectEvent = ['wait', 'took', 'in 1 min']
    const timings = [
      { name: 'A wait', means: 'How long.', ranges: [{ events: [soon], upTo: 60_000 }] },
    ]
    const waits = { ...bad('Ships that waited', ['ship', 'waited']), lasts: 'A wait' }
    const besideOf = (
      [waited, timed]: readonly [Came, Came],
      knownFrom = from - 24 * HOUR,
    ): readonly unknown[] => {
      const badly = badlyOf([waited, timed], [waits], { timings, knownFrom })
      return [badly?.rows[0]?.before, badly?.held?.before]
    }
    const timedToo: readonly [Came, Came] = [
      [['ship', 'waited'], 2, 60, 0, 120],
      [soon, 2, 60, 0, 120],
    ]

    expect(besideOf(timedToo)).toEqual([120, 'The day before it was about 60 minutes'])
    // Of a project that is a day old there is no day before.
    expect(besideOf(timedToo, from)).toEqual([
      null,
      'The day before is known from 27 November, 14:00 on',
    ])
    // Two days after the first hour in which nearly all were timed there are two days of them.
    expect(besideOf([timedToo[0], [soon, 2, 60, 0, 0]])).toEqual([
      120,
      'The day before is known from 27 November, 16:00 on',
    ])
    // Where many are never timed nobody can tell.
    expect(besideOf([timedToo[0], [soon, 2, 9]])).toEqual([120, null])
    expect(besideOf([timedToo[0], [soon, 2, 0, 0, 9]])).toEqual([120, undefined])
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
