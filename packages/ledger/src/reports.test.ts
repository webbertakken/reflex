import type { Act } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const now = Date.parse('2026-12-31T08:00:00Z')

const ada = { id: 'u_81f2', name: 'Ada', kind: 'account' } as const
const ben = { id: 'u_ben', name: 'Ben', kind: 'guest' } as const

const JPEG = [0xff, 0xd8, 0xff, 1]
const picture = {
  data: `data:image/jpeg;base64,${new Uint8Array(JPEG).toBase64()}`,
  source: 'captured',
}
const after = { type: 'image/webp', bytes: new Uint8Array([1, 2]) } as const

const agent = 'mender-1'
const tell = 'It now stays on the day you chose.'
const take = { does: 'take', agent } as const
const done = { does: 'done', agent, version: '1.4.3', tell } as const
const decline = { does: 'decline', agent, tell: 'It is as it should be.' } as const

const open = () => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false })
  ledger.publish(JSON.stringify({ users: 'visits', steps: ['/start'] }), now - 9 * DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  let nth = 0
  const send = (told: object = {}, at = now, most = Infinity) => {
    nth += 1
    const words = { id: `report-${nth}`, kind: 'bug', title: `Report ${nth}`, reporter: ada }
    return kept.takeReport(JSON.stringify({ ...words, ...told }), at, most)
  }
  const visit = (version: string, at: number) =>
    kept.take(JSON.stringify({ place: 'browser', version, by: 'person', runs: 1 }), at)
  const act = (number: number, does: Act, at = now, its: typeof after | null = null) =>
    kept.reports.act(number, { act: does, picture: its }, at)
  const star = (
    number: number,
    given: number,
    words: string | null = null,
    at = now,
    of: string = ada.id,
  ) => kept.reports.star(number, JSON.stringify({ of, given, words }), at)
  const seen = (of: string = ada.id) => kept.reportsOf(of, 'mona/harbour')
  const stands = (number: number) => kept.report(number)?.stands

  /** Has an agent end it. */
  const end = (number: number, at = now, does: Act = done) => {
    kept.reports.decide(number, 'repair', at)
    act(number, take, at)
    return act(number, does, at)
  }
  return { ...kept, sql, ledger, send, visit, act, star, seen, stands, end }
}

// docs/specs/016-reports/reports.md, "How it comes in"
describe('a report that comes in', () => {
  it('is there once, however often it is sent', () => {
    const { send, seen } = open()

    expect(send({ id: 'the-first' })).toEqual({ number: 1, isNew: true, toTell: false })
    expect(send({ id: 'the-first' })).toEqual({ number: 1, isNew: false, toTell: false })
    expect(send()).toMatchObject({ number: 2 })
    expect(seen().reports.map(({ number }) => number)).toEqual([2, 1])
  })

  it('is refused whole when it is wrong', () => {
    const { send, seen } = open()

    expect(send({ kind: 'praise' })).toEqual({ refused: 'kind has to be bug or idea' })
    expect(seen().reports).toEqual([])
  })

  it('counts as ten messages, and one with a picture as a hundred', () => {
    const { send, uses } = open()

    send()
    expect(uses(now).messages.came).toBe(10)
    send({ picture })
    expect(uses(now).messages.came).toBe(110)
    expect(send({}, now, 110)).toEqual({ tooMany: 'this month' })
    expect(uses(now).messages.refused).toBe(1)
  })

  it('comes from a guest 20 times a day, and again the next day', () => {
    const { send } = open()
    for (let nth = 0; nth < 20; nth++) send({ reporter: ben })

    expect(send({ reporter: ben })).toEqual({ tooMany: 'of one reporter' })
    expect(send()).toHaveProperty('number')
    expect(send({ reporter: ben }, now + DAY)).toHaveProperty('number')
  })

  it('keeps all that was told, for whoever repairs it', () => {
    const { send, report } = open()
    const told = {
      details: 'I chose Saturday.',
      version: '1.4.2',
      page: '/timetable',
      context: [['Dialog', 'Settings']],
      errors: [{ at: '2026-12-31T07:59:00Z', said: 'TypeError' }],
    }
    send({ ...told, picture })

    expect(report(1)).toEqual({
      ...told,
      number: 1,
      id: 'report-1',
      kind: 'bug',
      title: 'Report 1',
      reporter: ada,
      at: now,
      changed: now,
      stands: 'received',
      isSettled: false,
      points: 0,
      picture: 'captured',
      answers: [],
      task: null,
      isLeft: false,
    })
    expect(report(2)).toBeNull()
  })
})

