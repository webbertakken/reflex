import { Day } from '@reflex/counting'
import type { BadFelt, WhyInNews } from '@reflex/ledger'
import { Task, type Act } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { FactPage } from './fact-page.ts'
import { FirstPage } from './first-page.ts'
import { answer, clock, hoursOf, now, problem, pulseOf, since, factNow } from './night.ts'
import { PageText } from './page-text.ts'
import { QueuePage } from './queue-page.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const agent = 'finder-1'
const take: Act = { does: 'take', agent }
const answered: Act = { does: 'answer', agent, words: 'The kiln is lit at noon.' }

const event = ['trip', 'fail', 'cut off'] as const
const counts = { group: 'Trips', called: ['trip', 'trips'] } as const

const cutOff: BadFelt = {
  name: 'Trips cut off by a storm',
  count: 225,
  event,
  isOfVital: true,
  among: 12,
  day: Day.of(new Date('2026-12-26')),
  became: { count: 222, says: 'sailed on', others: 'stayed in port' },
  left: null,
  asked: null,
}

const day = Day.of(new Date('2026-12-26'))

/** What somebody asked about it, and what an agent did since. */
const askedOf = (acts: readonly Act[]): WhyInNews => ({
  fact: { day, name: 'happened', event },
  value: 200,
  asked: now - 9 * DAY,
  measured: null,
  about: { named: cutOff.name },
  task: acts.reduce(
    (before, act) => {
      const outcome = Task.after(before, act, now - HOUR)
      if ('refused' in outcome) throw new Error(outcome.refused)
      return outcome.task
    },
    Task.put('why', now - 9 * DAY),
  ),
})

/** A problem that goes on, and that one in so many trips meets. */
const oneIn = (number: number, each: number) =>
  problem(number, {
    errors: 30,
    hours: hoursOf({ 22: 10, 23: 20 }),
    rate: { errors: 30, during: 6 * HOUR, silentFor: 0, goesOn: true },
    versions: [{ version: { name: '1.0.4', cameOut: now - DAY }, errors: 30, runs: 30 * each }],
  })

const pageOf = (
  bad: Partial<BadFelt> = {},
  problems: Parameters<typeof answer>[1] = {},
  more: Parameters<typeof answer>[2] = {},
) => {
  const its = { ...cutOff, ...bad }
  const vital = { counts, each: [], lately: { now: 2700, before: null, isWorkedOut: false } }
  const pulse = pulseOf(vital, { bad: its, felt: [its] })
  return FirstPage.of([answer('ferry', problems, { pulse, ...more })], since, clock)
}
const decideOf = (page: FirstPage) =>
  page.parts.filter(({ name }) => name === 'Decide').flatMap(({ things }) => things)
const laneOf = ({ lanes }: FirstPage) => lanes[0]?.reasons.map(({ says }) => Wording.text(says))
const namesOf = (page: FirstPage) =>
  decideOf(page).map(({ choices = [] }) => choices.map(({ says }) => says))

// docs/specs/004-interface-design/parts.md, "Something bad"
describe('what the makers call bad, as something to decide', () => {
  it('says how bad it is and what each choice brings, and the headline counts it', () => {
    const page = pageOf()

    expect(PageText.of(page)).toContain(`# No project fails. One thing needs you.`)
    expect(PageText.of(page)).toContain(`## Decide

- ferry/2026-12-26/happened/trip/fail/cut%20off: Trips cut off by a storm.
  - how bad: 225 times in 24 hours, about one to every 12 trips. All but 3 of them sailed on. The other 3 stayed in port.
  - without you: It goes on, and nobody looks into it.
  - choices: why (best, for nobody has looked into it yet) | leave it | later
`)
    expect(decideOf(page)[0]?.choices?.map(({ brings }) => brings)).toEqual([
      'An agent looks for the reason, and its answer stands here.',
      'Nobody looks into it. It is still counted, and Reflex asks you again once it comes twice as often.',
      'It goes on, and nobody looks into it. It stands here until you choose.',
    ])
  })

  it('is told once, so its lane says only that it waits', () => {
    expect(laneOf(pageOf())).toEqual([
      ', 225 times in 24 hours, about one to every 12 trips. It waits for you.',
    ])
  })

  it('stands before a problem that fewer meet, and behind one that more do', () => {
    const page = pageOf({}, { new: [oneIn(1, 5), oneIn(2, 40)] })

    expect(decideOf(page).map(({ number }) => number)).toEqual([1, undefined, 2])
    const last = pageOf({}, { new: [oneIn(1, 5), oneIn(2, 6)] })
    expect(decideOf(last).map(({ number }) => number)).toEqual([1, 2, undefined])
  })
})

