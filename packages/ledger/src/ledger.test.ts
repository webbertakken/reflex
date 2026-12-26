import { Day } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import type { Sql } from './sql.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)
const month = (text: string) => Day.month(Day.of(new Date(`${text}-01`)))
const day = (text: string) => Day.of(new Date(text))

const vocabulary = {
  users: 'visitors',
  events: { page: { open: ['timetable', 'ticket'], close: [] } },
  steps: ['/timetable', 'pull'],
  platforms: ['safari', 'ubuntu'],
  ways: { terminal: 20, action: 80 },
  sentences: [{ words: "can't load [file]", owner: 'product' }],
}

/** A project's shared number, as good as drawn by lot. */
const numberOf = (project: number) => {
  const mixed = Math.imul(project ^ (project >>> 16), 0x85_eb_ca_6b)
  return (((mixed ^ (mixed >>> 15)) >>> 0) % 16_384) + 1
}

/** When all that is told here is long over. */
const later = at('2027-06-01T00:00')

const visit = { place: 'browser', version: '4.8.1', by: 'person' }
const run = { place: 'machine', version: '1.0.4', by: 'pipeline' }

const words = (moment: string, tells: string[], by = 'person') => ({
  ...visit,
  by,
  visitor: { day: moment.slice(0, 10), tells },
})

/** The ledger of a product, once it published its vocabulary. */
const keptIn = (sql: Sql, all: object = vocabulary, began = at('2026-01-01T00:00')) => {
  const ledger = Ledger.open(sql, { atHome: false })
  expect(ledger.publish(JSON.stringify(all), began)).toEqual({ published: true })

  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  return {
    ...kept,
    tell: (message: object, moment: string) => {
      expect(kept.take(JSON.stringify(message), at(moment))).toMatchObject({ counted: true })
    },
  }
}

const open = (all?: object, began?: number) => keptIn(memory(), all, began)

const always = { from: 0, to: at('2100-01-01T00:00') }

describe('a ledger', () => {
  it('keeps nothing before its product has a vocabulary', () => {
    const sql = memory()

    expect(Ledger.open(sql, { atHome: false }).kept()).toBeNull()
    expect(sql.run('SELECT name FROM sqlite_master')).toEqual([])
  })

  it('refuses a vocabulary that is none, and keeps the one that it has', () => {
    const ledger = Ledger.open(memory(), { atHome: false })

    expect(ledger.publish('{}', 0)).toEqual({ refused: 'users has to be there' })
    expect(ledger.kept()).toBeNull()

    ledger.publish(JSON.stringify(vocabulary), 0)
    ledger.publish('{}', 0)
    expect(ledger.kept()?.vocabulary).toEqual(vocabulary)
  })

  it('takes the words of its newest vocabulary only, and loses no count by it', () => {
    const sql = memory()
    const message = { ...visit, runs: 1, events: [['page', 'close']] }
    keptIn(sql).tell(message, '2026-12-26T10:00')
    const ledger = Ledger.open(sql, { atHome: false })
    ledger.publish(JSON.stringify({ users: 'visitors' }), at('2026-12-26T11:00'))

    expect(ledger.kept()?.take(JSON.stringify(message), at('2026-12-26T12:00'))).toEqual({
      refused: 'events.0 has to be an event of the vocabulary',
    })
    expect(ledger.kept()?.runs('browser', always).person).toBe(1)
    expect(ledger.kept()?.used({ month: month('2026-11') }, later)).not.toBeNull()
  })

  it('knows all of it again when it is opened anew', () => {
    const sql = memory()
    keptIn(sql).tell({ ...visit, runs: 1 }, '2026-12-26T10:00')
    const again = Ledger.open(sql, { atHome: false }).kept()

    expect(again?.vocabulary).toEqual(vocabulary)
    expect(again?.runs('browser', always).person).toBe(1)
  })

  it('fails loudly when the vocabulary that it keeps cannot be read', () => {
    const sql = memory()
    keptIn(sql)
    sql.run(`UPDATE about SET vocabulary = '{}'`)

    expect(() => Ledger.open(sql, { atHome: false })).toThrow('users has to be there')
  })

  it('counts nothing of a message that it refuses', () => {
    const ledger = open()
    const message = JSON.stringify({ ...visit, runs: 1, errors: [{ step: 'nowhere' }] })

    expect(ledger.take(message, at('2026-12-26T10:00'))).toEqual({
      refused: 'errors.0.step has to be a step of the vocabulary',
    })
    expect(ledger.runs('browser', always).person).toBe(0)
  })

  it('counts a message whole or, when its database fails half-way, not at all', () => {
    const sql = memory()
    const failing = keptIn({
      ...sql,
      run: (statement, ...values) => {
        if (statement.includes('INTO events')) throw new Error('disk full')
        return sql.run(statement, ...values)
      },
    })
    const message = JSON.stringify({ ...visit, runs: 1, events: [['page', 'close']] })

    expect(() => failing.take(message, 1)).toThrow('disk full')
    expect(failing.runs('browser', always).person).toBe(0)
  })
})

