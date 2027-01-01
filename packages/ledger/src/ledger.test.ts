import { Day } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import type { Sql } from './sql.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)
const month = (text: string) => Day.month(Day.of(new Date(`${text}-01`)))

const vocabulary = {
  users: 'visitors',
  events: { page: { open: ['timetable', 'ticket'], close: [] } },
  steps: ['/timetable', 'pull'],
  platforms: ['safari', 'ubuntu'],
  ways: { terminal: 20, action: 80 },
  sentences: [{ words: "can't load [file]", owner: 'project' }],
}

/** A repository's shared number, as good as drawn by lot. */
const numberOf = (repository: number) => {
  const mixed = Math.imul(repository ^ (repository >>> 16), 0x85_eb_ca_6b)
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

const vocabularyWith = (more: object) =>
  JSON.stringify({ users: 'repositories', events: { page: { open: ['a'] } }, ...more })

/** The ledger of a project, once it published its vocabulary. */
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

// docs/specs/003-system-architecture/architecture.md, "While nobody asks"
describe('a ledger that is opened again', () => {
  it('reads its vocabulary once, and looks up twice whether its tables are there', () => {
    const sql = memory()
    keptIn(sql)
    const asked: string[] = []
    const noting: Sql = {
      ...sql,
      run: (statement, ...values) => {
        asked.push(statement)
        return sql.run(statement, ...values)
      },
    }

    expect(Ledger.open(noting, { atHome: false }).kept()?.vocabulary).toEqual(vocabulary)
    expect(asked.filter((one) => one.includes('FROM about'))).toHaveLength(1)
    expect(asked.filter((one) => one.includes('FROM sqlite_master'))).toHaveLength(2)
    expect(asked).toHaveLength(5)
  })
})

describe('a ledger', () => {
  it('keeps nothing before its project has a vocabulary', () => {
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

  it('goes on taking a word for 30 days after it left the vocabulary, for a version that has it', () => {
    const sql = memory()
    const ledger = Ledger.open(sql, { atHome: false })
    const took = (day: string) => {
      const { kept } = Ledger.open(sql, { atHome: false })
      const taken = kept()?.take(JSON.stringify(older), at(`${day}T12:00`))
      kept()?.sweep(at(`${day}T12:00`))
      return taken !== undefined && 'counted' in taken && taken.leftOut.length === 0
    }
    const [event, step, platform, said, way] = [
      ['ferry', 'sail'],
      '/deck',
      'bosun',
      'it sank',
      'pier',
    ]
    const older = {
      place: 'machine',
      version: '1.0.0',
      by: 'person',
      events: [event, ['page', 'open', 'b']],
      errors: [{ step, words: said, on: { [platform]: null } }],
      repository: { number: 7, way },
    }
    const all = {
      events: { ferry: { sail: [] }, page: { open: ['a', 'b'] } },
      steps: [step],
      platforms: [platform],
      sentences: [{ words: said, owner: 'user' }],
      ways: { [way]: 10 },
    }
    ledger.publish(vocabularyWith(all), at('2026-11-01T00:00'))
    ledger.publish(vocabularyWith({}), at('2026-11-02T00:00'))

    expect(took('2026-11-30')).toBe(true)
    expect(Ledger.open(sql, { atHome: false }).kept()?.problem(1)?.sentence).toEqual({
      words: said,
      owner: 'user',
    })
    expect(took('2026-12-02')).toBe(true)
    expect(took('2026-12-03')).toBe(false)

    ledger.publish(vocabularyWith(all), at('2026-12-04T00:00'))
    ledger.publish(vocabularyWith({}), at('2026-12-05T00:00'))
    ledger.publish(vocabularyWith(all), at('2026-12-06T00:00'))
    expect(sql.run('SELECT * FROM former_words')).toEqual([])
    expect(took('2027-03-01')).toBe(true)
  })

  it('takes no word that left longer ago, and loses no count by it', () => {
    const sql = memory()
    const message = { ...visit, runs: 1, events: [['page', 'close']] }
    keptIn(sql).tell(message, '2026-12-26T10:00')
    const ledger = Ledger.open(sql, { atHome: false })
    ledger.publish(JSON.stringify({ users: 'visitors' }), at('2026-12-26T11:00'))
    ledger.kept()?.sweep(at('2027-01-25T11:00'))
    const [reopened, then] = [Ledger.open(sql, { atHome: false }), at('2027-01-25T12:00')]

    expect(reopened.kept()?.take(JSON.stringify(message), then)).toMatchObject({
      counted: true,
      leftOut: ['events.0 has to be an event of the vocabulary'],
    })
    expect(ledger.kept()?.runs('browser', always).person).toBe(2)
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
    const message = JSON.stringify({ ...visit, runs: 1, errors: [{ step: 7 }] })

    expect(ledger.take(message, at('2026-12-26T10:00'))).toEqual({
      refused: 'errors.0.step has to be 1 to 200 characters',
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

describe('who used a project in a month', () => {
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

  it('is told by shared numbers, for a project that counts repositories', () => {
    const ledger = open({ ...vocabulary, users: 'repositories' })
    const use = (moment: string, from: number, to: number, by = 'pipeline') => {
      for (let repository = from; repository < to; repository++) {
        const told = { number: numberOf(repository), way: 'action' }
        ledger.tell({ ...run, by, repository: told }, moment)
      }
    }
    use('2026-09-10T10:00', 0, 100)
    use('2026-10-10T10:00', 10, 110)
    use('2026-11-10T10:00', 25, 120)
    use('2026-11-20T10:00', 25, 50)
    use('2026-11-20T10:00', 200, 250, 'test')
    const used = ledger.used({ month: month('2026-11') }, later)

    // There were 95, of whom 85 of 100 came back, and 75 were there in all three months.
    // A tally of so few repositories is a little off.
    expect(used?.by).toBeGreaterThan(95 * 0.85)
    expect(used?.by).toBeLessThan(95 * 1.15)
    expect(used?.fresh).toBeGreaterThan(10 - 95 * 0.15)
    expect(used?.fresh).toBeLessThan(10 + 95 * 0.15)
    expect(used?.cameBack).toBeGreaterThan(0.85 * 0.85)
    expect(used?.cameBack).toBeLessThan(0.85 * 1.15)
    expect(used?.threeMonths).toBeGreaterThan(75 * 0.85)
    expect(used?.threeMonths).toBeLessThan(75 * 1.15)
  })

  it('is not told by a month that more repositories came in than its tally can hold', () => {
    const ledger = open({ ...vocabulary, users: 'repositories', ways: { action: 1 } })
    ledger.tell({ ...run, repository: { number: 1, way: 'action' } }, '2026-09-10T10:00')
    for (const number of [1, 2, 3, 4, 5, 6, 7, 8]) {
      ledger.tell({ ...run, repository: { number, way: 'action' } }, '2026-10-10T10:00')
    }
    ledger.tell({ ...run, repository: { number: 1, way: 'action' } }, '2026-11-10T10:00')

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

  it('is nobody when no repository came, and then nobody was there three months in a row', () => {
    const ledger = open({ ...vocabulary, users: 'repositories' })
    ledger.tell({ ...run, repository: { number: 7, way: 'action' } }, '2026-10-10T10:00')
    ledger.tell({ ...run, repository: { number: 7, way: 'action' } }, '2026-12-10T10:00')

    expect(ledger.used({ month: month('2026-11') }, later)).toEqual({
      by: 0,
      fresh: 0,
      cameBack: 0,
      threeMonths: 0,
    })
    expect(ledger.used({ month: month('2026-12') }, later)?.cameBack).toBeNull()
  })

  it('is only how many visits people made, for a project that counts no more', () => {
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
