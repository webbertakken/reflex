import type { OverKept, MeasuredProblem, ProblemInNews } from '@reflex/ledger'
import { Standing, type Budget } from '@reflex/measuring'
import { describe, expect, it } from 'vitest'
import { MeasuredWords } from './measured-words.ts'
import { clock, now, problem, repairedIn } from './night.ts'
import { PageText } from './page-text.ts'
import { ProblemPage } from './problem-page.ts'
import { Wording } from './wording.ts'

const NONE = Standing.of([], { isMoreGood: null })

type Said = {
  readonly name?: string
  readonly times?: number | null
  readonly budget?: Budget | null
  readonly unit?: string | null
  readonly before?: { readonly commit: string; readonly nth: number | null } | null
  readonly night?: string
  readonly how?: string | null
  readonly within?: number
}

/** A measurement that went over its budget on this night, and was so in 6 of 7 rounds. */
const over = ({
  name = 'City map, whole',
  times = 1.46,
  budget = { atMost: 50 },
  unit = 'ms',
  before = { commit: '7802615aaaaaaa', nth: 64 },
  night = '2026-12-09T03:09:00Z',
  how = 'yarn measure:map',
  within = 0,
}: Said = {}): OverKept => {
  const round = {
    round: 1,
    commit: '499aaeabbbbbbb',
    nth: 117,
    committed: Date.parse(night),
    at: Date.parse(night),
  }
  return {
    number: 1,
    group: 'Moving a stop',
    name,
    path: 'moving-a-stop',
    unit,
    means: null,
    how,
    isMoreGood: null,
    last: now,
    later: null,
    standing: {
      ...NONE,
      timesBudget: times,
      budget,
      repairedIn: null,
      spell: {
        began: round,
        told: round,
        ended: null,
        over: 6,
        of: 7 + within,
        within,
        before: before && { ...round, ...before },
      },
    },
  }
}

const measured = (...all: readonly OverKept[]): MeasuredProblem => ({
  over: all,
  isOpen: true,
})

const counted = (its: MeasuredProblem): string => Wording.text(MeasuredWords.counted(its, clock))

const FROM_THEN = 'City map, whole was over its budget in 6 of 7 rounds since 9 December.'

const pageOf = (its: MeasuredProblem, more: Partial<ProblemInNews> = {}) =>
  ProblemPage.of(
    'tram',
    {
      problem: problem(14, {
        place: 'measured',
        step: 'Moving a stop',
        measured: { ...its, furthest: null },
        versions: [],
        ranOn: [],
        spots: [],
        pages: [],
        first: Date.parse('2026-12-10T03:09:00Z'),
        hours: { from: now, came: [], missed: [] },
        rate: { errors: 0, during: 1, silentFor: 0, goesOn: false },
        sentence: {
          words: '',
          owner: 'project',
          means: 'Moving a stop takes 1.5 times its budget.',
        },
        ...more,
      }),
      history: [],
      whys: [],
      users: 'visits',
      written: [],
      wrote: [],
      notes: [],
    },
    clock,
  )

// docs/specs/015-measurements/measurements.md, "One problem"
describe('what is counted of a problem that was measured', () => {
  it.each<[string, Said]>([
    ['53 commits came just before that.', {}],
    ['One commit came just before that.', { before: { commit: '7802615', nth: 116 } }],
    [
      'Nobody knows how many commits came just before that.',
      { before: { commit: '7802615', nth: null } },
    ],
    [
      'Nobody knows how many commits came just before that.',
      { before: { commit: '7802615', nth: 117 } },
    ],
    ['It was over in its first round, so nobody knows since when.', { before: null }],
    [
      'No commit did it: the round before was of the same.',
      { before: { commit: '499aaeabbbbbbb', nth: 117 } },
    ],
  ])('says: %s', (says, said) => {
    expect(counted(measured(over(said)))).toBe(`${FROM_THEN} ${says}`)
  })

  it('counts several from the first of them on, and says when they are back', () => {
    const later = over({ name: 'Line map', night: '2026-12-12T03:09:00Z' })

    expect(counted({ ...measured(later, over()), isOpen: false })).toBe(
      '2 measurements went over their budget since 9 December. 53 commits came just before that. All are back within it.',
    )
  })

  it('says when a single one is back', () => {
    expect(counted({ ...measured(over()), isOpen: false })).toMatch(
      /It is back within its budget\.$/,
    )
  })

  it('is nothing once its rounds were told again', () => {
    expect(counted(measured())).toBe('Its rounds say nothing of it any more.')
  })
})

