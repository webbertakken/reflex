import { Day } from '@reflex/counting'
import { Vocabulary } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { NamesOfEvents } from './names-of-events.ts'
import { Pulse } from './pulse.ts'
import { Column, onlyRow, type Sql, type Value } from './sql.ts'
import { Users } from './users.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const at = (moment: string) => Date.parse(`${moment}Z`)
const now = at('2026-12-26T10:20')

const sold = ['ticket', 'buy', 'day']
const givenBack = ['ticket', 'give back']

/** How SQLite goes about all that is asked of it while something runs, but for what it only writes. */
const plansOf = (does: (sql: Sql) => void): readonly string[] => {
  const sql = memory()
  const asked = new Map<string, readonly Value[]>()
  does({
    ...sql,
    run: (query, ...values) => {
      asked.set(query, values)
      return sql.run(query, ...values)
    },
  })
  return [...asked]
    .filter(([query]) => /^\s*(?:SELECT|WITH)/.test(query))
    .flatMap(([query, values]) => sql.run(`EXPLAIN QUERY PLAN ${query}`, ...values))
    .map((row) => Column.text(row, 'detail'))
}

/** What a project tells of itself, which began long ago unless it is said otherwise. */
const open = (users: string, began = '2026-01-01T00:00', sql = memory()) => {
  const ledger = Ledger.open(sql, { atHome: false })
  const vocabulary = {
    users,
    ways: { action: 9 },
    steps: ['/', '/timetable'],
    events: {
      ticket: { buy: ['day', 'month'], 'give back': [] },
      trip: { lost: [] },
      refund: { paid: ['late', 'lost'] },
      wait: { took: ['a minute', 'longer'] },
    },
    sentences: [
      { words: "can't load [file]", owner: 'project' },
      { words: 'not your file: [file]', owner: 'user' },
    ],
  }
  ledger.publish(JSON.stringify(vocabulary), at(began))
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const tell = (moment: string, message: object) => {
    const told = { place: 'browser', version: '1.0.0', by: 'person', ...message }
    expect(kept.take(JSON.stringify(told), at(moment))).toMatchObject({ counted: true })
  }
  return {
    ...kept,
    tell,
    visit: (moment: string, times = 1, whose: object = {}) => {
      for (let nth = 0; nth < times; nth += 1) tell(moment, { runs: 1, ...whose })
    },
    fails: (moment: string, step = '/', words = "can't load [file]") =>
      tell(moment, { errors: [{ step, words }] }),
    pulse: (moment = now) => kept.news(moment - DAY, moment, 4).pulse,
  }
}

const NAMES = {
  names: [
    { events: [sold], name: 'Day tickets', means: 'Somebody bought a ticket.' },
    { events: [givenBack], name: 'Tickets given back', means: 'Somebody gave a ticket back.' },
  ],
  groups: [
    {
      name: 'Tickets',
      means: 'What people buy.',
      holds: ['Day tickets', 'Tickets given back'],
      total: ['Day tickets'],
      called: ['ticket', 'tickets'],
    },
    { name: 'Regrets', means: 'What people give back.', holds: ['Tickets given back'] },
  ],
} as const

const counter = (began?: string, sql?: Sql) => {
  const ledger = open('visits', began, sql)
  expect(ledger.takeNames(JSON.stringify(NAMES))).toMatchObject({ events: 8 })
  return {
    ...ledger,
    sells: (moment: string, times: number) =>
      ledger.tell(moment, { place: 'server', events: [{ event: sold, times }] }),
  }
}

/** The days of a fortnight, of which these are the last. */
const until = (...last: readonly number[]) => [
  ...Array.from({ length: 14 - last.length }, () => 0),
  ...last,
]

