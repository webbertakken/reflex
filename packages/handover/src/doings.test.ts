import type { EventByDay, HappenedThere } from '@reflex/ledger'
import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { Doings } from './doings.ts'
import * as ferry from './ferry.ts'

const NOBODY = { person: 0, agent: 0, pipeline: 0 }

/** So often on one day of the last seven. */
const did = (
  event: EventByDay['event'],
  { person = 0, agent = 0, pipeline = 0 }: Partial<typeof NOBODY>,
): EventByDay =>
  ferry.event(
    event,
    ferry.course(0, person, 0),
    ferry.course(0, pipeline, 0),
    ferry.course(0, agent, 0),
  )

const name = (called: string, event: EventByDay['event'], more?: 'good' | 'bad') => ({
  name: called,
  events: [event],
  means: `${called}, told.`,
  ...(more && { more }),
})

const names: EventNames = {
  names: [
    name('Ships loaded', ['ship', 'loaded']),
    name('Ships loaded · Grain', ['ship', 'loaded', 'grain']),
    name('Ships greeted', ['ship', 'greeted'], 'good'),
    name('Ships sunk', ['ship', 'sunk'], 'bad'),
    name('Lights lit', ['light', 'lit']),
    name('Horns blown', ['horn', 'blown']),
  ],
  groups: [
    {
      name: 'Ships',
      means: 'What came in?',
      holds: ['Ships loaded', 'Ships greeted', 'Ships sunk'],
    },
    { name: 'Lights', means: 'Did they burn?', holds: ['Lights lit'] },
  ],
}

const clock = Clock.at(ferry.now, 'UTC')

const of = (daily: readonly EventByDay[], called = names, more: Partial<HappenedThere> = {}) =>
  Doings.of(ferry.thereWith({ daily, names: called, people: null, ...more }), clock, 7)

const titleOf = (by: Partial<typeof NOBODY>) => of([did(['light', 'lit'], by)])?.title

const shown = (doings: Doings | null) =>
  doings?.groups.map((group) => [
    group.name,
    group.count,
    ...group.holds.map((one) => `${one.name} ${one.count}`),
  ])

/** How many names have a row, how many others there are, and the first name, of a question with so many answers. */
const ofNames = (count: number) => {
  const each = Array.from({ length: count }, (_, nth) =>
    did(['lamp', 'lit', `FourInARow${nth}`], { person: 9 - nth }),
  )
  const groups = [{ name: 'Lamps', means: 'Which?', holds: ['Lamps lit'] }]
  const [first] = of(each, { names: [name('Lamps lit', ['lamp', 'lit'])], groups })?.groups ?? []
  return [first?.holds.length, first?.others, first?.holds[0]?.name]
}