// "Whose turn it is"
describe('a report on the queue', () => {
  it('goes there when a person says so, and an agent takes it', () => {
    const { send, reports, act, queue, untold, seen, stands } = open()
    send()
    expect(act(1, take)).toEqual({ refused: 'it is not on the queue' })

    expect(reports.decide(1, 'repair', now)).toEqual({ done: true })
    expect(reports.decide(1, 'repair', now)).toEqual({ done: true })
    expect(queue(now).reports).toMatchObject([
      { number: 1, kind: 'bug', title: 'Report 1', at: now, task: { asks: 'report' } },
    ])
    expect(untold()).toEqual([{ id: 1, put: now, users: 'visits', report: 1 }])
    expect(stands(1)).toBe('received')

    expect(seen().reports[0]?.stands).toBe('received')
    expect(act(1, take)).toMatchObject({ task: { state: 'in hand' } })
    expect(stands(1)).toBe('looking')
    expect(seen().reports[0]?.stands).toBe('looking')
    expect(act(1, { ...done, agent: 'mender-2' })).toEqual({ refused: 'another agent has it' })
    expect(reports.decide(1, 'repair', now)).toEqual({ refused: 'an agent has it' })
    expect(reports.decide(1, 'leave', now)).toEqual({ refused: 'it is on the queue' })
    expect(reports.decide(1, 'undo', now)).toEqual({ refused: 'an agent has it' })
  })

  it('may be taken back or left, and asked for again', () => {
    const { send, report, reports, queue } = open()
    send()
    send({ picture: { ...picture, source: 'uploaded' } })
    expect(report(2)?.picture).toBe('uploaded')
    expect(reports.decide(1, 'undo', now)).toEqual({ refused: 'nobody decided about it' })
    reports.decide(1, 'repair', now)
    expect(reports.decide(1, 'undo', now)).toEqual({ done: true })
    expect(queue(now).reports).toEqual([])

    expect(reports.decide(1, 'leave', now)).toEqual({ done: true })
    expect(report(1)?.isLeft).toBe(true)
    expect(reports.decide(1, 'undo', now)).toEqual({ done: true })
    expect(report(1)?.isLeft).toBe(false)
  })

  it('says so when there is none with that number', () => {
    const { reports, act } = open()

    expect(act(7, take)).toEqual({ refused: 'there is no report 7' })
    expect(reports.decide(7, 'repair', now)).toEqual({ refused: 'there is no report 7' })
  })
})

// docs/specs/008-tasks/tasks.md, "Autofix"
describe('a report with autofix', () => {
  it('goes by itself when its reporter is signed in, once', () => {
    const { send, turnAutofix, reports, queue, visit } = open()
    turnAutofix('on', now)

    expect(send()).toMatchObject({ toTell: true })
    expect(send({ reporter: ben })).toMatchObject({ toTell: false })
    expect(queue(now).reports.map(({ number }) => number)).toEqual([1])

    reports.decide(1, 'undo', now)
    visit('1.4.2', now + HOUR)
    expect(queue(now).reports).toEqual([])
  })

  it('goes once it is turned on, unless a person left it', () => {
    const { send, reports, turnAutofix, queue } = open()
    send()
    send()
    reports.decide(1, 'leave', now)
    turnAutofix('on', now)

    expect(queue(now).reports.map(({ number }) => number)).toEqual([2])
  })

  it('goes at most 30 times a day, and the others follow', () => {
    const { send, turnAutofix, queue, visit } = open()
    turnAutofix('on', now)
    for (let nth = 0; nth < 32; nth++) send()
    expect(queue(now).reports).toHaveLength(30)

    expect(visit('1.4.2', now + DAY + HOUR)).toMatchObject({ toTell: true })
    expect(queue(now).reports).toHaveLength(32)
  })
})

