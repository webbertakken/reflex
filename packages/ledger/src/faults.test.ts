import type { Level } from '@reflex/lines'
import { describe, expect, it } from 'vitest'
import type { FaultChoice, FaultsAsked } from './faults.ts'
import { Ledger } from './ledger.ts'
import type { Chosen, LogQuestion, Stretches, WhichLine } from './logs.ts'
import { memory } from './memory.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const now = Date.parse('2026-12-26T10:00:00Z')
const lastDay: Stretches = { since: now - DAY + MINUTE, stretch: 15 * MINUTE, many: 96 }
const lastMonth: Stretches = { since: now - 30 * DAY + HOUR, stretch: 8 * HOUR, many: 90 }
const all: Chosen = { levels: [], from: [], notFrom: [] }
const listed: FaultsAsked = { words: null, order: 'last', withAll: false, most: 10 }
const everyLine: LogQuestion = {
  ...all,
  since: null,
  until: null,
  words: null,
  fields: [],
  olderThan: null,
  newerThan: null,
  most: 100,
}

type Sent = { readonly at?: number; readonly level?: Level; readonly from?: string }

const open = (sql = memory(), linesFor?: number) => {
  const ledger = Ledger.open(sql, { atHome: true, ...(linesFor && { linesFor }) })
  ledger.publish('{"users":"visits"}', 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  const { logs } = kept

  return {
    ...kept,
    send: (line: string, { at = now, level = 'error', from = 'api' }: Sent = {}, many = 1) => {
      logs.add(
        Array.from({ length: many }, () => ({ at, level, from, line })),
        now,
      )
    },
    faults: (asked: Partial<FaultsAsked> = {}, chosen: Partial<Chosen> = {}, at = now) =>
      logs.faults({ ...all, ...chosen }, lastDay, { ...listed, ...asked }, at),
    words: (asked: Partial<FaultsAsked> = {}, at = now) =>
      logs
        .faults(all, lastDay, { ...listed, ...asked }, at)
        .faults.map(({ words, state }) => `${words}: ${state}`),
    fault: (which: WhichLine = { is: 'latest' }, time = lastDay) => logs.fault(1, time, which, now),
    choose: (choice: FaultChoice, at = now) => logs.choose(1, choice, at),
  }
}

describe('a fault', () => {
  it('is one row for all that say the same, whatever wrote them and however grave they are', () => {
    const ledger = open()
    ledger.send('[berths] no room for 3 ships', { at: now - 5 * HOUR, level: 'warn' }, 2)
    ledger.send('[berths] no room for 12 ships', { at: now - HOUR, from: 'jobs' })
    ledger.send('all went well', { level: 'info' })

    const { faults, many } = ledger.faults()

    expect(many).toBe(1)
    expect(faults[0]).toMatchObject({
      number: 1,
      words: '[berths] no room for <num> ships',
      arose: 'berths',
      row: '[berths] no room for 12 ships',
      level: 'error',
      state: 'new',
      first: now - 5 * HOUR,
      last: now - HOUR,
      all: 3,
      times: 3,
      sources: [
        { name: 'api', came: 2 },
        { name: 'jobs', came: 1 },
      ],
      levels: { debug: 0, info: 0, warn: 2, error: 1 },
    })
    expect(faults[0]?.course).toHaveLength(24)
    expect(faults[0]?.course.filter((came) => came > 0)).toEqual([2, 1])
  })

  it('keeps what is newer when an older line comes later', () => {
    const ledger = open()
    ledger.send('no room for 12 ships', { at: now - HOUR })
    ledger.send('no room for 3 ships', { at: now - 2 * HOUR })

    expect(ledger.faults().faults[0]).toMatchObject({
      row: 'no room for 12 ships',
      first: now - 2 * HOUR,
      last: now - HOUR,
    })
  })

  it('is found by its words, by where it arose, by its level and by what wrote it', () => {
    const ledger = open()
    ledger.send('[berths] no room')
    ledger.send('tide is late', { level: 'warn', from: 'jobs' })
    const found = (...asked: Parameters<typeof ledger.faults>) =>
      ledger.faults(...asked).faults.map(({ words }) => words)

    expect(found({ words: 'NO ROOM' })).toEqual(['[berths] no room'])
    expect(found({ words: 'jobs' })).toEqual(['tide is late'])
    expect(found({}, { levels: ['warn'] })).toEqual(['tide is late'])
    expect(found({}, { from: ['api'] })).toEqual(['[berths] no room'])
    expect(found({}, { notFrom: ['api'] })).toEqual(['tide is late'])
    expect(found({}, { from: ['nobody'] })).toEqual([])
    expect(ledger.faults({}, { from: ['nobody'] })).toEqual({ faults: [], many: 0, errors: 0 })
  })

  it('stands in the order that is asked for, and those that are over the most are counted', () => {
    const ledger = open()
    ledger.send('often', { at: now - 3 * HOUR }, 3)
    ledger.send('last', { at: now - 5 * HOUR })
    ledger.send('last', { at: now })
    ledger.send('newest', { at: now - HOUR })
    const first = (order: FaultsAsked['order']) => ledger.words({ order })[0]

    expect(first('last')).toBe('last: new')
    expect(first('most')).toBe('often: new')
    expect(first('newest')).toBe('newest: new')
    expect(ledger.faults({ most: 1 })).toMatchObject({ faults: [{ words: 'last' }], many: 3 })
  })

  it('has the errors before the warnings in every order, and says how many of each differ', () => {
    const ledger = open()
    ledger.send('broken', { at: now - 5 * HOUR })
    ledger.send('late', { at: now, level: 'warn' }, 9)

    for (const order of ['last', 'most', 'newest'] as const) {
      expect(ledger.words({ order })).toEqual(['broken: new', 'late: new'])
    }
    expect(ledger.faults({ most: 1 })).toMatchObject({ many: 2, errors: 1 })
  })
})

describe('the state of a fault', () => {
  it('is new for a day, and ongoing after that', () => {
    const ledger = open()
    ledger.send('no room', { at: now - 23 * HOUR })

    expect(ledger.words()).toEqual(['no room: new'])
    expect(ledger.words({}, now + 2 * HOUR)).toEqual(['no room: ongoing'])
  })

  it('is resolved until it comes again', () => {
    const ledger = open()
    ledger.send('no room', { at: now - HOUR })
    expect(ledger.choose('resolve', now - MINUTE)).toMatchObject({ state: 'resolved' })
    expect(ledger.words()).toEqual([])
    expect(ledger.words({ withAll: true })).toEqual(['no room: resolved'])

    ledger.send('no room', { at: now - 2 * HOUR })
    expect(ledger.words()).toEqual([])

    ledger.send('no room')
    expect(ledger.words()).toEqual(['no room: came back'])
    expect(ledger.choose('resolve')).toMatchObject({ state: 'resolved' })
    expect(ledger.choose('unresolve')).toMatchObject({ state: 'new' })
  })

  it('is ignored for a day, or for 100 more lines', () => {
    const ledger = open()
    ledger.send('no room', { at: now - HOUR })
    ledger.choose('ignore')

    expect(ledger.words({ withAll: true })).toEqual(['no room: ignored'])
    expect(ledger.words({}, now + DAY)).toEqual(['no room: ongoing'])
    ledger.send('no room', {}, 99)
    expect(ledger.words()).toEqual([])
    ledger.send('no room')
    expect(ledger.words()).toEqual(['no room: new'])
  })

  it('is no longer ignored when somebody says so, or resolves it', () => {
    const ledger = open()
    ledger.send('no room')

    expect(ledger.choose('ignore')).toMatchObject({ state: 'ignored' })
    expect(ledger.choose('unignore')).toMatchObject({ state: 'new' })
    ledger.choose('ignore')
    expect(ledger.choose('resolve')).toMatchObject({ state: 'resolved' })
    expect(ledger.choose('unresolve')).toMatchObject({ state: 'new' })
  })

  it('changes by no choice that does not go with it', () => {
    const ledger = open()
    ledger.send('no room')

    expect(ledger.choose('unresolve')).toEqual({ refused: 'it is new, so nobody can unresolve it' })
    expect(ledger.choose('unignore')).toHaveProperty('refused')
    ledger.choose('resolve')
    expect(ledger.choose('ignore')).toHaveProperty('refused')
    expect(ledger.logs.choose(7, 'resolve', now)).toBeNull()
  })
})

describe('one fault', () => {
  it('shows its lines one at a time, and how they divide', () => {
    const ledger = open()
    ledger.send('no room for 1', { at: now - 2 * DAY })
    ledger.send('[berths] other')
    ledger.send('no room for 2', { at: now - 2 * HOUR, level: 'warn', from: 'jobs' })
    ledger.send('no room for 3', { at: now - HOUR })

    const latest = ledger.fault()
    expect(latest).toMatchObject({
      fault: { times: 2, all: 3, sources: [{ came: 1 }, { came: 1 }] },
      line: { line: 'no room for 3', fault: 1 },
      nth: 3,
      kept: 3,
      parts: [{ name: null, came: 2 }],
      partsOf: 2,
    })
    const number = latest?.line?.number ?? 0
    const before = ledger.fault({ is: 'before', number })
    expect(before).toMatchObject({ line: { line: 'no room for 2', from: 'jobs' }, nth: 2 })
    expect(ledger.fault({ is: 'first' })).toMatchObject({ line: { line: 'no room for 1' }, nth: 1 })
    expect(ledger.fault({ is: 'after', number: before?.line?.number ?? 0 })).toMatchObject({
      nth: 3,
    })
    expect(ledger.fault({ is: 'this', number })).toMatchObject({ nth: 3 })
    expect(ledger.fault({ is: 'after', number })).toMatchObject({ line: null, nth: 0, kept: 3 })
    expect(ledger.fault({ is: 'latest' }, lastMonth)?.fault.times).toBe(3)
  })

  it('has how often it came in each stretch of the time, and in a list in 24 points', () => {
    const ledger = open()
    ledger.send('no room', { at: now - HOUR })
    ledger.send('no room', { at: now - HOUR })

    const { course = [] } = ledger.fault()?.fault ?? {}
    expect(course).toHaveLength(lastDay.many)
    expect(course[Math.floor((now - HOUR - lastDay.since) / lastDay.stretch)]).toBe(2)
    expect(ledger.faults().faults[0]?.course).toHaveLength(24)
  })

  it('shows no line of another one, and is not there without a line', () => {
    const ledger = open()
    expect(ledger.fault()).toBeNull()

    ledger.send('no room')
    ledger.send('other')
    const other = ledger.logs.find({ ...everyLine, words: 'other' }).lines[0]?.number ?? 0
    expect(ledger.fault({ is: 'this', number: other })).toMatchObject({ line: null, nth: 0 })
    expect(ledger.fault({ is: 'this', number: 7 })).toMatchObject({ line: null })
  })

  it('says how often it came in the time that is asked for, which may be never', () => {
    const ledger = open()
    ledger.send('no room')
    const before = { ...lastDay, since: now - 5 * DAY }

    expect(ledger.fault({ is: 'latest' }, before)).toMatchObject({
      fault: { times: 0, all: 1, sources: [] },
      line: { line: 'no room' },
      partsOf: 0,
    })
  })

  it('counts its parts, the most first', () => {
    const ledger = open()
    // The words of a report are one row of it, whatever part wrote its first.
    for (const part of ['tides', 'berths', 'berths'])
      ledger.send(`[${part}] stopped\npanic: no room`)

    expect(ledger.fault()?.parts).toEqual([
      { name: 'berths', came: 2 },
      { name: 'tides', came: 1 },
    ])
  })

  it('arose in the code of the folder that its makers named', () => {
    const ledger = open()
    const stack = '\n  at moor (/code/src/berths.ts:4:1)'
    ledger.logs.sources.tell({ lasting: [], folders: ['/code'], editor: 'zed' })
    ledger.send(`[berths] no room${stack}`)

    expect(ledger.fault()).toMatchObject({
      fault: { arose: 'berths.ts:4 in moor' },
      parts: [{ name: 'berths', came: 1 }],
    })
  })
})

describe('the page of one fault', () => {
  it('has all that stands around it, and the lines around the one it shows', () => {
    const ledger = open()
    ledger.logs.sources.tell({ lasting: [], folders: ['/srv/harbour'], editor: 'zed' })
    ledger.send('up', { level: 'info', at: now - HOUR })
    ledger.send('no room')
    const seen = (which: WhichLine = { is: 'latest' }, number = 1) =>
      ledger.logs.faultSeen(
        number,
        { time: lastDay, which, around: { isWide: false, before: 5, after: 5 } },
        now,
      )

    expect(seen()).toMatchObject({
      fault: { words: 'no room', times: 1 },
      around: { lines: [{ line: 'up' }, { line: 'no room' }] },
      code: { folders: ['/srv/harbour'], editor: 'zed', around: [] },
    })
    expect(seen({ is: 'this', number: 7 })?.around).toBeNull()
    expect(seen({ is: 'latest' }, 2)).toBeNull()
  })
})

describe('a page of lines', () => {
  it('has the lines, with all that stands around them', () => {
    const ledger = open()
    ledger.send('no room')
    ledger.send('up', { level: 'info' })
    const errors: Chosen = { ...all, levels: ['error'] }

    expect(
      ledger.logs.lines(errors, lastDay, { ...everyLine, levels: ['error'] }, now),
    ).toMatchObject({
      counted: { levels: { error: 1, info: 1 }, open: 1 },
      page: { lines: [{ line: 'no room' }], olderThan: null },
    })
  })

  it('leads to the page of one, which has its fault where it is of one', () => {
    const ledger = open()
    ledger.logs.sources.tell({ lasting: [], folders: ['/srv/harbour'], editor: 'zed' })
    ledger.send('no room')
    ledger.send('up', { level: 'info' })
    const [grave, up] = ledger.logs.find(everyLine).lines
    const seen = (number = 0) =>
      ledger.logs.lineSeen(number, { isWide: true, before: 1, after: 1 }, now)

    expect(seen(grave?.number)).toMatchObject({
      line: { line: 'no room' },
      fault: { number: 1, words: 'no room', state: 'new', problem: null, all: 1 },
      around: { lines: [{ line: 'no room' }, { line: 'up' }] },
      code: { folders: ['/srv/harbour'], editor: 'zed', around: [] },
    })
    expect(seen(up?.number)).toMatchObject({ fault: null })
    expect(seen(7)).toBeNull()
  })
})

describe('the lines around one', () => {
  it('are of the same source, or of all', () => {
    const ledger = open()
    for (const [nth, from] of ['api', 'jobs', 'api', 'api', 'jobs', 'api'].entries()) {
      ledger.send(`line ${nth}`, { at: now - DAY + nth * 1000, level: 'info', from })
    }
    const number = ledger.logs.find({ ...everyLine, words: 'line 3' }).lines[0]?.number ?? 0
    const around = (isWide: boolean) =>
      ledger.logs.around(number, { isWide, before: 1, after: 2 })?.lines.map(({ line }) => line)

    expect(around(false)).toEqual(['line 2', 'line 3', 'line 5'])
    expect(around(true)).toEqual(['line 2', 'line 3', 'line 4', 'line 5'])
    expect(ledger.logs.around(7, { isWide: true, before: 1, after: 1 })).toBeNull()
    expect(ledger.logs.one(number)).toMatchObject({ line: 'line 3', fault: null })
    expect(ledger.logs.one(number + 1)).toBeNull()
  })
})

describe('what stands around the list', () => {
  it('is counted without a line, each by all other choices', () => {
    const ledger = open()
    ledger.logs.sources.tell({ lasting: ['web'], folders: [], editor: 'zed' })
    ledger.send('no room', { at: now - 30 * MINUTE }, 2)
    ledger.send('up', { level: 'info', from: 'jobs' }, 5)
    ledger.send('low', { level: 'warn', from: 'web' })
    ledger.send('older', { at: now - 3 * DAY, from: 'gone' })

    const counted = ledger.logs.counted({ ...all, levels: ['error', 'warn'] }, lastDay, now)

    expect(counted.levels).toEqual({ debug: 0, info: 5, warn: 1, error: 2 })
    expect(counted.sources).toEqual([
      { name: 'web', isLasting: true, came: 1 },
      { name: 'api', isLasting: false, came: 2 },
    ])
    expect(counted.strip).toHaveLength(96)
    expect(counted.strip.at(-1)).toEqual({ debug: 0, info: 0, warn: 1, error: 0 })
    expect(counted.strip.filter(({ error }) => error > 0)).toHaveLength(1)
    expect(counted.open).toBe(2)
    expect(counted.lastLine).toBe(now)
    expect(counted.notKept).toEqual([])
    const ofJobs = ledger.logs.counted({ ...all, from: ['jobs'] }, lastMonth, now)
    expect(ofJobs.levels).toEqual({ debug: 0, info: 5, warn: 0, error: 0 })
    expect(ofJobs.sources).toHaveLength(4)
  })

  it('is empty before anything came', () => {
    expect(open().logs.counted(all, lastDay, now)).toMatchObject({ lastLine: null, sources: [] })
  })
})

describe('lines', () => {
  it('are found by what their fields and parts say, and by what they do not', () => {
    const ledger = open()
    ledger.send('[berths] moored {"ship":"Ada","berth":7,"dry":true}', { level: 'info' })
    ledger.send('[tides] moored {"ship":"Bob Ltd/2","berth":8}', { level: 'info' })
    ledger.send('low', { level: 'info', from: 'jobs' })
    const found = (name: string, value: string, isLeftOut = false) =>
      ledger.logs
        .find({ ...everyLine, fields: [{ name, value, isLeftOut }] })
        .lines.map(({ line }) => line.slice(0, 7))

    expect(found('ship', 'Ada')).toEqual(['[berths'])
    expect(found('ship', 'Bob Ltd/2')).toEqual(['[tides]'])
    expect(found('berth', '7')).toEqual(['[berths'])
    expect(found('dry', 'true')).toEqual(['[berths'])
    expect(found('ship', 'Ada', true)).toEqual(['[tides]', 'low'])
    expect(found('part', 'berths')).toEqual(['[berths'])
    expect(found('part', 'berths', true)).toEqual(['[tides]', 'low'])
    expect(found('sh"ip', 'Ada')).toEqual(['[berths'])
    expect(found('berth', '9')).toEqual([])
    const chosen = { from: ['api', 'jobs'], notFrom: ['jobs'] }
    expect(ledger.logs.find({ ...everyLine, ...chosen }).lines).toHaveLength(2)
    expect(ledger.logs.find({ ...everyLine, levels: ['debug', 'info'] }).lines).toHaveLength(3)
  })

  it('are found by several sources and levels as by one', () => {
    const ledger = open()
    for (const level of ['error', 'debug', 'info', 'warn'] as const) {
      for (const from of ['api', 'web', 'jobs']) ledger.send(`${level} ${from}`, { level, from })
    }
    const found = (asked: Partial<LogQuestion>) =>
      ledger.logs.find({ ...everyLine, ...asked }).lines.map(({ line }) => line)

    expect(found({ levels: ['debug', 'error'], from: ['web', 'api'] })).toEqual([
      'error api',
      'error web',
      'debug api',
      'debug web',
    ])
    expect(found({ levels: ['warn', 'debug'], from: ['web', 'api'], words: 'api' })).toEqual([
      'debug api',
      'warn api',
    ])
    expect(found({ from: ['web', 'api'], most: 2 })).toEqual(['warn api', 'warn web'])
  })

  it('follow after one as well, the oldest first', () => {
    const ledger = open()
    for (let nth = 1; nth <= 4; nth++) ledger.send(`line ${nth}`, { at: now - DAY * (4 - nth) })
    const newerThan = ledger.logs.find({ ...everyLine, words: 'line 1' }).lines[0]?.number ?? 0
    const page = ledger.logs.find({ ...everyLine, newerThan, most: 2 })

    expect(page.lines.map(({ line }) => line)).toEqual(['line 2', 'line 3'])
    expect(page.olderThan).toBeNull()
  })

  it('are never later than now, and never older than what is kept', () => {
    const ledger = open()
    ledger.send('early', { at: now + HOUR })
    ledger.send('late', { at: now - 40 * DAY })

    expect(ledger.logs.find(everyLine).lines).toMatchObject([{ line: 'early', at: now }])
  })

  it('are left out over the most of a day, but for the last tenth for what is grave', () => {
    const ledger = open()
    const info = { level: 'info' } as const
    for (let nth = 0; nth < 18; nth++) ledger.send('up', info, 10_000)
    ledger.send('up', info, 5)
    ledger.send('no room', {}, 2)

    expect(ledger.logs.counted(all, lastDay, now)).toMatchObject({
      levels: { info: 180_005, error: 2 },
      notKept: [{ day: now - (now % DAY), from: 'api', lines: 5 }],
    })
    expect(ledger.logs.find({ ...everyLine, levels: ['error'] }).lines).toHaveLength(2)
  })

  it('go with their counts, their faults and their sources', () => {
    const ledger = open(memory(), 60 * DAY)
    const old = { at: now - 50 * DAY }
    ledger.send('no room', { ...old, from: 'gone' })
    ledger.send('other')
    expect(ledger.sweep(now)).toBe(now - (now % DAY) + 10 * DAY)
    expect(ledger.logs.oldest()).not.toBeNull()

    const later = now + 11 * DAY
    ledger.sweep(later)
    expect(ledger.logs.fault(1, lastDay, { is: 'latest' }, later)).toBeNull()
    expect(ledger.logs.fault(2, lastDay, { is: 'latest' }, later)).not.toBeNull()
    ledger.send('no room')
    expect(ledger.words()).toContain('no room: new')
    expect(ledger.logs.fault(3, lastDay, { is: 'latest' }, later)).not.toBeNull()
  })

  it('make room a day at a time, and the last day stays', () => {
    const ledger = open()
    ledger.send('older', { at: now - 2 * DAY })
    ledger.send('newer')

    expect(ledger.logs.giveUpOldest()).toBe(now - (now % DAY) - 2 * DAY)
    expect(ledger.logs.giveUpOldest()).toBeNull()
    expect(ledger.logs.find(everyLine).lines).toHaveLength(1)
    expect(open().logs.giveUpOldest()).toBeNull()
  })

  it('are counted once for each batch, however often that comes', () => {
    const { take, logs } = open()
    const about = { place: 'server', version: '1.0.4', by: 'person' }
    const send = (of: string, number: number) => {
      const line = { at: now, level: 'info', from: 'api', line: `${of} ${number}` }
      return take(JSON.stringify({ ...about, logs: [line], batch: { of, number } }), now)
    }

    const sent = [
      send('desk', 1),
      send('desk', 1),
      send('desk', 2),
      send('desk', 1),
      send('lap', 1),
    ]
    expect(sent.every((answer) => 'counted' in answer)).toBe(true)
    expect(logs.find(everyLine).lines.map(({ line }) => line)).toEqual([
      'desk 1',
      'desk 2',
      'lap 1',
    ])
  })
})
