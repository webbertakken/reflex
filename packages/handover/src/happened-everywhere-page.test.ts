import { describe, expect, it } from 'vitest'
import {
  asked,
  asleep,
  at,
  clock,
  course,
  event,
  hourly,
  opened,
  sent,
  thereWith,
  today,
  type ThereGiven,
} from './ferry.ts'
import { HappenedEverywherePage, type HappenedIn } from './happened-everywhere-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const named = (project: string, there: ThereGiven = {}): HappenedIn => ({
  project,
  there: thereWith(there),
})

const pageOf = (answers: readonly HappenedIn[], span: DaysOfPage = 7) =>
  HappenedEverywherePage.of(answers, span, clock)

const saysOf = (answers: readonly HappenedIn[], span?: DaysOfPage) => {
  const { says, below, until } = pageOf(answers, span)
  return [says, below, until].map(Wording.text)
}

const [WORSE, BETTER, CALM] = [
  { daily: [sent, asleep] },
  { daily: [sent, opened] },
  { daily: [sent] },
]
const all = (there: ThereGiven, ...projects: readonly string[]) =>
  projects.map((project) => named(project, there))

const evenly = (many: number, count: number) => Array.from({ length: many }, () => count)
/** Ten hours old, in one of which most of it came. */
const YOUNG: ThereGiven = {
  since: today,
  began: at('2026-11-26T04:00'),
  names: { names: [], groups: [] },
  daily: [event(['door', 'open'], hourly(...evenly(4, 1), 60, ...evenly(5, 1)))],
}