const lamps = (called: readonly [string, string]) => ({
  names: [name('Lamps lit', ['lamp', 'lit'])],
  groups: [{ name: 'The lamps', means: 'Which?', holds: ['Lamps lit'], called }],
})

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('what is done in a project', () => {
  it('is each group of its makers, by who did it, without what is bad', () => {
    const doings = of([
      did(['ship', 'loaded', 'grain'], { person: 2, agent: 5 }),
      did(['ship', 'loaded', 'coal'], { person: 1 }),
      did(['ship', 'greeted'], { agent: 1 }),
      did(['ship', 'left'], { agent: 1 }),
      did(['ship', 'sunk'], { person: 9 }),
    ])

    expect(doings?.groups[0]).toEqual({
      name: 'Ships',
      means: 'What came in?',
      count: 18,
      often: '18',
      of: null,
      // Of so few a share is no fact.
      shares: [],
      byFew: null,
      ended: null,
      late: [],
      by: { person: 12, agent: 6, pipeline: 0 },
      holds: [
        { name: 'Grain', count: 7, by: { person: 2, agent: 5, pipeline: 0 } },
        { name: 'Coal', count: 1, by: { person: 1, agent: 0, pipeline: 0 } },
      ],
      isInOrder: false,
      others: 0,
    })
    expect(doings?.doers).toEqual(['person', 'agent'])
    // What is in no group stands at the end, and one that nothing came of does not stand there.
    expect(doings?.groups.map((group) => group.name)).toEqual(['Ships', 'Everything else'])
  })

  it('says who did how much of it, and what its number counts where its name does not', () => {
    const daily = [did(['lamp', 'lit'], { person: 60, agent: 130, pipeline: 10 })]

    expect(of(daily, lamps(['lamp', 'lamps']))?.groups[0]).toMatchObject({
      shares: ['agents 65 %', 'people 30 %', 'automatic 5 %'],
      of: null,
    })
    expect(of(daily, lamps(['night', 'nights']))?.groups[0]?.of).toBe('nights')
    expect(of([did(['lamp', 'lit'], { agent: 200 })])?.groups[0]?.shares).toEqual([])
  })

  it('is of a day where that is asked for, and says of which time it is', () => {
    const yesterday = Array.from({ length: 24 }, () => 0)
    const there = ferry.thereWith({
      daily: [ferry.event(['light', 'lit'], ferry.hourly(50, ...yesterday.slice(1), 3))],
      names,
    })
    const [day, week] = ([1, 7] as const).map((span) => Doings.of(there, clock, span))

    expect([day?.within, day?.days, day?.groups[0]?.count]).toEqual(['in 24 hours', 1, 3])
    expect([week?.within, week?.days, week?.groups[0]?.count]).toEqual(['in 7 days', 7, 53])
    const young = Doings.of({ ...there, began: ferry.at('2026-11-24T10:00') }, clock, 7)
    expect(young?.within).toBe('since 24 November')
  })

  it('leaves out what one or two did over and over, and says so', () => {
    const lampsLit = {
      names: [name('Lamps lit', ['lamp', 'lit'])],
      groups: [{ name: 'Lamps', means: 'Which?', holds: ['Lamps lit'] }],
    }
    const daily = [
      ['Red', 90] as const,
      ['Green', 4] as const,
      ['Blue', 3] as const,
      ['White', 2] as const,
    ].map(([type, count]) => ferry.event(['lamp', 'lit', type], ferry.hourly(count, 0, 0)))
    const people = { counts: 'visitors' as const, course: ferry.hourly(2, 1, 1) }

    const [group] = of(daily, lampsLit, { counts: 'visitors', people })?.groups ?? []
    expect(group?.count).toBe(9)
    expect(group?.byFew).toBe(
      'Without Red, 90 times: 90 of those came in one hour, from 2 visitors at most.',
    )
    // Without a type it goes by its name.
    const lit = (['red', 'green', 'blue', 'white'] as const).map((one) => ['lamp', one] as const)
    const each = { ...name('Lamps', ['lamp', 'red']), events: lit }
    const byName = {
      names: [name('The red lamp', ['lamp', 'red']), each],
      groups: [{ name: 'Lamps', means: 'Which?', holds: ['Lamps'] }],
    }
    const untyped = lit.map((event, nth) =>
      ferry.event(event, ferry.hourly(nth === 0 ? 90 : 4, 0, 0)),
    )
    expect(of(untyped, byName, { counts: 'visitors', people })?.groups[0]?.byFew).toMatch(
      /^Without The red lamp, 90 times/,
    )
    // Where agents do the work nobody has to come for it.
    const counts = { group: 'Lamps', called: null }
    expect(of(daily, lampsLit, { counts, people })?.groups[0]?.count).toBe(99)
  })

  it('says how those that began have ended, and of how many nobody told', () => {
    const voyages = {
      names: [
        { ...name('Trips begun', ['trip', 'begun']), ends: ['Trips done', 'Trips that sank'] },
        name('Trips done', ['trip', 'done'], 'good'),
        name('Trips that sank', ['trip', 'sank'], 'bad'),
      ],
      groups: [
        {
          name: 'Trips',
          means: 'Who sailed?',
          holds: ['Trips begun', 'Trips done', 'Trips that sank'],
          total: ['Trips begun'],
        },
      ],
    }
    const endedOf = (begun: number, done: number, sank: number) =>
      of(
        [
          did(['trip', 'begun'], { agent: begun }),
          did(['trip', 'done'], { agent: done }),
          did(['trip', 'sank'], { agent: sank }),
        ],
        voyages,
      )?.groups[0]?.ended

    expect(endedOf(2700, 1800, 270)).toBe(
      'How they ended: Trips done 1,800, Trips that sank 270. The other 630 run still, or told no end.',
    )
    expect(endedOf(10, 9, 0)).toBe(
      'How they ended: Trips done 9. The other one runs still, or told no end.',
    )
    // Some that ended began before.
    expect(endedOf(10, 9, 2)).toBe('How they ended: Trips done 9, Trips that sank 2.')
    expect(endedOf(10, 0, 0)).toBeNull()
  })

  it('says of a group that began to be told later since when it is', () => {
    const lit = ferry.event(['light', 'lit'], ferry.course(0, 0, 30))
    const each = of([did(['ship', 'greeted'], { person: 90 }), lit])?.groups.map(({ late }) => late)

    expect(each).toEqual([[], ['The first of them came today, so those before it are not told.']])
  })

  it('says who does something there', () => {
    expect(titleOf({ person: 3, agent: 1 })).toBe('What people and agents do')
    expect(titleOf({ person: 3, pipeline: 1 })).toBe('What people do here')
    expect(titleOf({ agent: 1 })).toBe('What is done here')
  })

  it('names nobody where all of it was done by the same', () => {
    expect(of([did(['light', 'lit'], { person: 3 })])?.doers).toEqual([])
  })

  it('has its four most frequent names, and counts the others', () => {
    const each = [3, 9, 5, 7, 1, 8].map((count, nth) => did(['sail', `s${nth}`], { person: count }))
    const doings = of(each, { names: [], groups: [] })

    expect(shown(doings)).toEqual([
      ['sail', 33, 'Sail s1 9', 'Sail s5 8', 'Sail s3 7', 'Sail s2 5'],
    ])
    expect(doings?.groups[0]).toMatchObject({ others: 2, means: null })
  })

  it('keeps steps in their order, without one that began to be counted later', () => {
    const steps = ['Horns blown', 'Lights lit', 'Ships greeted']
    const called = {
      ...names,
      groups: [{ name: 'Coming in', means: 'How far?', holds: steps, inOrder: true }],
    }
    const daily = [did(['horn', 'blown'], { person: 4 }), did(['ship', 'greeted'], { person: 6 })]

    expect(shown(of(daily, called))).toEqual([
      ['Coming in', 10, 'Horns blown 4', 'Ships greeted 6'],
    ])
    // One that nobody came to is told where nobody came any further either.
    expect(shown(of([did(['horn', 'blown'], { person: 4 })], called))).toEqual([
      ['Coming in', 4, 'Horns blown 4', 'Lights lit 0', 'Ships greeted 0'],
    ])
    // What was left out is said with its number.
    const [lit, blown] = [
      did(['light', 'lit'], { person: 1 }),
      did(['horn', 'blown'], { person: 9 }),
    ]
    expect(
      of([blown, lit, did(['ship', 'greeted'], { person: 6 })], called)?.groups[0]?.late,
    ).toEqual(['Lights lit: 1, counted later than the others.'])
    // The first step began to be counted later than the last one.
    expect(of(daily, called)?.groups[0]).toMatchObject({ isInOrder: true, others: 0, often: '6' })
  })

  it('calls a kind as the page that is about it, or by its words', () => {
    const called: EventNames = {
      names: [
        name('Tools used', ['tool', 'used']),
        name('Knots to metres', ['visit', 'page', '/tools/knots-to-metres/']),
        name('Never seen', ['visit', 'page', '/never']),
        name('Pages seen', ['visit', 'page']),
      ],
      groups: [{ name: 'Tools', means: 'Which?', holds: ['Tools used'] }],
    }
    const daily = ['knots-to-metres', 'tide-table', 'Another site'].map((kind, nth) =>
      did(['tool', 'used', kind], { person: 9 - nth }),
    )

    expect(shown(of(daily, called))).toEqual([
      ['Tools', 24, 'Knots to metres 9', 'Tide table 8', 'Another site 7'],
    ])
    expect(of(daily, called)?.unused).toBeNull()

    // One kind alone says more than the whole that it is all of.
    expect(shown(of(daily.slice(0, 1), called))).toEqual([['Tools', 9, 'Knots to metres 9']])
  })

  it('counts a page as the first step on the way to something', () => {
    const page: EventByDay['event'] = ['visit', 'page', '/tools/knots']
    const called: EventNames = {
      names: [name('Tool opened', page), name('Lights lit', ['light', 'lit'])],
      groups: [
        { name: 'The way', means: 'How far?', holds: ['Tool opened', 'Lights lit'], inOrder: true },
      ],
    }
    const daily = [did(page, { person: 9 }), did(['light', 'lit'], { person: 4 })]

    expect(shown(of(daily, called))).toEqual([['The way', 13, 'Tool opened 9', 'Lights lit 4']])
    expect(of(daily, called)?.groups[0]?.often).toBe('4 of 9')
  })

  it('leaves visits to what people came for, and how long something took to the timings', () => {
    const slow: EventByDay['event'] = ['door', 'opened', 'in 5 s']
    const called = {
      names: [name('Doors', slow)],
      groups: [{ name: 'Speed', means: 'Fast?', holds: ['Doors'] }],
      timings: [{ name: 'A door', means: 'How long.', ranges: [{ events: [slow] }] }],
    }

    expect(of([did(slow, { person: 4 })], called)).toBeNull()
    expect(of([did(['visit', 'page', '/'], { person: 4 })])).toBeNull()
  })

  it('has room for four names, and for a fifth where there is but that one more', () => {
    expect(ofNames(5)).toEqual([5, 0, 'Four in a row0'])
    expect(ofNames(6)).toEqual([4, 2, 'Four in a row0'])
  })

  it('has room for eight groups, and names the others', () => {
    const each = Array.from({ length: 10 }, (_, nth) => did([`g${nth}`, 'a'], { person: 1 }))
    const doings = of(each, { names: [], groups: [] })

    expect(doings?.groups).toHaveLength(8)
    expect(doings?.others).toEqual(['g8', 'g9'])
  })

  it('names first what its makers hope for, and nothing that only tells how long it took', () => {
    const hoped = [
      name('Lights lit', ['light', 'lit']),
      name('Bells', ['bell', 'rung']),
      name('Waits', ['wait', 'took', 'in 1 min']),
      { ...name('Tickets sold', ['ticket', 'sold']), more: 'good' as const },
    ]
    const timings = [
      { name: 'Wait', means: 'How long.', ranges: [{ events: [['wait', 'took', 'in 1 min']] }] },
    ] as const

    expect(
      of([did(['light', 'lit'], { person: 1 })], { names: hoped, groups: [], timings })?.unused
        ?.names,
    ).toEqual(['Tickets sold', 'Bells'])
  })

  it('names a kind of something else with that, wherever it stands among the others', () => {
    const called = [
      'Oars, long',
      'Oar',
      'Lamps',
      'Oars',
      'Lamps of brass',
      'Lamps of a red boat',
      'Lamps',
      'Lam',
    ]
    const bare = called.map((one, nth) => name(one, ['boat', `${nth}`]))

    expect(of([did(['light', 'lit'], { person: 1 })], { names: bare, groups: [] })?.unused).toEqual(
      {
        names: ['Oar', 'Lam'],
        others: 0,
      },
    )
    expect(
      of([did(['light', 'lit'], { person: 1 })], { names: bare.slice(0, 7), groups: [] })?.unused,
    ).toEqual({ names: ['Oar', 'Lamps', 'Lamps'], others: 0 })
  })

  it('names what nobody ever did, unless it is bad or a kind of something else', () => {
    const before = ferry.event(
      ['horn', 'blown'],
      ferry.course(0, 1, ...Array.from({ length: 9 }, () => 0)),
    )

    expect(of([did(['light', 'lit'], { person: 1 }), before])?.unused).toEqual({
      names: ['Ships greeted', 'Ships loaded'],
      others: 0,
    })
    const many = Array.from({ length: 30 }, (_, nth) => name(`${nth} bells`, ['bell', `${nth}`]))
    expect(of([did(['light', 'lit'], { person: 1 })], { names: many, groups: [] })?.unused).toEqual(
      {
        names: many.slice(0, 3).map((one) => one.name),
        others: 27,
      },
    )
    expect(of([did(['light', 'lit'], { person: 1 })], { names: [], groups: [] })?.unused).toBeNull()
  })
})
