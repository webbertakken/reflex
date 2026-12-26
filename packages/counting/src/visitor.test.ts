import { describe, expect, it } from 'vitest'
import { Visitor, type Memory, type VisitorWord } from './visitor.ts'

const day = (date: string) => Date.parse(date) / 86_400_000

/** Everything a browser tells over these visits, a list for each. */
const tells = (...dates: string[]) => {
  let memory: Memory | null = null

  return dates.map((date) => {
    const visit = Visitor.visit(memory, day(date))
    memory = visit.remembers
    return visit.tells
  })
}

describe('Visitor.visit', () => {
  it('is new in every period on the first visit', () => {
    expect(tells('2026-10-07')).toEqual([['Day.New', 'Week.New', 'Month.New']])
  })

  it('tells nothing more on the same day', () => {
    expect(tells('2026-10-07', '2026-10-07')[1]).toEqual([])
  })

  it('returns day over day', () => {
    expect(tells('2026-10-07', '2026-10-08')[1]).toEqual(['Day.Returning'])
  })

  it('is regained after a day away', () => {
    expect(tells('2026-10-07', '2026-10-09')[1]).toEqual(['Day.Regained'])
  })

  it('returns week over week from a Sunday to a Monday', () => {
    expect(tells('2026-10-11', '2026-10-12')[1]).toEqual(['Day.Returning', 'Week.Returning'])
  })

  it('returns month over month, also across the new year', () => {
    expect(tells('2026-12-07', '2027-01-20')[1]).toEqual([
      'Day.Regained',
      'Week.Regained',
      'Month.Returning',
      'After1Month',
    ])
  })

  it('tells of three months in a row, and of every month that follows on', () => {
    const [, , third, fourth] = tells('2026-10-07', '2026-11-20', '2026-12-10', '2027-01-20')

    expect(third).toContain('ThreeMonthsInARow')
    expect(fourth).toContain('ThreeMonthsInARow')
  })

  it('starts the row again after a month away', () => {
    const later = tells('2026-09-07', '2026-10-07', '2026-12-10', '2027-01-20', '2027-02-10')

    expect(later.map((words) => words.includes('ThreeMonthsInARow'))).toEqual([
      false,
      false,
      false,
      false,
      true,
    ])
  })

  it('tells how long after its first month it is still here, for three months', () => {
    const later = tells('2026-09-30', '2026-10-01', '2026-11-20', '2026-12-10', '2027-01-20')

    expect(later.map((words) => words.filter((word) => word.startsWith('After')))).toEqual([
      [],
      ['After1Month'],
      ['After2Months'],
      ['After3Months'],
      [],
    ])
  })

  it('tells of the row alone, once those three months are over', () => {
    expect(tells('2026-09-30', '2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31')[4]).toEqual([
      'Day.Regained',
      'Week.Regained',
      'Month.Returning',
      'ThreeMonthsInARow',
    ])
  })

  it('tells nothing on the day a wrong clock is put right, and is itself again the day after', () => {
    const [, putRight, dayAfter] = tells('2027-10-07', '2026-10-07', '2026-10-08')

    expect(putRight).toEqual([])
    expect(dayAfter).toEqual(['Day.Returning'])
  })

  it('counts its months from the day a wrong clock is put right', () => {
    const third = tells('2027-10-07', '2026-10-07', '2026-11-08', '2026-12-09')[3]

    expect(third).toEqual([
      'Day.Regained',
      'Week.Regained',
      'Month.Returning',
      'ThreeMonthsInARow',
      'After2Months',
    ])
  })
})

/** The same visits, counted by the words alone and by who came. */
const crowd = () => {
  let seed = 20_261_226
  const chance = () => {
    seed = (seed * 48_271) % 2_147_483_647
    return seed / 2_147_483_647
  }
  const [start, days, people] = [day('2026-01-01'), 300, 150]
  const words = new Map<string, number>()
  const came = new Map<string, Set<number>>()
  const add = (key: string, person: number) =>
    came.set(key, (came.get(key) ?? new Set<number>()).add(person))

  for (let person = 0; person < people; person++) {
    const [joins, eagerness] = [Math.floor(chance() * days), chance() ** 3]
    let memory: Memory | null = null

    for (let today = start + joins; today < start + days; today++) {
      if (memory !== null && chance() > eagerness) continue

      const visit = Visitor.visit(memory, today)
      const month = Visitor.period.Month(today)
      if (memory === null) add(`first ${month}`, person)
      for (const word of visit.tells) {
        const period = word.startsWith('Day') ? 'Day' : word.startsWith('Week') ? 'Week' : 'Month'
        const key = `${word} ${Visitor.period[period](today)}`
        words.set(key, (words.get(key) ?? 0) + 1)
      }
      for (const name of ['Day', 'Week', 'Month'] as const) {
        add(`${name} ${Visitor.period[name](today)}`, person)
      }
      memory = visit.remembers
    }
  }

  const told = (word: VisitorWord, at: number) => words.get(`${word} ${at}`) ?? 0
  const who = (key: string) => came.get(key) ?? new Set<number>()
  return { start, days, told, who }
}

describe('what a crowd tells', () => {
  // visitors.md, "What can be read"
  it('gives unique and returning visitors exactly, without knowing one of them', () => {
    const { start, days, told, who } = crowd()

    for (const name of ['Day', 'Week', 'Month'] as const) {
      for (let at = Visitor.period[name](start); at <= Visitor.period[name](start + days); at++) {
        const [now, before] = [who(`${name} ${at}`), who(`${name} ${at - 1}`)]

        const counts = {
          fresh: told(`${name}.New`, at),
          returning: told(`${name}.Returning`, at),
          regained: told(`${name}.Regained`, at),
        }

        expect(Visitor.unique(counts)).toBe(now.size)
        expect(counts.returning).toBe(now.intersection(before).size)
      }
    }
  })

  it('gives three months in a row, and who stayed after joining, exactly', () => {
    const { start, days, told, who } = crowd()

    for (let at = Visitor.period.Month(start); at <= Visitor.period.Month(start + days); at++) {
      const now = who(`Month ${at}`)

      const inARow = now.intersection(who(`Month ${at - 1}`)).intersection(who(`Month ${at - 2}`))
      expect(told('ThreeMonthsInARow', at)).toBe(inARow.size)

      const stayed = [1, 2, 3].map((months) => now.intersection(who(`first ${at - months}`)).size)
      expect([told('After1Month', at), told('After2Months', at), told('After3Months', at)]).toEqual(
        stayed,
      )
    }
  })
})

describe('Visitor.stayed', () => {
  it('is the share of the visitors before who came again', () => {
    expect(Visitor.stayed({ returning: 30, uniqueBefore: 120 })).toBe(0.25)
  })

  it('cannot tell when nobody came before', () => {
    expect(Visitor.stayed({ returning: 0, uniqueBefore: 0 })).toBeNull()
  })
})

describe('Visitor.words', () => {
  // visitors.md, "The words": what is not among them is refused in a message.
  it('are all that a visit can tell', () => {
    expect(Visitor.words).toEqual([
      'Day.New',
      'Day.Returning',
      'Day.Regained',
      'Week.New',
      'Week.Returning',
      'Week.Regained',
      'Month.New',
      'Month.Returning',
      'Month.Regained',
      'ThreeMonthsInARow',
      'After1Month',
      'After2Months',
      'After3Months',
    ])
  })
})