describe('the repair of a problem that was measured', () => {
  it.each<[string, ProblemInNews['standing']]>([
    ['The repair is in 499aaea, and no round has it yet.', { state: 'repaired' }],
    [
      '1 round of the 5 that prove 499aaea came.',
      { state: 'being proven', expected: 1, thirds: 0, runs: 1, needed: 5, since: now },
    ],
    [
      'It was over its budget in 2 rounds in spite of 499aaea.',
      { state: 'back', expected: 3, came: 2 },
    ],
    ['Enough rounds were within the budget after 499aaea.', { state: 'proven', expected: 3 }],
  ])('says: %s', (says, standing) => {
    const its = problem(14, { standing })

    expect(Wording.text(MeasuredWords.repair('499aaeabbbbbbb', its))).toBe(says)
  })
})

describe('the page of a problem that was measured', () => {
  it('tells an agent the commits, how to measure again and how to end it', () => {
    const rows = [
      over(),
      over({ name: 'Frames', times: 0.7, budget: { atLeast: 60 }, unit: null }),
      over({ name: 'Size', budget: null, how: null }),
      over({ name: 'Weight', times: null, how: null, budget: { atMost: 0 } }),
    ]
    const text = PageText.ofProblem(pageOf(measured(...rows)))

    for (const line of [
      '# Moving a stop takes 1.5 times its budget.',
      '- where: Its makers measured it, in the group "Moving a stop".',
      '- commits: git log --oneline 7802615..499aaea',
      '- measure again: yarn measure:map',
      '- send a round: reflex measured tram round.json',
      '- repaired: reflex done tram/14 <commit>',
      '- City map, whole: 73 of 50 ms. Over in 6 of 7 rounds.',
      '- Frames: 42 of at least 60. Over in 6 of 7 rounds.',
      '- Weight: over its budget. Over in 6 of 7 rounds.',
      '- 10 December: It went over its budget.',
    ]) {
      expect(text.split('\n')).toContain(line)
    }
    expect(text).not.toMatch(/trend|versions|error/i)
    expect(text.split('measure:map')).toHaveLength(2)
  })

  it('names no commits where nobody knows them', () => {
    expect(pageOf(measured(over({ before: null }))).measured?.range).toBeNull()
    expect(pageOf(measured()).measured).toEqual({ range: null, rows: [], known: [], of: null })
    expect(PageText.ofProblem(pageOf(measured()))).not.toContain('git log')
  })

  it('says where its repair stands in rounds', () => {
    const task = repairedIn('499aaeabbbbbbb')
    const { thing } = pageOf(measured(over()), { task, standing: { state: 'repaired' } })

    expect(Wording.text(thing.stands ?? [])).toBe(
      'The repair is in 499aaea, and no round has it yet.',
    )
  })

  it.each<[string, ProblemInNews['standing']]>([
    ['4 rounds in a row within its budget prove it mended.', { state: 'repaired' }],
    [
      '3 rounds in a row within its budget prove it mended. One came so far.',
      { state: 'being proven', expected: 1, thirds: 0, runs: 1, needed: 3, since: now },
    ],
  ])('counts for the proof only rounds that have its repair: %s', (says, standing) => {
    const task = repairedIn('499aaeabbbbbbb')
    const { measured: there } = pageOf(measured(over({ within: 1 })), { task, standing })

    expect(there?.known.map(Wording.text)).toEqual([says])
  })
})