// docs/specs/006-counting/pulse.md, "The vital"
describe('what a project is there for', () => {
  it('is its visits, on each day of a fortnight', () => {
    const { visit, pulse } = open('visits')
    visit('2026-12-12T23:00', 9)
    visit('2026-12-13T01:00', 5)
    visit('2026-12-25T12:00', 3)
    visit('2026-12-26T09:00', 2)

    expect(pulse().vital).toEqual({
      counts: 'visits',
      each: [5, ...until(3, 2).slice(1)],
      lately: { now: 5, before: 0, isWorkedOut: false },
    })
  })

  it('is its visitors, who are told apart by the day', () => {
    const { tell, pulse } = open('visitors')
    const visits = (day: string, ...tells: string[]) =>
      tell(`${day}T09:00`, { runs: 1, visitor: { day, tells } })
    visits('2026-12-25', 'Day.New')
    visits('2026-12-25', 'Day.New')
    visits('2026-12-26', 'Day.Returning')

    expect(pulse().vital).toEqual({
      counts: 'visitors',
      each: until(2, 1),
      lately: { now: 1, before: 2, isWorkedOut: true },
    })
  })

  it('tells visitors of the hours in which their visits came', () => {
    const { tell, visit, pulse } = open('visitors')
    for (const tells of [['Day.New'], ['Day.New'], ['Day.Returning'], []])
      tell('2026-12-25T10:00', { runs: 1, visitor: { day: '2026-12-25', tells } })
    visit('2026-12-25T20:00', 4)

    // Half of the visits of that day came since, and so did half of its three visitors.
    expect(pulse().vital.lately).toMatchObject({ now: 2, before: 2 })
    expect(pulse(at('2026-12-25T23:10')).vital.lately).toMatchObject({ now: 3, before: 0 })
  })

  it('has nothing beside them before the day of those hours was seen whole', () => {
    expect(open('visits', '2026-12-24T01:00').pulse().vital.lately?.before).toBeNull()
    expect(open('visits', '2026-12-24T00:00').pulse().vital.lately?.before).toBe(0)
  })

  it('is its visitors before a group, unless the makers said what the number of that counts', () => {
    const ledger = open('visitors')
    const [{ called, ...tickets }] = NAMES.groups
    const vitalWith = (group: object) => {
      ledger.takeNames(JSON.stringify({ ...NAMES, groups: [group] }))
      return ledger.pulse().vital.counts
    }

    expect(vitalWith(tickets)).toBe('visitors')
    expect(vitalWith({ ...tickets, called })).toEqual({ group: 'Tickets', called })
  })

  it('is the first group whose number has a word, before one that has none', () => {
    const ledger = open('visits')
    const [tickets, regrets] = NAMES.groups
    ledger.takeNames(JSON.stringify({ ...NAMES, groups: [regrets, tickets] }))

    expect(ledger.pulse().vital.counts).toMatchObject({ group: 'Tickets' })
  })

  it('is what stands in no group where each of those is of steps, which count nobody', () => {
    const ledger = open('visits')
    const steps = { name: 'A ticket', means: 'How far people get.', holds: ['Day tickets'] }
    const groups = [{ ...steps, inOrder: true }]
    ledger.takeNames(JSON.stringify({ ...NAMES, groups }))

    expect(ledger.pulse().vital.counts).toMatchObject({ group: 'Everything else' })
  })

  it.each([
    ['2026-11-01T00:00', [0, 0]],
    ['2026-11-02T00:00', [0]],
  ])('is its repositories, which are told by the month, since %s', (began, each) => {
    expect(open('repositories', began).pulse().vital).toEqual({
      counts: 'repositories',
      each,
      lately: null,
    })
  })

  it('is not known of a month that had more repositories than can be told apart', () => {
    const { tell, pulse } = open('repositories', '2026-11-20T00:00')
    for (let number = 1; number <= 512; number += 1)
      tell('2026-12-26T09:00', {
        place: 'machine',
        by: 'pipeline',
        runs: 1,
        repository: { number, way: 'action' },
      })

    expect(pulse().vital.each).toEqual([null])
  })

  it('is what the first group of its makers counts, where nobody is counted by name', () => {
    const { sells, tell, pulse } = counter()
    sells('2026-12-24T12:00', 7)
    sells('2026-12-25T09:00', 30)
    sells('2026-12-25T18:00', 12)
    sells('2026-12-26T09:00', 40)
    tell('2026-12-26T09:00', { events: [givenBack] })

    expect(pulse().vital).toEqual({
      counts: { group: 'Tickets', called: ['ticket', 'tickets'] },
      more: null,
      each: until(7, 42, 40),
      lately: { now: 52, before: 37, isWorkedOut: false },
    })
  })

  it('is what the last 24 hours brought, also as a day changes', () => {
    const { sells, pulse } = counter()
    sells('2026-12-24T09:59', 100)
    sells('2026-12-24T10:00', 50)
    sells('2026-12-25T09:59', 30)
    sells('2026-12-25T10:00', 4)
    sells('2026-12-25T23:59', 8)

    const lately = (moment: string) => pulse(at(moment)).vital.lately
    expect(lately('2026-12-25T23:59')).toMatchObject({ now: 42, before: 150 })
    expect(lately('2026-12-26T00:00')).toMatchObject({ now: 42, before: 150 })
    expect(lately('2026-12-26T09:59')).toMatchObject({ now: 12, before: 80 })
    expect(lately('2026-12-26T10:00')).toMatchObject({ now: 8, before: 34 })
    expect(lately('2026-12-26T11:00')).toMatchObject({ now: 8, before: 34 })
  })

  it('is by the hour what the columns under it come to, and nothing of who came', () => {
    const { sells, pulse } = counter()
    sells('2026-12-25T09:59', 30)
    sells('2026-12-25T10:00', 4)
    sells('2026-12-25T23:59', 8)
    sells('2026-12-26T00:10', 5)
    sells('2026-12-26T00:50', 1)

    for (const moment of ['2026-12-25T23:59', '2026-12-26T00:59', '2026-12-26T10:00']) {
      const { did, vital } = pulse(at(moment))
      expect(did?.reduce((sum, count) => sum + count, 0)).toBe(vital.lately?.now)
    }
    expect(ago(pulse(at('2026-12-26T09:00')).did ?? [])).toEqual({ 23: 4, 10: 8, 9: 6 })
    expect(open('visits').pulse().did).toBeNull()
  })

  it('has nothing beside it until the 24 hours before those were seen whole', () => {
    const { sells, pulse } = counter('2026-12-25T08:00')
    sells('2026-12-25T09:00', 30)
    sells('2026-12-26T09:00', 4)

    expect(pulse().vital).toMatchObject({ each: [4], lately: { now: 4, before: null } })
    expect(pulse(at('2026-12-27T00:00')).vital).toMatchObject({
      each: [4, 0],
      lately: { now: 4, before: null },
    })
    expect(pulse(at('2026-12-28T10:00')).vital).toMatchObject({
      each: [4, 0, 0],
      lately: { now: 0, before: 0 },
    })
  })

  it('says on how many days it came at about the time of the last one, and nothing where it came more often', () => {
    const { sells, tell, pulse } = counter()
    const onTime = () => pulse().vital.onTime
    expect(onTime()).toBe(0)

    // Of a test and of any other time nobody learns when the next one is due.
    tell('2026-12-20T23:00', { place: 'server', by: 'test', events: [{ event: sold, times: 1 }] })
    sells('2026-12-21T12:00', 1)
    sells('2026-12-22T22:00', 1)
    expect(onTime()).toBe(1)
    sells('2026-12-24T00:00', 1)
    sells('2026-12-25T23:00', 1)
    expect(onTime()).toBe(3)

    sells('2026-12-26T09:00', 1)
    expect(onTime()).toBeUndefined()
  })
})