describe('runs', () => {
  it('are counted by who caused them, over any hours', () => {
    const ledger = open()
    ledger.tell({ ...visit, runs: 1 }, '2026-12-26T10:00')
    ledger.tell({ ...visit, runs: 1 }, '2026-12-26T10:59')
    ledger.tell({ ...visit, by: 'agent', runs: 1 }, '2026-12-26T10:30')
    ledger.tell({ ...visit, runs: 1 }, '2026-12-26T12:01')

    const between = (from: string, to: string) =>
      ledger.runs('browser', { from: at(from), to: at(to) })

    expect(between('2026-12-26T10:00', '2026-12-26T11:00')).toEqual({
      person: 2,
      pipeline: 0,
      agent: 1,
      test: 0,
    })
    expect(between('2026-12-26T11:00', '2026-12-26T12:00').person).toBe(0)
    expect(between('2026-12-26T12:00', '2026-12-27T00:00').person).toBe(1)
    expect(between('2026-01-01T00:00', '2027-01-01T00:00').person).toBe(3)
  })

  it('of all versions are taken together, and those of another place are not', () => {
    const ledger = open()
    ledger.tell({ ...run, runs: 1 }, '2026-12-26T10:00')
    ledger.tell({ ...run, version: '1.0.5', runs: 1 }, '2026-12-26T10:01')
    ledger.tell({ place: 'server', version: '1.0.4', by: 'test', runs: 500 }, '2026-12-26T10:02')

    expect(ledger.runs('machine', always)).toEqual({ person: 0, pipeline: 2, agent: 0, test: 0 })
    expect(ledger.runs('server', always)).toEqual({ person: 0, pipeline: 0, agent: 0, test: 500 })
  })

  it('are never lost when a clock is put back', () => {
    const ledger = open()
    ledger.tell({ ...visit, runs: 1 }, '2026-12-26T10:00')
    ledger.tell({ ...visit, runs: 1 }, '2026-12-26T09:30')
    ledger.tell({ ...visit, runs: 1 }, '2026-12-26T11:00')

    expect(ledger.runs('browser', always).person).toBe(3)
  })
})

describe('events', () => {
  it('are counted by day and by who did them', () => {
    const ledger = open()
    const ticket = ['page', 'open', 'ticket']
    ledger.tell({ ...visit, events: [ticket, ['page', 'close'], ticket] }, '2026-12-25T23:59')
    ledger.tell({ ...visit, events: [ticket] }, '2026-12-26T00:00')
    ledger.tell({ ...visit, by: 'agent', events: [ticket] }, '2026-12-26T00:01')

    const nobody = { person: 0, pipeline: 0, agent: 0, test: 0 }

    expect(ledger.events({ from: day('2026-12-25'), to: day('2026-12-26') })).toEqual([
      { day: day('2026-12-25'), event: ['page', 'close'], ...nobody, person: 1 },
      { day: day('2026-12-25'), event: ticket, ...nobody, person: 2 },
      { day: day('2026-12-26'), event: ticket, ...nobody, person: 1, agent: 1 },
    ])
    expect(ledger.events({ from: day('2026-12-26'), to: day('2026-12-26') })).toHaveLength(1)
  })
})

