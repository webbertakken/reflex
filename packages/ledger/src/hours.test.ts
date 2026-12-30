import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** The last hour of a day, so that its 24 hours are those of the page. */
const now = Date.parse('2026-12-26T23:40:00Z')
const midnight = Date.parse('2026-12-26T00:00:00Z')

const vocabulary = {
  users: 'visits',
  steps: ['/timetable'],
  sentences: [{ words: "can't load [file]", owner: 'project' }],
}
const gone = { step: '/timetable', words: "can't load [file]" }
const agent = 'mender-1'

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), midnight - 40 * DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const visit = (at: number, errors: object[] = [], version = '1.0.0', by = 'person', runs = 1) => {
    const message = JSON.stringify({ place: 'browser', version, by, runs: 1, errors })
    for (let nth = 0; nth < runs; nth++)
      expect(kept.take(message, at)).toMatchObject({ counted: true })
  }
  const serve = (version: string, at: number, runs: number, errors: object[] = []) => {
    const message = { place: 'server', version, by: 'pipeline', runs, errors }
    expect(kept.take(JSON.stringify(message), at)).toMatchObject({ counted: true })
  }
  const newsOf = () =>
    Object.values(kept.news(midnight, now, 4).problems).flatMap(({ first }) => first)
  return {
    serve,
    ...kept,
    visit,
    repair: (version: string, at: number) => {
      kept.decide(1, 'repair', at)
      kept.act(1, { does: 'take', agent }, at)
      kept.act(1, { does: 'done', agent, version }, at)
    },
    hours: () => newsOf()[0]?.hours,
    expected: () => {
      const standing = newsOf()[0]?.standing
      return standing && 'expected' in standing ? standing.expected : NaN
    },
  }
}

/** 24 hours in which nothing happened, but for these. */
const day = (happened: Record<number, number> = {}) =>
  Array.from({ length: 24 }, (_, hour) => happened[hour] ?? 0)

// docs/specs/004-interface-design/parts.md, "The dots"
describe('the last 24 hours of a problem', () => {
  it('tell how many errors came in each, the running one last', () => {
    const ledger = open()
    ledger.visit(midnight + 3 * HOUR + 12 * MINUTE, [gone])
    ledger.visit(midnight + 3 * HOUR + 59 * MINUTE, [gone])
    ledger.visit(midnight + 5 * HOUR, [gone])
    ledger.visit(now - MINUTE, [gone])

    expect(ledger.hours()).toEqual({
      from: midnight,
      came: day({ 3: 2, 5: 1, 23: 1 }),
      missed: day(),
    })
  })

  it('leave out what came before them, and add up all versions', () => {
    const ledger = open()
    for (const version of ['1.0.0', '1.0.1']) {
      ledger.visit(midnight - 2 * DAY, [gone], version)
      ledger.visit(midnight - 1, [gone], version)
      ledger.visit(midnight, [gone], version)
      ledger.visit(midnight + HOUR, [gone], version)
    }

    expect(ledger.hours()?.came).toEqual(day({ 0: 2, 1: 2 }))
  })

  it('tell of a repair how many errors it kept away, by the runs that had it', () => {
    const ledger = open()
    // Two errors after the first in ten runs of the version without the repair.
    for (const errors of [[gone], [gone], [gone], []]) ledger.visit(midnight - DAY, errors)
    ledger.repair('1.0.1', midnight + HOUR)
    ledger.visit(midnight - HOUR, [], '1.0.0', 'person')
    ledger.visit(midnight + 2 * HOUR, [], '1.0.1', 'person', 2)
    ledger.visit(midnight + 2 * HOUR, [], '1.0.1', 'test', 9)
    ledger.visit(midnight + 3 * HOUR, [], '1.0.0', 'person', 5)
    ledger.visit(midnight + 4 * HOUR, [], '1.0.1', 'pipeline', 3)
    ledger.visit(midnight + 4 * HOUR, [], '1.0.1', 'agent', 2)

    const missed = ledger.hours()?.missed
    expect(missed?.[2]).toBeCloseTo((2 / 10) * 2)
    expect(missed?.[4]).toBeCloseTo((2 / 10) * 5)
    expect(missed?.filter((count) => count > 0)).toHaveLength(2)
    expect(ledger.hours()?.came).toEqual(day())
  })

  // docs/specs/007-problems/problems.md, "On a server the hours count as well"
  it('tell of a server no more than its hours say', () => {
    const ledger = open()
    // Six errors after the first in the twelve hours before the repair, and no run was told.
    for (let nth = 0; nth < 7; nth++)
      ledger.serve('1.0.0', midnight + (2 * nth - 9) * HOUR, 0, [gone])
    ledger.repair('1.0.1', midnight + 3 * HOUR)
    ledger.serve('1.0.1', midnight + 4 * HOUR, 180)
    ledger.serve('1.0.1', midnight + 5 * HOUR, 180)

    expect(ledger.hours()?.missed).toEqual(day({ 4: 6 / 12 }))
  })

  it.each([20, 0.3])(
    'add up to what was to be expected since the repair, at %f runs an hour as before',
    (faster) => {
      const ledger = open()
      for (let nth = 0; nth < 7; nth++)
        ledger.serve('1.0.0', midnight + (2 * nth - 9) * HOUR, 10, [gone])
      ledger.repair('1.0.1', midnight + 3 * HOUR)
      for (const hour of [4, 5, 7.5, 9.2])
        ledger.serve('1.0.1', midnight + hour * HOUR, 10 * faster)

      const expected = ledger.expected()
      expect(expected).toBeGreaterThan(0.9)
      expect(ledger.hours()?.missed.reduce((sum, count) => sum + count, 0)).toBeCloseTo(expected)
    },
  )

  it('count no error twice that came in spite of the repair', () => {
    const ledger = open()
    for (let nth = 0; nth < 3; nth++) ledger.visit(midnight - DAY, [gone])
    ledger.repair('1.0.1', midnight + HOUR)
    ledger.visit(midnight + 2 * HOUR, [gone], '1.0.1')
    ledger.visit(midnight + 2 * HOUR, [], '1.0.1', 'person', 5)
    ledger.visit(midnight + 3 * HOUR, [gone], '1.0.1')
    ledger.visit(midnight + 3 * HOUR, [gone], '1.0.0')

    // Two in three runs were to be expected: 4 in the six runs of the one hour, less one that came.
    expect(ledger.hours()?.missed[2]).toBeCloseTo(6 * (3 / 4) - 1)
    expect(ledger.hours()?.missed[3]).toBe(0)
    expect(ledger.hours()?.came).toEqual(day({ 2: 1, 3: 2 }))
  })

  it('do not take the runs of a version from before the day for runs in it', () => {
    const ledger = open()
    for (let nth = 0; nth < 3; nth++) ledger.visit(midnight - 3 * DAY, [gone])
    ledger.repair('1.0.1', midnight - 2 * DAY)
    ledger.visit(midnight - HOUR, [], '1.0.1')
    ledger.visit(midnight, [], '1.0.1')

    expect(ledger.hours()?.missed).toEqual(day({ 0: 2 / 3 }))
  })
})
