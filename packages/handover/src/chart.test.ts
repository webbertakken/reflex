import type { ProblemInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Chart } from './chart.ts'
import { Clock } from './clock.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const now = Date.parse('2026-12-26T08:40:00Z')
const from = Date.parse('2026-12-25T09:00:00Z')
const clock = Clock.at(now, 'UTC')

const day = (happened: Record<number, number> = {}) =>
  Array.from({ length: 24 }, (_, hour) => happened[hour] ?? 0)

const problem: ProblemInNews = {
  number: 51,
  place: 'machine',
  step: 'unpack',
  called: null,
  harm: null,
  file: null,
  measured: null,
  sentence: null,
  first: Date.parse('2026-12-26T03:12:00Z'),
  onlyCounted: false,
  errors: 20,
  versions: [],
  ranOn: [],
  spots: [],
  pages: [],
  standing: { state: 'new' },
  task: null,
  wentByItself: false,
  closing: null,
  rate: { errors: 34, during: 2 * HOUR, silentFor: 0, goesOn: true },
  hours: { from, came: day({ 18: 12, 23: 8 }), missed: day() },
}

const chartOf = (about: Partial<ProblemInNews> = {}) => Chart.of({ ...problem, ...about }, clock)

const repairedIn = (version: string, cameOut: number): Partial<ProblemInNews> => ({
  task: { asks: 'repair', state: 'repaired', agent: 'mender-1', version, at: cameOut },
  versions: ['1.0.4', version].map((name) => ({
    version: { name, cameOut: name === version ? cameOut : from + HOUR },
    errors: 0,
    runs: 9,
  })),
})

const beingProven = (needed: number): Partial<ProblemInNews> => ({
  ...repairedIn('1.0.5', now - 4 * HOUR),
  standing: {
    state: 'being proven',
    expected: 8,
    thirds: 1,
    runs: 400,
    needed,
    since: now - 4 * HOUR,
  },
  hours: { from, came: day({ 18: 12 }), missed: day({ 20: 4, 22: 4 }) },
})

const marksOf = (chart: Chart | null) =>
  chart?.marks.map(({ at, says }) => [at, Wording.text(says)])

describe('the chart of a problem', () => {
  it('shows what came by the hour', () => {
    const chart = chartOf()

    expect(chart).toMatchObject({ from, came: day({ 18: 12, 23: 8 }), missed: day() })
    expect(chart && Wording.text(chart.says)).toBe('In the last 24 hours 20 errors came.')
  })

  it('names the first error, unless that came before its hours', () => {
    expect(marksOf(chartOf())).toEqual([[problem.first, '03:12']])
    expect(marksOf(chartOf({ first: from - 1 }))).toEqual([])
    expect(marksOf(chartOf({ first: from }))).toEqual([[from, '09:00']])
  })

  it('names the version of the repair from when that first ran', () => {
    expect(marksOf(chartOf(beingProven(1200)))).toEqual([
      [problem.first, '03:12'],
      [now - 4 * HOUR, '1.0.5'],
    ])
    expect(marksOf(chartOf({ ...repairedIn('1.0.5', 0), versions: [] }))).toEqual([
      [problem.first, '03:12'],
    ])
  })

  it('shows what was expected after a repair and did not come', () => {
    const chart = chartOf(beingProven(1200))

    expect(chart?.missed).toEqual(day({ 20: 4, 22: 4 }))
    expect(chart && Wording.text(chart.says)).toBe(
      'In the last 24 hours 12 errors came, and about 8 that were expected did not.',
    )
  })

  it('is not there without an error', () => {
    expect(chartOf({ hours: { from, came: day(), missed: day({ 3: 0.4 }) } })).toBeNull()
    expect(chartOf({ hours: { from, came: day(), missed: day({ 3: 0.6 }) } })).not.toBeNull()
  })
})