/** A pulse in which one in so many was cut off, of which nobody knows how many there were in all. */
const cuttingOff = (among: number) => {
  const its = { ...cutOff, among, became: null }
  return { pulse: pulseOf({ counts, each: [], lately: null }, { bad: its, felt: [its] }) }
}

describe('what several projects call bad', () => {
  it('stands by which share it is, whichever project it is of', () => {
    const [ferry, tram] = [answer('ferry', {}, cuttingOff(12)), answer('tram', {}, cuttingOff(4))]
    const page = FirstPage.of([ferry, tram], since, clock)

    expect(
      decideOf(page).map(({ project, harm }) => [project, Wording.text(harm?.says ?? [])]),
    ).toEqual([
      ['tram', '225 times in 24 hours, about one to every 4 trips.'],
      ['ferry', '225 times in 24 hours, about one to every 12 trips.'],
    ])
    expect(Wording.text(page.headline)).toBe('No project fails. Two things need you.')
  })
})

describe('something bad that somebody left', () => {
  const left = { at: now - 2 * DAY, count: 225 }

  it('asks nothing until it comes twice as often', () => {
    const page = pageOf({ left, count: 449 })

    expect(decideOf(page)).toEqual([])
    expect(laneOf(page)?.[0]).toMatch(/^, 449 times .* You left it at 225 a day\.$/)
  })

  it('asks again from then on, and says from where to where it went', () => {
    const page = pageOf({ left, count: 450 })
    const [thing] = decideOf(page)

    expect(Wording.text(thing?.stands ?? [])).toBe('You left it at 225 a day. It is 450 now.')
    expect(thing?.choices?.[0]).toMatchObject({ name: 'why', because: 'it comes twice as often' })
  })

  it('is told at its fact, where somebody can take that back', () => {
    const fact = { day, name: 'happened', event } as const
    const pageAt = (bad: { lately: number; left: typeof left | null }) => {
      const its = factNow(fact)
      if (!('bad' in its)) throw new Error('it is no event')
      return FactPage.of('ferry', { ...its, bad }, clock)
    }

    const page = pageAt({ lately: 225, left })
    expect(PageText.ofFact(page)).toContain(
      '- left: You left it 2 days ago, at 225 a day. Reflex asks you again from 450 a day on.\n',
    )
    expect(page.choices.map(({ says }) => says)).toEqual(['Let it ask me again', 'Find out why'])
    expect(pageAt({ lately: 225, left: null }).choices.map(({ says }) => says)).toEqual([
      'Find out why',
      'It is known, leave it',
    ])
    expect(pageAt({ lately: 0, left: null }).choices.map(({ says }) => says)).toEqual([
      'Find out why',
    ])
  })
})

describe('something bad that an agent looks into', () => {
  it.each([
    [[], 'It waits for an agent that finds out why.'],
    [[take], 'An agent looks into it.'],
  ])('asks nothing meanwhile', (acts, words) => {
    const page = pageOf({ asked: askedOf(acts) })

    expect(decideOf(page)).toEqual([])
    expect(laneOf(page)?.[0]?.endsWith(` ${words}`)).toBe(true)
  })

  it('stands with the answer, once, and asks what becomes of it', () => {
    const asked = askedOf([take, answered])
    const whys = {
      asking: { all: 0, first: [] },
      answered: { all: 1, first: [asked] },
      'in hand': { all: 0, first: [] },
      waiting: { all: 0, first: [] },
    }
    const page = pageOf({ asked }, {}, { whys })

    expect(decideOf(page)[0]?.said?.words).toBe('The kiln is lit at noon.')
    expect(namesOf(page)).toEqual([['It is known, leave it', 'Ask again', 'Later']])
    expect(page.parts.map(({ name }) => name)).toEqual(['Decide'])
  })

  it('has its harm on the queue as well', () => {
    const asked = askedOf([])
    const queue = {
      users: 'visits',
      repairs: [],
      whys: [asked],
      reports: [],
      bad: { vital: { counts, each: [], lately: null }, felt: [{ ...cutOff, asked }] },
    } as const
    const text = PageText.ofQueue(QueuePage.of([{ project: 'ferry', queue }], clock))

    expect(text).toContain(
      '  - how bad: 225 times in 24 hours, about one to every 12 trips. All but 3 of them sailed on. The other 3 stayed in port.\n',
    )
  })
})
