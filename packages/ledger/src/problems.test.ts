import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Problems } from './problems.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)

const lost = { words: "can't load [file]", owner: 'project', repair: 'a file that is gone' }

const vocabulary = {
  users: 'visitors',
  steps: ['/timetable', 'pull'],
  platforms: ['safari', 'ubuntu'],
  sentences: [lost, { words: 'file not found: [file]', owner: 'user' }],
}

const visit = { place: 'browser', version: '4.8.1', by: 'person' }
const gone = { step: '/timetable', words: "can't load [file]" }

const open = (sql = memory()) => {
  const ledger = Ledger.open(sql, { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  return {
    ...kept,
    tell: (message: object, moment: string) => {
      expect(kept.take(JSON.stringify({ ...visit, ...message }), at(moment))).toMatchObject({
        counted: true,
      })
    },
  }
}

/** How a problem fared in each version, as `errors/runs`. */
const fared = (ledger: ReturnType<typeof open>, number: number) =>
  ledger.problem(number)?.versions.map(({ version, errors, runs }) => ({
    [version.name]: `${errors}/${runs}`,
  }))

const lately = (ledger: ReturnType<typeof open>, moment: string) =>
  ledger.happenedThere(at(moment)).errors

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('the errors of the last days', () => {
  it('are counted by the day, of all problems and versions together', () => {
    const ledger = open()
    ledger.tell({ errors: [gone, { ...gone, step: 'pull' }] }, '2026-12-22T10:00')
    ledger.tell({ errors: [gone] }, '2026-12-28T09:59')
    ledger.tell({ errors: [gone], version: '4.8.2' }, '2026-12-28T10:00')
    ledger.tell({ errors: [{ ...gone, step: 'pull' }] }, '2026-12-28T11:30')
    ledger.tell({ errors: [gone] }, '2026-12-29T08:00')
    ledger.tell({ errors: [gone] }, '2026-12-29T11:10')
    const { days, untilHour, hours } = lately(ledger, '2026-12-29T11:20')

    expect(days.slice(-8)).toEqual([2, 0, 0, 0, 0, 0, 3, 2])
    expect(days.slice(0, -8).every((count) => count === 0)).toBe(true)
    expect(untilHour).toEqual({ 0: 1, 1: 2, 7: 2, 30: 0 })
    expect(hours.flatMap((count, nth) => (count > 0 ? [[nth, count]] : []))).toEqual([
      [22, 1],
      [23, 1],
      [24, 1],
      [45, 1],
      [48, 1],
    ])
    expect(lately(ledger, '2026-12-30T00:10').untilHour).toEqual({ 0: 0, 1: 0, 7: 0, 30: 0 })
  })

  it('are told of each problem as well, with the pages on which it was met and whether it is repaired', () => {
    const ledger = open()
    ledger.tell({ errors: [gone] }, '2026-12-28T10:00')
    ledger.tell({ errors: [gone, { ...gone, step: 'pull' }] }, '2026-12-29T10:00')
    // Errors of long ago are of no day any more.
    expect(ledger.happenedThere(at('2027-04-01T10:00')).erred).toEqual([])
    const { erred, errors } = ledger.happenedThere(at('2026-12-29T11:20'))

    expect(
      erred.map(({ number, step, open: its, pages }) => [number, step, its?.errors, pages]),
    ).toEqual([
      [1, gone.step, 2, []],
      [2, 'pull', 1, []],
    ])
    expect(erred[0]?.came.days.slice(-2)).toEqual([1, 1])
    expect(errors.days.slice(-2)).toEqual([1, 2])
  })

  it('are of no open problem any more once that has its repair', () => {
    const ledger = open()
    ledger.tell({ errors: [gone] }, '2026-12-29T10:00')
    ledger.decide(1, 'repair', at('2026-12-29T10:10'))
    ledger.act(1, { does: 'take', agent: 'mender-1' }, at('2026-12-29T10:20'))
    ledger.act(1, { does: 'done', agent: 'mender-1', version: '4.8.3' }, at('2026-12-29T10:30'))

    expect(ledger.happenedThere(at('2026-12-29T11:20')).erred).toMatchObject([{ open: null }])
  })

  it('are never those that are only counted, for their user or because somebody chose so', () => {
    const ledger = open()
    const theirs = { step: 'pull', words: 'file not found: [file]' }
    ledger.tell({ errors: [gone, theirs] }, '2026-12-28T10:00')
    ledger.tell({ errors: [{ step: 'pull' }] }, '2026-12-28T10:00')
    ledger.decide(3, 'only count', at('2026-12-28T11:00'))
    const { errors, problems } = ledger.happenedThere(at('2026-12-29T12:00'))

    expect(errors.days.slice(-2)).toEqual([1, 0])
    expect(problems.map(({ number }) => number)).toEqual([1])
  })

  it('are never those of which nobody knows the day any more', () => {
    const ledger = open()
    ledger.tell({ errors: [gone] }, '2026-11-20T10:00')
    ledger.tell({ errors: [gone] }, '2026-12-29T10:00')
    ledger.sweep(at('2026-12-29T10:30'))

    expect(lately(ledger, '2026-12-29T12:00').days.reduce((sum, one) => sum + one, 0)).toBe(1)
  })

  it('come with the problems that began then, the first one first', () => {
    const ledger = open()
    ledger.tell({ errors: [gone] }, '2026-10-20T10:00')
    ledger.tell({ errors: [{ step: 'pull' }] }, '2026-12-20T10:00')
    ledger.tell({ errors: [{ ...gone, step: 'pull' }] }, '2026-12-21T10:00')

    expect(ledger.happenedThere(at('2026-12-29T12:00')).problems).toEqual([
      {
        number: 2,
        place: 'browser',
        step: 'pull',
        called: null,
        harm: null,
        file: null,
        sentence: null,
        first: at('2026-12-20T10:00'),
      },
      {
        number: 3,
        place: 'browser',
        step: 'pull',
        called: null,
        harm: null,
        file: null,
        sentence: lost,
        first: at('2026-12-21T10:00'),
      },
    ])
  })
})

// problems.md, "One problem"
describe('one problem', () => {
  it('is made of the errors that say the same in the same step and place', () => {
    const ledger = open()
    ledger.tell({ errors: [gone] }, '2026-12-26T10:00')
    ledger.tell({ errors: [gone] }, '2026-12-26T10:05')

    expect(ledger.problem(1)).toMatchObject({
      number: 1,
      place: 'browser',
      step: '/timetable',
      sentence: lost,
      first: at('2026-12-26T10:00'),
      errors: 2,
    })
    expect(ledger.problem(2)).toBeNull()
  })

  it('is another one in another step or place, or with other words', () => {
    const ledger = open()
    ledger.tell({ errors: [gone, { ...gone, step: 'pull' }] }, '2026-12-26T10:00')
    ledger.tell({ errors: [{ step: '/timetable' }] }, '2026-12-26T10:00')
    ledger.tell({ place: 'machine', errors: [gone] }, '2026-12-26T10:00')
    const each = [1, 2, 3, 4].map((number) => ledger.problem(number))

    expect(each.map((problem) => [problem?.place, problem?.step, problem?.sentence])).toEqual([
      ['browser', '/timetable', lost],
      ['browser', 'pull', lost],
      ['browser', '/timetable', null],
      ['machine', '/timetable', lost],
    ])
  })

  // problems.md, "Proven": a run tells the same problem once.
  it('has one error of a message that tells it twice, for that is one run', () => {
    const ledger = open()
    ledger.tell({ runs: 1, errors: [gone, gone] }, '2026-12-26T10:00')
    ledger.tell({ place: 'machine', runs: 1, errors: [gone, gone] }, '2026-12-26T10:00')

    expect(ledger.problem(1)?.errors).toBe(1)
    expect(ledger.problem(2)?.errors).toBe(1)
  })

  it('has every error that a server tells, for each is of a request of its own', () => {
    const ledger = open()
    ledger.tell({ place: 'server', runs: 300, errors: [gone, gone, gone] }, '2026-12-26T10:00')

    expect(ledger.problem(1)?.errors).toBe(3)
  })

  it('has as many errors as a server says that came', () => {
    const ledger = open()
    const on = { ubuntu: '26.04' }
    ledger.tell(
      { place: 'server', runs: 300, errors: [{ ...gone, on, times: 40 }] },
      '2026-12-26T10:00',
    )
    ledger.tell({ place: 'server', errors: [{ ...gone, on }] }, '2026-12-26T10:01')

    expect(ledger.problem(1)?.errors).toBe(41)
    expect(ledger.problem(1)?.ranOn).toEqual([{ platform: 'ubuntu', version: '26.04', errors: 41 }])
  })

  it('is not told for longer by a version that only a test ran', () => {
    const ledger = open()
    const server = { place: 'server', runs: 9 }
    ledger.tell({ ...server, errors: [gone] }, '2026-12-26T10:00')
    ledger.tell({ ...server, version: '4.8.2', by: 'test' }, '2026-12-26T11:00')
    const told = () => ledger.problem(1)?.versions.map((one) => one.told?.to)
    expect(told()).toEqual([at('2026-12-26T10:00'), undefined])

    ledger.tell({ ...server, version: '4.8.2' }, '2026-12-26T12:00')
    expect(told()).toEqual([at('2026-12-26T10:00'), at('2026-12-26T12:00')])
  })

  it('is never made by a test, which breaks things on purpose', () => {
    const ledger = open()
    ledger.tell({ by: 'test', runs: 1, errors: [gone] }, '2026-12-26T10:00')

    expect(ledger.problem(1)).toBeNull()
  })

  it('keeps its words long after they left the vocabulary', () => {
    const sql = memory()
    const ledger = Ledger.open(sql, { atHome: false })
    ledger.publish(JSON.stringify(vocabulary), 0)
    ledger.kept()?.take(JSON.stringify({ ...visit, errors: [gone] }), at('2026-12-26T10:00'))
    ledger.publish(JSON.stringify({ users: 'visitors' }), at('2026-12-26T11:00'))
    expect(ledger.kept()?.problem(1)?.sentence).toEqual(lost)
    ledger.kept()?.sweep(at('2027-01-25T11:00'))

    const again = Ledger.open(sql, { atHome: false }).kept()
    expect(again?.problem(1)?.sentence).toEqual({
      words: "can't load [file]",
      owner: 'project',
    })
  })
})

// problems.md, "Proven": it counts runs and errors from the problem's first error on.
describe('how a problem fares in each version', () => {
  it('is counted from its first error on, to the minute', () => {
    const ledger = open()
    ledger.tell({ runs: 1 }, '2026-12-26T09:10')
    ledger.tell({ runs: 1 }, '2026-12-26T10:10')
    ledger.tell({ runs: 1, errors: [gone] }, '2026-12-26T10:20')
    ledger.tell({ runs: 1 }, '2026-12-26T10:30')
    ledger.tell({ runs: 1, errors: [gone] }, '2026-12-26T12:00')
    ledger.tell({ runs: 1 }, '2026-12-27T12:00')

    expect(fared(ledger, 1)).toEqual([{ '4.8.1': '2/4' }])
  })

  it('is counted for each problem by itself', () => {
    const ledger = open()
    ledger.tell({ runs: 1, errors: [gone] }, '2026-12-26T10:20')
    ledger.tell({ runs: 1 }, '2026-12-26T10:21')
    ledger.tell({ runs: 1, errors: [{ step: 'pull' }] }, '2026-12-26T10:22')
    ledger.tell({ runs: 1 }, '2026-12-26T10:23')

    expect(fared(ledger, 1)).toEqual([{ '4.8.1': '1/4' }])
    expect(fared(ledger, 2)).toEqual([{ '4.8.1': '1/2' }])
  })

  it('tells of every version that spoke since, in the order in which they came out', () => {
    const ledger = open()
    ledger.tell({ version: '4.7.0', runs: 1 }, '2026-12-26T09:00')
    ledger.tell({ version: '4.8.1', runs: 1, errors: [gone] }, '2026-12-26T10:20')
    ledger.tell({ version: '4.10.0', runs: 1 }, '2026-12-26T11:00')
    ledger.tell({ version: '4.8.1', runs: 1 }, '2026-12-26T11:01')
    ledger.tell({ version: '4.8.0', runs: 1, errors: [gone] }, '2026-12-26T11:02')

    expect(ledger.problem(1)?.versions).toEqual([
      {
        version: { name: '4.8.1', cameOut: at('2026-12-26T10:20') },
        errors: 1,
        runs: 2,
      },
      { version: { name: '4.10.0', cameOut: at('2026-12-26T11:00') }, errors: 0, runs: 1 },
      { version: { name: '4.8.0', cameOut: at('2026-12-26T11:02') }, errors: 1, runs: 1 },
    ])
  })

  it('leaves out the runs of another place, and those of a test', () => {
    const ledger = open()
    ledger.tell({ runs: 1, errors: [gone] }, '2026-12-26T10:20')
    ledger.tell({ place: 'server', runs: 500 }, '2026-12-26T10:21')
    ledger.tell({ by: 'test', runs: 1 }, '2026-12-26T10:22')
    ledger.tell({ by: 'agent', runs: 1 }, '2026-12-26T10:23')
    ledger.tell({ by: 'pipeline', runs: 1 }, '2026-12-26T10:24')

    expect(fared(ledger, 1)).toEqual([{ '4.8.1': '1/3' }])
  })
})

const on = (platforms: object) => ({ errors: [{ ...gone, on: platforms }] })

describe('what a problem ran on', () => {
  it('is counted for each platform and version of it, the most common first', () => {
    const ledger = open()
    ledger.tell(on({ safari: '26.1' }), '2026-12-26T10:00')
    ledger.tell(on({ safari: null, ubuntu: '24.04' }), '2026-12-26T10:01')
    ledger.tell(on({ safari: '26.1' }), '2026-12-26T10:02')

    expect(ledger.problem(1)?.ranOn).toEqual([
      { platform: 'safari', version: '26.1', errors: 2 },
      { platform: 'safari', version: null, errors: 1 },
      { platform: 'ubuntu', version: '24.04', errors: 1 },
    ])
  })
})

describe('a problem that the ledger knows of', () => {
  it('is there, or something is badly wrong', () => {
    const sql = memory()
    open(sql)

    expect(() => Problems.in(sql, { sentences: [] }).get(7)).toThrow('problem 7 is gone')
  })
})

// scope.md, "How long it keeps things": an error is kept for 30 days.
describe('after 30 days', () => {
  const begun = '2026-11-20T10:20'
  const thirtyDaysLater = at('2026-12-20T10:20')

  it('only how many errors there were is left, and not when they came', () => {
    const sql = memory()
    const ledger = open(sql)
    ledger.tell({ runs: 1, errors: [gone] }, begun)
    ledger.tell({ runs: 1, errors: [gone] }, '2026-11-20T10:50')
    ledger.tell({ runs: 1, errors: [gone] }, '2026-11-20T11:10')
    ledger.tell({ version: '4.9.0', runs: 1, errors: [gone] }, '2026-12-20T09:00')
    ledger.sweep(at('2026-12-20T11:30'))

    expect(sql.run('SELECT version, began, came FROM errors ORDER BY version')).toEqual([
      { version: '4.8.1', began: 0, came: 3 },
      { version: '4.9.0', began: at('2026-12-20T09:00'), came: 1 },
    ])
    expect(ledger.problem(1)).toMatchObject({ first: at(begun), errors: 4 })
    expect(fared(ledger, 1)).toEqual([{ '4.8.1': '3/3' }, { '4.9.0': '1/1' }])
  })

  it('goes on from there when the error comes again, and forgets that in its turn', () => {
    const sql = memory()
    const ledger = open(sql)
    ledger.tell({ errors: [gone] }, begun)
    ledger.sweep(thirtyDaysLater)
    ledger.tell({ errors: [gone] }, '2026-12-20T10:30')
    ledger.tell({ errors: [gone] }, '2026-12-20T10:40')

    expect(ledger.problem(1)?.errors).toBe(3)

    ledger.sweep(at('2027-01-20T00:00'))
    expect(ledger.problem(1)?.errors).toBe(3)
    expect(sql.run('SELECT began, came FROM errors')).toEqual([{ began: 0, came: 3 }])
  })

  it('goes what it ran on, once that had no error for so long', () => {
    const ledger = open()
    ledger.tell(on({ safari: '26.0' }), begun)
    ledger.tell(on({ safari: '26.1' }), begun)
    ledger.tell(on({ safari: '26.1' }), '2026-12-01T10:00')
    ledger.sweep(thirtyDaysLater)

    expect(ledger.problem(1)?.ranOn).toEqual([{ platform: 'safari', version: '26.1', errors: 2 }])
  })

  it('is told when the next has to go, so that nothing stays for want of a message', () => {
    const ledger = open()
    expect(ledger.sweep(at(begun))).toBeNull()
    expect(ledger.take(JSON.stringify({ ...visit, errors: [gone] }), at(begun))).toEqual({
      counted: true,
      toForget: true,
      toTell: false,
      unmapped: null,
      leftOut: [],
    })

    ledger.tell({ errors: [gone] }, begun)
    ledger.tell(on({ safari: '26.1' }), '2026-11-25T10:00')

    expect(ledger.sweep(at('2026-11-26T00:00'))).toBe(thirtyDaysLater)
    expect(ledger.sweep(thirtyDaysLater - 1)).toBe(thirtyDaysLater)
    expect(ledger.sweep(thirtyDaysLater)).toBe(at('2026-12-25T10:00'))
    expect(ledger.sweep(at('2026-12-25T10:00'))).toBeNull()
  })
})
