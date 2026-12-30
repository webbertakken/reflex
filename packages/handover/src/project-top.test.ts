import type { News } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import * as ferry from './ferry.ts'
import { Happenings } from './happenings.ts'
import type { LastHours } from './last-hours.ts'
import { answer, clock, hoursOf, nothingThere, problem, rateOf, wholeOf } from './night.ts'
import { ProjectPage } from './project-page.ts'
import { ProjectTop } from './project-top.ts'
import { Wording } from './wording.ts'

const { pulse } = wholeOf({}).news

// The day of ferry is a Thursday.
const topOf = (
  vital: Partial<News['pulse']['vital']>,
  thisWeek: number | null = null,
  lastHours: LastHours = { from: 0, knownFrom: 0, events: [] },
) =>
  ProjectTop.of(
    'ferry',
    {
      ...wholeOf({ pulse: { ...pulse, vital: { ...pulse.vital, ...vital } } }),
      thisWeek,
      lastHours,
    },
    Happenings.of('ferry', ferry.thereWith(), 7, ferry.clock),
    Clock.at(ferry.now, 'UTC'),
  )

const weekOf = (group: string) =>
  topOf({ counts: { group, called: null }, each: [80, 122, 61] }).week

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('the top of the page of a project', () => {
  it('has this week at the days, once that is more than today', () => {
    const each = [40, 41, 49]
    expect(topOf({ counts: 'visitors', each }, 87).week).toBe('87 this week')
    expect(topOf({ counts: 'visitors', each }, 49).week).toBeNull()
    expect(topOf({ counts: 'visitors', each }).week).toBeNull()
    // Without the days it would be a second number beside one of 24 hours.
    expect(topOf({ counts: 'visitors', each: [41, 49] }, 87).week).toBeNull()
  })

  it('adds up the week of a group from its Monday on', () => {
    expect(weekOf('Sending')).toBe('427 this week')
    expect(weekOf('Unheard of')).toBeNull()
  })

  it('has the days as columns from three on, and a usual day once three are over', () => {
    const two = topOf({ counts: 'visitors', each: [41, 49] })
    const three = topOf({ counts: 'visitors', each: [40, 41, 49] })
    const four = topOf({ counts: 'visitors', each: [90, 40, 41, 0] })

    expect([two.days, two.saysDays, two.usual]).toEqual([[], null, null])
    expect(three.days).toEqual([
      { name: 'Tue', count: 40 },
      { name: 'Wed', count: 41 },
      { name: 'Thu', count: 49 },
    ])
    expect([three.saysDays, three.usual]).toEqual(['Tue 40, Wed 41, Thu 49', null])
    expect(four.usual).toBe('41 on a usual day')
  })

  it('beats by the hours of a group, for how often a server was asked says less', () => {
    const hours = Array.from({ length: 24 }, (_, nth) => nth)
    const lastHours = {
      from: 0,
      knownFrom: 0,
      events: [
        { event: ['send', 'start'] as const, hours, byPeople: hours, before: hours },
        { event: ['link', 'open'] as const, hours, byPeople: hours, before: hours },
      ],
    }
    const beatOf = (counts: News['pulse']['vital']['counts']) =>
      topOf({ counts, each: [61, 30] }, null, lastHours).lane.beat?.ran

    expect(beatOf({ group: 'Sending', called: null })).toEqual(hours)
    expect(beatOf('visits')).toEqual(pulse.ran)
  })

  it('has no day of what is counted by the month', () => {
    const { week, usual, days } = topOf({ counts: 'repositories', each: [70, 80, 90, 95] }, 4000)

    expect([week, usual, days]).toEqual([null, null, []])
  })

  it('says how the project is and how much of it there is', () => {
    const top = topOf({
      counts: 'visitors',
      each: [41, 49],
      lately: { now: 60, before: 40, isWorkedOut: true },
    })
    const says = (one: typeof top) => Wording.text(ProjectTop.says('ferry', one))

    expect(says(top)).toBe('ferry is well. About 60 visitors in 24 hours, the day before 40.')
    expect(says({ ...top, lane: { ...top.lane, health: 'failing', vital: null } })).toBe(
      'ferry is failing.',
    )
    expect(
      says(
        topOf({
          counts: 'visitors',
          each: [49],
          lately: { now: 49, before: null, isWorkedOut: true },
        }),
      ),
    ).toBe('ferry is well. About 49 visitors in 24 hours.')
  })
})

describe('the problems of a project', () => {
  it('are told once, where they stand right under the top', () => {
    const once = problem(4, {
      errors: 1,
      rate: rateOf(0, 9 * 3_600_000, 9 * 3_600_000),
      hours: hoursOf({ 14: 1 }),
    })
    const { news: quietAgain } = answer('tram', { new: [once] })
    const { top, parts } = ProjectPage.of('tram', wholeOf(quietAgain ?? {}), nothingThere, clock)

    expect(parts.map(({ name, things }) => [name, things.length])).toEqual([['Can wait', 1]])
    expect(top.lane).toMatchObject({ health: 'quiet again', reasons: [] })
  })
})