// "The answer"
describe('the answer to a report', () => {
  it('waits until its version came out', () => {
    const { send, visit, end, seen, stands, reports } = open()
    visit('1.4.2', now)
    send()

    expect(end(1)).toMatchObject({ task: { state: 'told' }, waitsFor: '1.4.3' })
    expect(stands(1)).toBe('looking')
    expect(seen().reports[0]).toMatchObject({ stands: 'looking', answers: [], points: 0 })

    visit('1.4.2', now + HOUR)
    expect(stands(1)).toBe('looking')
    visit('1.4.4', now + 2 * HOUR)
    const at = new Date(now + 2 * HOUR).toISOString()
    expect(seen()).toMatchObject({
      points: { all: 1, bug: 1, idea: 0 },
      reports: [
        {
          stands: 'done',
          changed: at,
          points: 1,
          stars: null,
          answers: [{ by: 'mona/harbour', words: tell, at, hasPicture: false }],
        },
      ],
    })
    expect(reports.newsFor(ada.id, now + HOUR)).toBe(1)
    expect(reports.newsFor(ada.id, now + 2 * HOUR)).toBe(0)
    expect(reports.newsFor(ben.id, 0)).toBe(0)
  })

  it('is there at once when its version is out already, or nothing will be done', () => {
    const { send, visit, end, stands } = open()
    visit('1.4.3', now)
    send()
    send()

    expect(end(1)).not.toHaveProperty('waitsFor')
    expect(end(2, now, decline)).toMatchObject({ task: { version: null } })
    expect([stands(1), stands(2)]).toEqual(['done', 'declined'])
  })

  it('is out as well when somebody reports from that version', () => {
    const { send, end, stands } = open()
    send()
    end(1)
    send({ version: '1.4.4' })
    expect(stands(1)).toBe('looking')

    send({ version: '1.4.3' })
    expect(stands(1)).toBe('done')
  })

  it('is said by the name that the makers choose, or by what people call the project', () => {
    const { send, visit, end, seen, takeNames, takeFace } = open()
    visit('1.4.3', now)
    send()
    end(1)
    const by = () => seen().reports[0]?.answers[0]?.by

    takeFace(JSON.stringify({ name: 'The harbour' }))
    expect(by()).toBe('The harbour')
    takeNames(JSON.stringify({ names: [], groups: [], answersBy: 'Mona' }))
    expect(by()).toBe('Mona')
  })

  it('names another version when that was the wrong one, and more may follow it', () => {
    const { send, visit, end, act, seen, report } = open()
    visit('1.4.2', now)
    send()
    end(1)
    act(1, { ...done, version: '1.4.2', points: 2 })
    expect(report(1)?.answers).toMatchObject([{ version: '1.4.2', points: 2, out: now }])

    act(1, { ...done, version: '1.4.2', tell: 'It is faster too.' })
    expect(seen().reports[0]?.answers.map(({ words }) => words)).toEqual([
      tell,
      'It is faster too.',
    ])
  })

  it('may have a picture, which its reporter alone sees, once they can read it', () => {
    const { send, visit, end, act, reports, seen } = open()
    send({ picture })
    end(1)
    act(1, done, now, after)
    expect(reports.picture(1, 0, ada.id)).toEqual({
      type: 'image/jpeg',
      bytes: new Uint8Array(JPEG),
    })
    expect(reports.picture(1, 1, ada.id)).toBeNull()
    expect(reports.picture(1, 1, null)).toEqual(after)

    visit('1.4.3', now)
    expect(reports.picture(1, 1, ada.id)).toEqual(after)
    expect(reports.picture(1, 1, ben.id)).toBeNull()
    expect(reports.picture(1, 2, ada.id)).toBeNull()
    expect(seen().reports[0]).toMatchObject({ hasPicture: true, answers: [{ hasPicture: true }] })
  })
})