// docs/specs/004-interface-design/pages.md, "What happens in all projects"
describe('what happens in all projects', () => {
  it('says first at which of them something went wrong, and then where nothing did', () => {
    expect(
      saysOf([...all(CALM, 'harbour'), ...all(WORSE, 'ferry'), ...all(BETTER, 'tram')]),
    ).toEqual([
      'Something went wrong at ferry.',
      'Nothing stands out at harbour.',
      'Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.',
    ])
    expect(saysOf(all(WORSE, 'ferry', 'tram')).slice(0, 2)).toEqual([
      'Something went wrong at ferry and tram.',
      'Each of them has something to tell.',
    ])
  })

  it('names up to three projects in a sentence, and counts more of them', () => {
    expect(saysOf(all(WORSE, 'a', 'b', 'c'))[0]).toBe('Something went wrong at a, b and c.')
    expect(saysOf(all(WORSE, 'a', 'b', 'c', 'd'))[0]).toBe('Something went wrong at four projects.')
  })

  it('says what else there is where nothing went wrong', () => {
    const changed = { daily: [sent, asked] }

    expect(saysOf([...all(CALM, 'a'), ...all(changed, 'b'), ...all(BETTER, 'c')])[0]).toBe(
      'Something stands out at b.',
    )
    expect(saysOf([...all(CALM, 'a'), ...all(BETTER, 'c')])[0]).toBe('Something got better at c.')
    expect(saysOf(all(CALM, 'a', 'b')).slice(0, 2)).toEqual([
      'Nothing stands out anywhere.',
      'Each of them was about as on other days.',
    ])
    expect(saysOf(all(CALM, 'a'))[1]).toBe('It was about as on other days.')
  })

  it('says at the end which of them are too young, and claims to know no usual day of those', () => {
    const quiet = { ...YOUNG, daily: [event(['door', 'open'], hourly(...evenly(10, 1)))] }

    expect(saysOf([...all(CALM, 'a'), ...all(YOUNG, 'b')], 1)).toEqual([
      'Nothing stands out anywhere.',
      'Each of them was about as on other days.',
      'Counted until now. What is usual at b is not known yet.',
    ])
    expect(saysOf(all(quiet, 'a', 'b', 'c', 'd'), 1)[2]).toBe(
      'Counted until now. What is usual at four projects is not known yet.',
    )
    expect(saysOf(all(quiet, 'a', 'b'), 1)).toEqual([
      'Nothing stands out anywhere.',
      'It is too early to know what is usual.',
      'Counted until now. What is usual at a and b is not known yet.',
    ])
  })

  it('has what went wrong first, the furthest of it before the others, and the calm ones last', () => {
    const bit = { daily: [sent, event(asleep.event, course(4, 12, 12, 12, 12, 12, 12, 6))] }
    const { projects, changed } = pageOf([
      ...all(CALM, 'calm'),
      ...all(BETTER, 'better'),
      ...all({ daily: [sent, asked] }, 'changed'),
      ...all(bit, 'a bit'),
      ...all(WORSE, 'far'),
    ])

    expect(projects.map(({ project }) => project)).toEqual([
      'far',
      'a bit',
      'changed',
      'better',
      'calm',
    ])
    expect(changed.map(({ verdict }) => verdict)).toEqual(['worse', 'worse', 'better', 'neither'])
  })

  it('is told to an agent, each event by its whole address and no sum of all', () => {
    const page = pageOf([
      named('ferry', { ...WORSE, errors: course(4) }),
      named('tram', CALM),
      { project: 'harbour', there: null },
    ])

    expect(PageText.ofHappenedEverywhere(page)).toBe(`# Something went wrong at ferry.

Nothing stands out at tram.
Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

Harbour did not answer, so nothing of it is counted here.

Others: ?days=1, ?days=7, ?days=30, ?days=365.

## ferry

- Files sent, 793 times in 7 days, as many as the 7 days before.
- worse: The receiver was asleep, 6.1 times as often.
  - event: ferry/happened/send/fail/asleep
  - counted: 159, was 26, 6.1 times as often
  - It began on 23 November, when 2.8.0 came out.
  - to find out why: reflex why ferry/2026-11-23/happened/send/fail/asleep
- No error in 7 days. The 7 days before it was 26.
- Sending: 793, was 793, as often as before

## tram

- Files sent, 793 times in 7 days, as many as the 7 days before.
- Nothing changed more than usual.
- Sending: 793, was 793, as often as before
`)
  })

  it('names who did not answer, and is calm when nothing happened anywhere', () => {
    const page = pageOf([
      { project: 'tram', there: null },
      named('ferry', { daily: [], since: null }),
    ])

    expect(page).toMatchObject({ projects: [], groups: [], times: [], hours: null })
    expect(PageText.ofHappenedEverywhere(page)).toContain(
      '# No project has told yet what people do in it.\n',
    )
    expect(PageText.ofHappenedEverywhere(page)).toContain('Tram did not answer')
    expect(pageOf([named('ferry', { daily: [] })]).projects).toEqual([])
  })

  it('tells of a year without holding it against anything', () => {
    expect(saysOf(all(WORSE, 'a'), 365)).toEqual([
      'Nothing stands out anywhere.',
      'What changed is told of fewer days.',
      expect.any(String),
    ])
  })

  it('has everything by when it came, until most of them can be held against the time before', () => {
    const many = {
      ...YOUNG,
      daily: ['a', 'b', 'c', 'd', 'e'].map((category) =>
        event([category, 'came'], hourly(...evenly(10, 2))),
      ),
    }
    const { hours, places } = pageOf([...all(CALM, 'old'), ...all(many, 'young')], 1)

    expect(hours?.places).toBe(24)
    expect(places).toBe(24)
    const [old, young] = hours?.rows ?? []
    expect(old).toMatchObject({ whole: { name: 'old' }, things: [{ name: 'Sending' }], others: 0 })
    expect(young).toMatchObject({ whole: { name: 'young' }, others: 1 })
    expect(young?.things.map(({ name }) => name)).toEqual(['a', 'b', 'c', 'd'])
    expect(pageOf([...all(CALM, 'a', 'b'), ...all(YOUNG, 'c')], 1).hours).toBeNull()
  })
})