/** The hours in which something is, by how long ago they were. */
const ago = (counts: readonly number[]) =>
  Object.fromEntries(
    counts.flatMap((count, hour) => (count === 0 ? [] : [[counts.length - 1 - hour, count]])),
  )

// docs/specs/006-counting/pulse.md, "The beat"
describe('the last 24 hours of a project', () => {
  it('begin 23 hours before the running one, also as a day changes', () => {
    const { visit, pulse } = open('visits')
    visit('2026-12-25T00:59', 9)
    visit('2026-12-25T01:00', 4)
    visit('2026-12-25T23:59', 3)

    const { from, ran } = pulse(at('2026-12-26T00:00'))
    expect(from).toBe(at('2026-12-25T01:00'))
    expect(ran).toHaveLength(24)
    expect(ago(ran)).toEqual({ 23: 4, 1: 3 })
    expect(ago(pulse(at('2026-12-26T00:59')).ran)).toEqual({ 23: 4, 1: 3 })
    expect(ago(pulse(at('2026-12-26T01:00')).ran)).toEqual({ 2: 3 })
  })

  it('count every place, every version and everybody who is no test', () => {
    const { visit, pulse } = open('visits')
    visit('2026-12-26T09:10', 2)
    visit('2026-12-26T09:50', 1)
    visit('2026-12-26T09:20', 4, { version: '1.0.1', by: 'agent' })
    visit('2026-12-26T09:20', 8, { place: 'server', by: 'pipeline' })
    visit('2026-12-26T09:20', 9, { place: 'server', by: 'test' })

    expect(ago(pulse().ran)).toEqual({ 1: 15 })
  })

  it('have the errors of what is repaired by now apart from those', () => {
    const { visit, fails, decide, act, pulse } = open('visits')
    visit('2026-12-26T07:00')
    fails('2026-12-26T07:00')
    fails('2026-12-26T08:00', '/timetable')
    decide(1, 'repair', at('2026-12-26T08:10'))
    act(1, { does: 'take', agent: 'mender-1' }, at('2026-12-26T08:10'))
    expect(ago(pulse().errors)).toEqual({ 3: 1, 2: 1 })

    act(1, { does: 'done', agent: 'mender-1', version: '1.0.1' }, at('2026-12-26T09:00'))
    expect(ago(pulse().errors)).toEqual({ 2: 1 })
    expect(ago(pulse().mended)).toEqual({ 3: 1 })
  })

  it('have the errors that somebody is to repair, and none that are only counted', () => {
    const { fails, decide, visit, pulse } = open('visits')
    visit('2026-12-20T09:00')
    fails('2026-12-20T09:00')
    fails('2026-12-25T15:00')
    fails('2026-12-26T09:00')
    fails('2026-12-26T09:30')
    fails('2026-12-26T09:30', '/timetable')
    fails('2026-12-26T09:30', '/', 'not your file: [file]')

    expect(ago(pulse().errors)).toEqual({ 19: 1, 1: 3 })

    decide(1, 'only count', now)
    expect(ago(pulse().errors)).toEqual({ 1: 1 })
  })
})