describe('who used a product in a month', () => {
  it('is told by the words of its visitors, of whom a test is none', () => {
    const ledger = open()
    const tell = (moment: string, tells: string[], by?: string) =>
      ledger.tell(words(moment, tells, by), moment)
    tell('2026-10-31T10:00', ['Day.New', 'Week.New', 'Month.New'])
    tell('2026-10-31T10:01', ['Day.New', 'Week.New', 'Month.New'])
    tell('2026-11-01T10:00', ['Day.Returning', 'Month.Returning', 'After1Month'])
    tell('2026-11-02T10:00', ['Day.Regained', 'Month.Regained'])
    tell('2026-11-30T10:00', ['Day.New', 'Month.New', 'ThreeMonthsInARow'])
    tell('2026-11-30T10:00', ['Day.New', 'Month.New'], 'test')

    expect(ledger.used({ month: month('2026-11') }, later)).toEqual({
      by: 3,
      fresh: 1,
      cameBack: 0.5,
      threeMonths: 1,
    })
  })

  it('counts a word on the day that it names, also when it comes after midnight', () => {
    const ledger = open()
    ledger.tell(words('2026-11-30', ['Month.New']), '2026-12-01T00:00')

    expect(ledger.used({ month: month('2026-11') }, later)?.by).toBe(1)
    expect(ledger.used({ month: month('2026-12') }, later)?.by).toBe(0)
  })

  it('is told by shared numbers, for a product that counts projects', () => {
    const ledger = open({ ...vocabulary, users: 'projects' })
    const use = (moment: string, from: number, to: number, by = 'pipeline') => {
      for (let project = from; project < to; project++) {
        const told = { number: numberOf(project), way: 'action' }
        ledger.tell({ ...run, by, project: told }, moment)
      }
    }
    use('2026-09-10T10:00', 0, 100)
    use('2026-10-10T10:00', 10, 110)
    use('2026-11-10T10:00', 25, 120)
    use('2026-11-20T10:00', 25, 50)
    use('2026-11-20T10:00', 200, 250, 'test')
    const used = ledger.used({ month: month('2026-11') }, later)

    // There were 95, of whom 85 of 100 came back, and 75 were there in all three months.
    // A tally of so few projects is a little off.
    expect(used?.by).toBeGreaterThan(95 * 0.85)
    expect(used?.by).toBeLessThan(95 * 1.15)
    expect(used?.fresh).toBeGreaterThan(10 - 95 * 0.15)
    expect(used?.fresh).toBeLessThan(10 + 95 * 0.15)
    expect(used?.cameBack).toBeGreaterThan(0.85 * 0.85)
    expect(used?.cameBack).toBeLessThan(0.85 * 1.15)
    expect(used?.threeMonths).toBeGreaterThan(75 * 0.85)
    expect(used?.threeMonths).toBeLessThan(75 * 1.15)
  })

  it('is not told by a month that more projects came in than its tally can hold', () => {
    const ledger = open({ ...vocabulary, users: 'projects', ways: { action: 1 } })
    ledger.tell({ ...run, project: { number: 1, way: 'action' } }, '2026-09-10T10:00')
    for (const number of [1, 2, 3, 4, 5, 6, 7, 8]) {
      ledger.tell({ ...run, project: { number, way: 'action' } }, '2026-10-10T10:00')
    }
    ledger.tell({ ...run, project: { number: 1, way: 'action' } }, '2026-11-10T10:00')

    const untold = { cameBack: null, threeMonths: null }

    expect(ledger.used({ month: month('2026-10') }, later)).toEqual({
      by: null,
      fresh: null,
      cameBack: null,
      threeMonths: null,
    })
    expect(ledger.used({ month: month('2026-11') }, later)).toMatchObject(untold)
    expect(ledger.used({ month: month('2026-12') }, later)).toMatchObject({
      by: 0,
      threeMonths: null,
    })
  })

  it('is nobody when no project came, and then nobody was there three months in a row', () => {
    const ledger = open({ ...vocabulary, users: 'projects' })
    ledger.tell({ ...run, project: { number: 7, way: 'action' } }, '2026-10-10T10:00')
    ledger.tell({ ...run, project: { number: 7, way: 'action' } }, '2026-12-10T10:00')

    expect(ledger.used({ month: month('2026-11') }, later)).toEqual({
      by: 0,
      fresh: 0,
      cameBack: 0,
      threeMonths: 0,
    })
    expect(ledger.used({ month: month('2026-12') }, later)?.cameBack).toBeNull()
  })

  it('counts a project once for each way in, and once for all of them, and its folders beside it', () => {
    const ledger = open({ ...vocabulary, users: 'projects' })
    const use = (way: string, project: object) =>
      ledger.tell({ ...run, project: { ...project, way } }, '2026-11-10T10:00')
    use('action', { number: 1, folders: [11, 12] })
    use('terminal', { number: 1, folders: [12, 13] })
    use('action', { number: 2 })
    const inAll = (counted: string) =>
      ledger
        .waysIn(month(counted))
        .map(({ way, projects, folders }) => [
          way,
          Math.round(projects ?? 0),
          Math.round(folders ?? 0),
        ])

    expect(inAll('2026-11')).toEqual([
      [null, 2, 3],
      ['terminal', 1, 2],
      ['action', 2, 2],
    ])
    expect(inAll('2026-10')).toEqual([
      [null, 0, 0],
      ['terminal', 0, 0],
      ['action', 0, 0],
    ])
  })

  it('is only how many visits people made, for a product that counts no more', () => {
    const ledger = open({ users: 'visits' })
    ledger.tell({ ...visit, runs: 1 }, '2026-10-31T23:59')
    ledger.tell({ ...visit, runs: 1 }, '2026-11-01T00:00')
    ledger.tell({ ...visit, runs: 1 }, '2026-11-30T23:59')
    ledger.tell({ ...visit, by: 'test', runs: 1 }, '2026-11-30T23:59')

    expect(ledger.used({ month: month('2026-11') }, later)).toEqual({
      by: 2,
      fresh: null,
      cameBack: null,
      threeMonths: null,
    })
  })

  it('is not told of a month that Reflex did not see whole, nor compared with one', () => {
    const ledger = open(vocabulary, at('2026-10-01T00:01'))
    const came = ['Month.New', 'Month.Returning', 'ThreeMonthsInARow']
    for (const ninth of ['2026-10-09', '2026-11-09', '2026-12-09', '2027-01-09']) {
      ledger.tell(words(ninth, came), `${ninth}T10:00`)
    }

    expect(ledger.used({ month: month('2026-10') }, later)).toBeNull()
    expect(ledger.used({ month: month('2026-11') }, later)).toEqual({
      by: 2,
      fresh: 1,
      cameBack: null,
      threeMonths: null,
    })
    expect(ledger.used({ month: month('2026-12') }, later)).toEqual({
      by: 2,
      fresh: 1,
      cameBack: 0.5,
      threeMonths: null,
    })
    expect(ledger.used({ month: month('2027-01') }, later)).toEqual({
      by: 2,
      fresh: 1,
      cameBack: 0.5,
      threeMonths: 1,
    })
  })

  it('is told of the month that began with the first word of it', () => {
    expect(
      open(vocabulary, at('2026-10-01T00:00')).used({ month: month('2026-10') }, later),
    ).not.toBeNull()
  })
})
