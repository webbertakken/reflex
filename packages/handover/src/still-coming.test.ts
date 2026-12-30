import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { now } from './lines-story.ts'
import { StillComing, type HeardAt } from './still-coming.ts'
import { Wording } from './wording.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** A source that wrote so long ago, and was silent for so long at most before. */
const heard = (
  name: string,
  ago: number | null,
  longest: number | null = 30 * MINUTE,
): HeardAt => ({
  project: 'harbour',
  name,
  last: ago === null ? null : now - ago,
  longest,
})

type Told = { readonly last?: number | null; readonly longest?: number; readonly isOfAll?: boolean }

const toldOf = (lasting: readonly HeardAt[], { last = 0, longest, isOfAll = false }: Told = {}) => {
  const lastLine = last === null ? null : now - last
  const { says, below } = StillComing.of(
    { lasting, longest: longest ?? null, lastLine, project: isOfAll ? null : 'harbour' },
    Clock.at(now, 'UTC'),
  )
  return [Wording.text(says), below]
}

const wordsOf = (project: string | null) => StillComing.never(project).awaits?.words

describe('whether lines still come', () => {
  it('says that they do, and that no source is missed', () => {
    const three = ['api', 'jobs', 'web'].map((name) => heard(name, MINUTE))

    expect(toldOf(three, { last: 2000 })).toEqual([
      'Lines are coming in.',
      'The last one came 2 seconds ago. None of 3 sources is silent for longer than usual.',
    ])
    expect(toldOf(three.slice(1, 2))[1]).toContain('One source writes as it always did.')
  })

  it('says of how many sources nobody can know it', () => {
    const [api, gate, crane] = [heard('api', 0), heard('gate', HOUR, null), heard('crane', 0, null)]

    expect(toldOf([api, gate])[1]).toMatch(
      /as it always did\. One more writes too seldom to know\.$/,
    )
    expect(toldOf([api, gate, crane])[1]).toMatch(/ Two more write too seldom to know\.$/)
    expect(toldOf([gate])[1]).toBe(
      'The last one came just now. One source writes too seldom to know.',
    )
    expect(toldOf([gate, crane])[1]).toMatch(/ just now\. Two sources write too seldom to know\.$/)
  })

  it('names the one that went silent, and how long it was at most before', () => {
    const one = [heard('harbour-jobs', 5 * HOUR), heard('api', 0), heard('web', 0)]

    expect(toldOf(one)).toEqual([
      'jobs went silent.',
      'Its last line came 5 hours ago, at 05:00. It was never silent for longer than 30 minutes in the week before. api and web still write.',
    ])
    expect(toldOf(one.slice(0, 2))[1]).toMatch(/ api still writes\.$/)
    expect(toldOf(one.slice(0, 1))[1]).toMatch(/ in the week before\.$/)
    expect(toldOf([heard('jobs', 12 * HOUR), heard('api', 0)])[1]).toContain(
      'Its last line came 12 hours ago, yesterday, 22:00.',
    )
    const many = ['a', 'b', 'c', 'd'].map((name) => heard(name, 0))
    expect(toldOf([heard('jobs', 5 * HOUR), ...many])[1]).toMatch(/ The other four still write\.$/)
    expect(toldOf(one, { isOfAll: true })[0]).toBe('jobs of harbour went silent.')
  })

  it('names three of several, the one that is silent for longest first', () => {
    const some = [2, 5, 3, 4, 6].map((hours) => heard(`s${hours}`, hours * HOUR))

    expect(toldOf(some.slice(0, 2))).toEqual([
      'Two sources went silent.',
      'They wrote their last lines: s5 5 hours ago and s2 2 hours ago. None of them was ever silent for so long in the week before.',
    ])
    expect(toldOf(some)[1]).toContain(
      's6 6 hours ago, s5 5 hours ago, s4 4 hours ago and two more after that.',
    )
  })

  it('misses nobody before 10 minutes are over, nor before it is longer than ever', () => {
    const silent = (ago: number, longest: number | null) =>
      StillComing.silent([heard('api', ago, longest)], now).length

    expect(silent(10 * MINUTE, MINUTE)).toBe(0)
    expect(silent(10 * MINUTE + 1, MINUTE)).toBe(1)
    expect(silent(HOUR, HOUR)).toBe(0)
    expect(silent(HOUR + 1, HOUR)).toBe(1)
    expect(silent(9 * HOUR, null)).toBe(0)
    expect(StillComing.silent([heard('api', null)], now)).toEqual([])
  })

  it('says once that all of them stopped', () => {
    expect(toldOf([heard('api', 3 * HOUR)], { last: 3 * HOUR, longest: 30 * MINUTE })).toEqual([
      'Lines stopped coming.',
      'The last one came 3 hours ago. It never took longer than 30 minutes in the week before.',
    ])
  })

  it('only says when the last one came where that is long ago, and may be right', () => {
    expect(toldOf([], { last: 3 * HOUR })).toEqual([
      'The last line came 3 hours ago.',
      'Nobody said which sources should always write, so Reflex cannot tell when one stops.',
    ])
    expect(toldOf([], { last: 10 * MINUTE })[0]).toBe('Lines are coming in.')
  })

  it('names those that never wrote', () => {
    const [api, never] = [
      heard('api', 0),
      ['a', 'b', 'c', 'd'].map((name) => heard(name, null, null)),
    ]

    expect(toldOf([api, ...never.slice(0, 1)])[1]).toMatch(/ a never wrote a line\.$/)
    expect(toldOf([api, ...never.slice(0, 3)])[1]).toMatch(/ a, b and c never wrote a line\.$/)
    expect(toldOf([api, ...never])[1]).toMatch(/ Four sources never wrote a line\.$/)
    expect(toldOf([heard('api', 5 * HOUR), ...never.slice(0, 1)])[1]).toMatch(
      / a never wrote a line\.$/,
    )
  })

  it('has words for an agent before any came, with the name of the project', () => {
    expect(wordsOf('harbour')).toMatch(
      /^See to it .* come to Reflex, where it is called harbour\.\n1\. /,
    )
    expect(wordsOf(null)).toMatch(/ come to Reflex\.\n1\. /)
  })

  it('says how a program sends them before any came', () => {
    expect(toldOf([], { last: null })).toEqual([
      'No line came yet.',
      'What a program writes in its log stands here, and what goes wrong in it, once it is sent with its messages.',
    ])
  })
})