// docs/specs/006-counting/pulse.md, "What it costs"
describe('what it costs to ask for it', () => {
  it('is the last days alone, however long a project is there', () => {
    const plans = plansOf((sql) => {
      counter(undefined, sql).pulse()
    })

    expect(plans).toContainEqual(expect.stringMatching(/^SEARCH runs USING PRIMARY KEY .*began>/))
    expect(plans).toContain('SEARCH errors USING INDEX errors_by_age (began>?)')
    expect(plans.filter((plan) => /^SCAN (?:runs|events|earlier)\b/.test(plan))).toEqual([])
  })

  it('is the events that it tells of, and not all that a project could tell', () => {
    const sql = memory()
    const { sells } = counter(undefined, sql)
    sells('2026-12-26T09:00', 3)
    const about = onlyRow(sql.run('SELECT vocabulary FROM about'))
    const vocabulary = Vocabulary.again(Column.text(about, 'vocabulary'))
    const names = NamesOfEvents.in(sql, vocabulary.events, [])
    const events = new Proxy(vocabulary.events, {
      ownKeys: () => {
        throw new Error('it went through the vocabulary')
      },
    })
    const pulse = Pulse.in(sql, { ...vocabulary, events }, Users.in(sql, 0), names, () => null)

    expect(pulse.of(now, () => 'open').vital.lately?.now).toBe(3)
  })
})

const bad = (events: readonly (readonly string[])[], name: string) => ({
  events,
  name,
  means: 'It should not be.',
  more: 'bad',
})

/** A project that counts its tickets, and calls these things as well. */
const called = (...names: object[]) => {
  const ledger = open('visits')
  ledger.takeNames(
    JSON.stringify({
      names: [{ events: [sold], name: 'Day tickets', means: 'Somebody bought one.' }, ...names],
      groups: [
        { name: 'Tickets', means: 'Sold.', holds: ['Day tickets'], called: ['ticket', 'tickets'] },
      ],
      timings: [
        {
          name: 'A wait',
          means: 'How long somebody waited.',
          unit: 'ms',
          ranges: [
            { events: [['wait', 'took', 'a minute']], upTo: 60_000 },
            { events: [['wait', 'took', 'longer']] },
          ],
          good: 1000,
          poor: 9000,
        },
      ],
    }),
  )
  const came = (moment: string, event: readonly string[], times: number) =>
    ledger.tell(moment, { place: 'server', events: [{ event, times }] })
  return { ...ledger, came }
}

