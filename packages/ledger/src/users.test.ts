import { Day, Period } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const HOUR = 3_600_000
/** A Wednesday, in the 49th week of the year. */
const now = Date.parse('2026-12-02T10:00:00Z')

const open = (users: string, began: string) => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify({ users, ways: { action: 9 } }), Date.parse(began))
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const tell = (day: string, message: object) => {
    const taken = kept.take(
      JSON.stringify({ version: '1.0.0', ...message }),
      Date.parse(day) + HOUR,
    )
    expect(taken).toMatchObject({ counted: true })
  }
  return {
    used: (at = now) => kept.project(at, 0).usedOverTime,
    thisWeek: (at = now) => kept.project(at, 0).thisWeek,
    visit: (day: string, ...tells: string[]) =>
      tell(day, { place: 'browser', by: 'person', runs: 1, visitor: { day, tells } }),
    run: (day: string, number: number) =>
      tell(day, {
        place: 'machine',
        by: 'pipeline',
        runs: 1,
        repository: { number, way: 'action' },
      }),
  }
}

const written = (used: readonly { readonly period: Period }[]) =>
  used.map(({ period }) => Period.toText(period))

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('who used a project over time', () => {
  it('goes back twelve months, eight weeks and fourteen days, the newest first', () => {
    const { months, weeks, days } = open('visitors', '2024-01-01').used()

    expect([months.length, weeks.length, days.length]).toEqual([12, 8, 14])
    expect(written(months).slice(0, 2)).toEqual(['2026-11', '2026-10'])
    expect(written(weeks).slice(0, 2)).toEqual(['2026-W48', '2026-W47'])
    expect(written(days).slice(0, 3)).toEqual(['2026-12-01', '2026-11-30', '2026-11-29'])
  })

  it('counts whoever came since Monday, each of them once', () => {
    const site = open('visitors', '2026-11-01')
    site.visit('2026-11-29', 'Day.New', 'Week.New')
    site.visit('2026-11-30', 'Day.New', 'Week.New')
    site.visit('2026-12-01', 'Day.Returning')
    site.visit('2026-12-02', 'Day.New', 'Week.New')

    expect(site.thisWeek()).toBe(2)
  })

  it('tells nothing of what was not seen whole, and compares nothing with it', () => {
    const { months, weeks, days } = open('visitors', '2026-11-28T10:00:00Z').used()

    expect(months).toEqual([])
    expect(weeks).toEqual([])
    expect(days).toEqual([
      {
        period: { day: Day.fromText('2026-12-01') },
        by: 0,
        fresh: 0,
        cameBack: null,
        threeMonths: null,
      },
      {
        period: { day: Day.fromText('2026-11-30') },
        by: 0,
        fresh: 0,
        cameBack: null,
        threeMonths: null,
      },
      {
        period: { day: Day.fromText('2026-11-29') },
        by: 0,
        fresh: 0,
        cameBack: null,
        threeMonths: null,
      },
    ])
  })

  it('counts visitors by the words of each kind of time', () => {
    const ledger = open('visitors', '2026-01-01')
    ledger.visit('2026-11-20', 'Day.New', 'Week.New', 'Month.New')
    ledger.visit('2026-11-20', 'Day.New', 'Week.New', 'Month.New')
    ledger.visit('2026-11-24', 'Day.Regained', 'Week.Returning')
    ledger.visit('2026-11-25', 'Day.Returning')
    ledger.visit('2026-11-25', 'Day.New', 'Week.New', 'Month.New')
    const { months, weeks, days } = ledger.used()
    const dayOf = (text: string) => days.find(({ period }) => Period.toText(period) === text)

    expect(months[0]).toMatchObject({ by: 3, fresh: 3, cameBack: null, threeMonths: 0 })
    expect(weeks[0]).toMatchObject({ by: 2, fresh: 1, cameBack: 0.5, threeMonths: null })
    expect(weeks[1]).toMatchObject({ by: 2, fresh: 2 })
    expect(dayOf('2026-11-25')).toMatchObject({ by: 2, fresh: 1, cameBack: 1, threeMonths: null })
    expect(dayOf('2026-11-24')).toMatchObject({ by: 1, fresh: 0, cameBack: null })
  })

  it('counts visits by the day and the week as well, and nothing else of them', () => {
    const ledger = open('visits', '2026-01-01')
    for (const day of ['2026-11-22', '2026-11-23', '2026-11-29', '2026-11-29', '2026-12-02'])
      ledger.visit(day)
    const { months, weeks, days } = ledger.used()
    const only = { fresh: null, cameBack: null, threeMonths: null }

    expect(months[0]).toMatchObject({ by: 4, ...only })
    expect(weeks.slice(0, 2)).toMatchObject([
      { by: 3, ...only },
      { by: 1, ...only },
    ])
    expect(days[2]).toMatchObject({ by: 2, ...only })
  })

  it('knows repositories by the month alone', () => {
    const ledger = open('repositories', '2026-09-01')
    ledger.run('2026-10-05', 1)
    ledger.run('2026-11-05', 1)
    ledger.run('2026-11-05', 9000)
    const { months, weeks, days } = ledger.used()

    expect([weeks, days]).toEqual([[], []])
    expect(months).toHaveLength(3)
    expect(Math.round(Number(months[0]?.by))).toBe(2)
    expect(Math.round(Number(months[0]?.fresh))).toBe(1)
    expect(months[0]?.threeMonths).toBeCloseTo(0)
    expect(months[1]).toMatchObject({ threeMonths: null })
    expect(months[2]).toMatchObject({ fresh: null, cameBack: null, threeMonths: null })
  })

  it('takes a time as over only once its last moment is', () => {
    const { used } = open('visits', '2026-01-01')

    expect(written(used(Date.parse('2026-12-01T00:00:00Z')).months)[0]).toBe('2026-11')
    expect(written(used(Date.parse('2026-12-01T00:00:00Z') - 1).months)[0]).toBe('2026-10')
  })
})