const answered = () => {
  const its = open()
  its.visit('1.4.3', now)
  its.send()
  its.end(1)
  return its
}

// "What the reporter says of it"
describe('the stars of a reporter', () => {
  it('settle a report', () => {
    const { star, seen, report } = answered()

    expect(star(1, 5, null, now + 1)).toEqual({ done: true })
    expect(star(1, 5, null, now + 2)).toEqual({ done: true })
    expect(report(1)?.isSettled).toBe(true)
    const at = new Date(now + 1).toISOString()
    expect(seen().reports[0]).toMatchObject({
      stands: 'done',
      points: 1,
      changed: at,
      stars: { given: 5, words: null, at },
    })
  })

  it('bring it back with words, take its points, and leave it for a person', () => {
    const { star, seen, reports, end, report } = answered()
    reports.decide(1, 'leave', now)
    star(1, 2, 'It still jumps.')

    expect(seen()).toMatchObject({ points: { all: 0 }, reports: [{ stands: 'back', points: 0 }] })
    expect(report(1)?.isLeft).toBe(false)

    end(1, now + 1, { ...done, tell: 'Now it does stay.', points: 3 })
    expect(seen()).toMatchObject({
      points: { all: 3 },
      reports: [{ stands: 'done', stars: null, answers: [{}, {}] }],
    })
  })

  it('are of the reporter alone, and of an answer', () => {
    const { star, send } = answered()
    send()

    expect(star(1, 5, null, now, ben.id)).toBeNull()
    expect(star(9, 5)).toBeNull()
    expect(star(2, 5)).toEqual({ refused: 'there is no answer yet' })
    expect(star(1, 6)).toEqual({ refused: 'given has to be 1 to 5' })
  })
})

// "How long"
describe('what is kept of a report', () => {
  it('is its picture for 90 days, and its words for a year, while its points stay', () => {
    const { send, visit, end, sweep, seen, reports } = open()
    visit('1.4.3', now)
    send({ picture })
    send({ kind: 'idea' })
    end(1)
    end(2, now, { ...done, points: 3 })
    send()

    expect(sweep(now)).toBe(now + 90 * DAY)
    sweep(now + 90 * DAY + 1)
    expect(reports.picture(1, 0, null)).toBeNull()
    expect(seen().reports).toHaveLength(3)

    expect(sweep(now + 365 * DAY + 1)).toBeNull()
    expect(seen()).toEqual({ points: { all: 4, bug: 1, idea: 3 }, reports: [] })
  })

  it('is nothing at all once its reporter leaves', () => {
    const { send, end, sql, seen, reports, queue } = open()
    send({ picture })
    end(1)
    send()
    reports.decide(2, 'repair', now)
    send({ reporter: ben })
    reports.forgetReporter(ada.id)

    expect(seen()).toEqual({ points: { all: 0, bug: 0, idea: 0 }, reports: [] })
    expect(seen(ben.id).reports).toHaveLength(1)
    expect(queue(now).reports).toEqual([])
    for (const table of ['tasks', 'acts', 'answers', 'report_pictures'])
      expect(sql.run(`SELECT * FROM ${table}`)).toEqual([])
  })

  it('is told 200 at a time, while all of its points count', () => {
    const { send, visit, end, seen } = open()
    visit('1.4.3', now)
    send()
    end(1)
    for (let nth = 0; nth < 200; nth++) send({}, now + DAY)

    expect(seen().reports).toHaveLength(200)
    expect(seen().points.all).toBe(1)
  })
})