// docs/specs/006-counting/pulse.md, "What its makers call bad"
describe('what came most of what its makers call bad', () => {
  const lost = ['trip', 'lost']
  it('is nothing where nothing is called bad, or nothing of it came', () => {
    expect(counter().pulse().bad).toBeNull()
    expect(called(bad([givenBack], 'Tickets given back')).pulse().bad).toBeNull()
  })

  it('is of the last 24 hours, and first of the kind that the project counts', () => {
    const { came, pulse } = called(
      bad([givenBack], 'Tickets given back'),
      bad([lost], 'Trips that were lost'),
    )
    came('2026-12-25T09:00', givenBack, 50)
    came('2026-12-25T18:00', givenBack, 9)
    came('2026-12-26T09:00', givenBack, 3)
    came('2026-12-26T09:00', sold, 120)
    came('2026-12-26T09:00', lost, 30)

    expect(pulse().bad).toEqual({
      name: 'Tickets given back',
      count: 12,
      event: givenBack,
      isOfVital: true,
      among: 10,
      day: Day.of(new Date('2026-12-25')),
      became: null,
    })
  })

  it('is what never got done, before what was only late', () => {
    const { came, pulse } = called(
      { ...bad([givenBack], 'Tickets that waited'), lasts: 'A wait' },
      bad([lost], 'Trips that were lost'),
    )
    came('2026-12-26T09:00', givenBack, 300)
    came('2026-12-26T09:00', lost, 9)
    expect(pulse().bad?.name).toBe('Tickets that waited')

    came('2026-12-26T09:00', lost, 1)
    expect(pulse().bad?.name).toBe('Trips that were lost')
  })

  it('has how many of them ended well after all, where its makers say what these did', () => {
    const became = { name: 'Day tickets', says: 'were sold again' }
    const { came, pulse } = called({ ...bad([givenBack], 'Tickets given back'), became })
    came('2026-12-25T09:00', sold, 20)
    came('2026-12-25T18:00', givenBack, 3)
    came('2026-12-25T18:00', sold, 1)
    came('2026-12-26T09:00', givenBack, 3)
    came('2026-12-26T09:00', sold, 4)

    expect(pulse().bad).toMatchObject({
      count: 6,
      day: Day.of(new Date('2026-12-26')),
      became: { count: 5, says: 'were sold again' },
    })
  })

  it('is any other where nothing of that kind came, and never how long something took', () => {
    const { came, pulse } = called(bad([lost], 'Trips that were lost'))
    came('2026-12-26T09:00', lost, 30)

    expect(pulse().bad).toMatchObject({ name: 'Trips that were lost', count: 30, isOfVital: false })
  })

  it('is the more frequent one of two that harm alike', () => {
    const { came, pulse } = called(
      bad([['refund', 'paid']], 'Refunds'),
      bad([lost], 'Trips that were lost'),
    )
    came('2026-12-26T09:00', ['refund', 'paid', 'late'], 20)
    came('2026-12-26T09:00', lost, 30)

    expect(pulse().bad).toMatchObject({ name: 'Trips that were lost', among: 101 })
  })

  it('is one type of a name where most of it was that', () => {
    const { came, pulse } = called(
      bad([['refund', 'paid']], 'Refunds'),
      bad([['refund', 'paid', 'late']], 'Refunds for a tram that was late'),
    )
    came('2026-12-26T09:00', ['refund', 'paid', 'late'], 9)
    came('2026-12-26T09:00', ['refund', 'paid', 'lost'], 1)
    expect(pulse().bad).toMatchObject({ name: 'Refunds for a tram that was late', count: 9 })

    came('2026-12-26T09:10', ['refund', 'paid', 'lost'], 8)
    expect(pulse().bad).toMatchObject({ name: 'Refunds', count: 18, event: null })
  })

  it('keeps its name where nobody named the type of which most of it was', () => {
    const { came, pulse } = called(bad([['refund', 'paid']], 'Refunds'))
    came('2026-12-26T09:00', ['refund', 'paid', 'late'], 9)

    expect(pulse().bad).toMatchObject({ name: 'Refunds', count: 9, event: null })
  })
})
