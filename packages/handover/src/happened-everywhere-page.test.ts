import { describe, expect, it } from 'vitest'
import {
  asked,
  asleep,
  course,
  event,
  lost,
  clock,
  opened,
  sent,
  thereWith,
  today,
} from './ferry.ts'
import { HappenedEverywherePage, type HappenedIn } from './happened-everywhere-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const named = (project: string, there: Parameters<typeof thereWith>[0] = {}): HappenedIn => ({
  project,
  there: thereWith(there),
})

const steady = { daily: [sent, lost] }
const young = { since: today - 3 }

const pageOf = (answers: readonly HappenedIn[], span: DaysOfPage = 7) =>
  HappenedEverywherePage.of(answers, span, clock)
const belowOf = (...answers: readonly HappenedIn[]) => Wording.text(pageOf(answers).below)

const eachOf = (...names: string[]) => names.map((name) => named(name))

// docs/specs/004-interface-design/pages.md, "What happens in all projects"
describe('what happens in all projects', () => {
  it('is told to an agent, each event by its whole address', () => {
    const tram = named('tram', { daily: [sent, asked], names: { names: [], groups: [] } })

    expect(PageText.ofHappenedEverywhere(pageOf([named('ferry'), tram, named('harbour', steady)])))
      .toMatchInlineSnapshot(`
        "# One thing got worse, and one got better.

        In the last 7 days, beside the 7 before. Two others changed, neither good nor bad. What got worse is at ferry. At harbour nothing changed more than usual.
        All projects together. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

        ## All together

        - 24 hours: 673, was 673, as often as before
        - 7 days: 3,559, was 2,795, 27 % more often
        - 30 days: 13,449, was 12,685, 6 % more often
        - A year: 26,349

        ## What changed

        - worse: The receiver was asleep, 6.1 times as often.
          - event: ferry/happened/send/fail/asleep
          - counted: 159, was 26, 6.1 times as often
          - It began on 23 November, when 2.8.0 came out.
        - better: Links opened, 2.7 times as often.
          - event: ferry/happened/link/open
          - counted: 351, was 130, 2.7 times as often
          - It began on 21 November. No version came out then.
        - neither: Status ask, 4.2 times as often.
          - event: ferry/happened/status/ask
          - counted: 270, was 65, 4.2 times as often
          - It began on 24 November. No version came out then.
        - neither: Status ask, 4.2 times as often.
          - event: tram/happened/status/ask
          - counted: 270, was 65, 4.2 times as often
          - It began on 24 November. No version came out then.

        ## Every project

        - ferry: 1,638, was 1,079, 52 % more often, 5 events, 3 changed
        - tram: 1,063, was 858, 24 % more often, 2 events, 1 changed
        - harbour: 858, was 858, as often as before, 2 events, 0 changed

        ## What goes wrong most

        - ferry, the receiver was asleep: 159, was 26, 6.1 times as often
        - ferry, send fail lost: 65, was 65, as often as before
        - harbour, send fail lost: 65, was 65, as often as before

        ## Who did it

        - People: 3,130, was 2,366, 32 % more often
        - Agents: 39, was 39, as often as before
        - Automatic: 390, was 390, as often as before
        "
      `)
  })

  it('has what went the furthest first, whichever project that is in', () => {
    const { changed } = pageOf([
      named('ferry', { daily: [opened] }),
      named('tram', { daily: [asleep] }),
      named('harbour', { daily: [asked, opened] }),
    ])

    expect(changed.map(({ project, verdict }) => [project, verdict])).toEqual([
      ['tram', 'worse'],
      ['ferry', 'better'],
      ['harbour', 'better'],
      ['harbour', 'neither'],
    ])
    const far = changed.filter(({ verdict }) => verdict === 'better').map(({ swings }) => swings)
    expect(far).toEqual(far.toSorted((one, other) => other - one))
  })

  it('names up to three projects in a sentence, and counts more of them', () => {
    expect(belowOf(...eachOf('a'))).toContain('What got worse is at a.')
    expect(belowOf(...eachOf('a', 'b'))).toContain('What got worse is at a and b.')
    expect(belowOf(...eachOf('a', 'b', 'c'))).toContain('What got worse is at a, b and c.')
    expect(belowOf(...eachOf('a', 'b', 'c', 'd'))).toContain('What got worse is at 4 projects.')
  })

  it('says at which nothing changed, unless that is so for all of them', () => {
    expect(belowOf(named('ferry'), named('tram', steady))).toMatch(
      /At tram nothing changed more than usual\.$/,
    )
    expect(belowOf(named('tram', steady))).toBe('In the last 7 days, beside the 7 before.')
  })

  it('compares those that are old enough, and all together only once each of them is', () => {
    const page = pageOf([named('ferry'), named('tram', young)])

    expect(Wording.text(page.below)).toMatch(/It is too early to say for tram\.$/)
    expect(page.changed.map(({ project }) => project)).not.toContain('tram')
    expect(page.times.map(({ was }) => was === null)).toEqual([false, true, true, true])
    expect(page.groups.map(({ name, was }) => [name, was === null])).toEqual([
      ['ferry', false],
      ['tram', true],
    ])
  })

  it('says how much happened while none can be compared, and from when on the first one can', () => {
    const page = pageOf([named('ferry', { since: today }), named('tram', young)])

    expect(Wording.text(page.says)).toBe('3,276 things happened since 23 November.')
    expect(Wording.text(page.below)).toBe(
      'It is too early to say what changed. tram stands beside the 7 days before from 7 December on.',
    )
  })

  it('says of nothing that it is nothing, and names who did not answer', () => {
    const page = pageOf([
      { project: 'tram', there: null },
      named('ferry', { daily: [], since: null }),
    ])

    expect([page.says, page.below, ...page.silent].map(Wording.text)).toEqual([
      'Nothing happened yet.',
      'No event came in the last year.',
      'Tram did not answer, so nothing of it is counted here.',
    ])
    expect([page.groups, page.times]).toEqual([[], []])
    expect(PageText.ofHappenedEverywhere(page)).toContain('Tram did not answer')
  })

  it('has the errors of all of them together', () => {
    const page = pageOf([
      named('ferry', { errors: course(4) }),
      named('tram', { errors: course(2), ...young }),
    ])
    const worse = pageOf([named('ferry', { errors: course(4, 40, 42, 44, 21) })])
    const { errors } = page

    expect(PageText.ofHappenedEverywhere(page)).toContain('## Errors\n\n- All together: 42\n')
    expect(PageText.ofHappenedEverywhere(worse)).toMatch(/- All together: .* often, worse\n/)
    expect(errors).toMatchObject({ now: 42, was: null })
    // Its line is as long as that of the oldest.
    expect(errors?.each).toHaveLength(30)
  })

  it('says at which projects nothing came', () => {
    const gone = event(['send', 'start'], course(0, 9, ...Array.from({ length: 40 }, () => 0)))
    const page = pageOf([named('ferry'), named('tram', { daily: [gone] })])

    expect(PageText.ofHappenedEverywhere(page)).toContain('- Not in these days: tram.\n')
  })

  it('tells of a year without holding it against anything', () => {
    const page = pageOf([named('ferry')], 365)

    expect(Wording.text(page.says)).toMatch(/things happened since /)
    expect(Wording.text(page.below)).toBe(
      'Their lines go by the week. What changed is told of fewer days.',
    )
  })
})
