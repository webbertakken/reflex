import { describe, expect, it } from 'vitest'
import { after, agent, ben, DAY, done, HOUR, now, open, take, tell } from './reported.ts'

const met = {
  errors: [{ at: '2026-12-31T07:59:00Z', said: "TypeError: can't read 'day' of undefined" }],
}
const problem = { problem: 1 } as const
const report = (number: number) => ({ report: number }) as const
const repaired = { does: 'done', agent, version: '1.4.3' } as const

/** Two reports, of which the second goes with the first. */
const joined = (isNew = false) => {
  const its = open()
  its.visit('1.4.2', now)
  its.send()
  its.send({ reporter: ben })
  expect(its.reports.join(2, { to: report(1), isNew }, now)).toEqual({ done: true })
  const asking = () => its.news(now, now, 9).reports.asking.first.map(({ number }) => number)
  return { ...its, asking }
}

/** Problem 1, and a report that goes with it. */
const withProblem = () => {
  const its = open()
  its.fail('1.4.2', now - HOUR)
  its.send(met)
  its.reports.join(1, { to: problem, isNew: true }, now)
  const repair = (does: object = {}, at = now) => {
    its.decide(1, 'repair', at)
    its.act(1, take)
    expect(its.actOnProblem(take, at)).toHaveProperty('tells')
    return its.actOnProblem({ ...repaired, ...does }, at)
  }
  return { ...its, repair }
}

// docs/specs/016-reports/reports.md, "A report and its problem"
describe('a report that goes with another', () => {
  it('needs nobody by itself, and reads the same answer', () => {
    const { asking, visit, end, seen, report: at } = joined()
    expect(asking()).toEqual([1])
    expect(at(2)?.report.joined).toEqual(report(1))
    expect(at(1)?.others).toMatchObject([{ number: 2, reporter: ben }])

    visit('1.4.3', now)
    end(1)
    expect(seen().reports[0]).toMatchObject({ stands: 'done', points: 1 })
    expect(seen(ben.id).reports[0]).toMatchObject({
      stands: 'done',
      points: 0,
      answers: [{ words: tell }],
    })
  })

  it('earns a point for what only it told, and none when nothing is done', () => {
    const its = joined(true)
    its.visit('1.4.3', now)
    its.end(1)
    expect(its.seen(ben.id).points.all).toBe(1)

    const declined = joined(true)
    declined.reports.answer(1, { words: 'It is meant so.', version: null }, now)
    expect(declined.seen(ben.id)).toMatchObject({
      points: { all: 0 },
      reports: [{ stands: 'declined' }],
    })
  })

  it('is looked at while an agent has the other, and shows the same picture', () => {
    const { reports, act, visit, seen } = joined()
    visit('1.4.3', now)
    reports.decide(1, 'repair', now)
    act(1, take)
    expect(seen(ben.id).reports[0]?.stands).toBe('looking')

    act(1, done, now, after)
    expect(reports.picture(2, 1, ben.id)).toEqual(after)
  })

  it('reads at once what the other was told before', () => {
    const { visit, send, end, reports, seen } = open()
    visit('1.4.3', now)
    send()
    end(1)
    send({ reporter: ben })
    reports.join(2, { to: report(1), isNew: true }, now)

    expect(seen(ben.id).reports[0]).toMatchObject({ stands: 'done', points: 1 })
  })

  it('stands alone again when somebody says so, or its reporter does', () => {
    const { reports, asking, visit, end, star, report: at } = joined()
    expect(reports.decide(2, 'undo', now)).toEqual({ done: true })
    expect(asking()).toEqual([2, 1])

    reports.join(2, { to: report(1), isNew: false }, now)
    visit('1.4.3', now)
    end(1)
    expect(reports.decide(2, 'undo', now)).toEqual({ refused: 'it was answered already' })
    star(2, 1, 'Not here.', now, ben.id)
    expect(at(2)?.report).toMatchObject({ joined: null, stands: 'back' })
    expect(asking()).toEqual([2])
  })

  it('goes where that goes, and stands alone once its reporter left', () => {
    const { send, fail, reports, report: at } = joined()
    send()
    fail('1.4.2', now)
    reports.join(3, { to: report(2), isNew: false }, now)
    expect(at(3)?.report.joined).toEqual(report(1))

    reports.join(1, { to: problem, isNew: false }, now)
    expect([1, 2, 3].map((number) => at(number)?.report.joined)).toEqual([
      problem,
      problem,
      problem,
    ])
    send()
    send({ reporter: ben })
    reports.join(5, { to: report(4), isNew: false }, now)
    reports.forgetReporter('u_81f2')
    expect(at(5)?.report.joined).toBeNull()
  })

  it('is refused where it leads nowhere', () => {
    const { reports, act, send, end } = joined()
    const join = (number: number, to: Parameters<typeof reports.join>[1]['to']) =>
      reports.join(number, { to, isNew: false }, now)
    send()

    expect(join(9, report(1))).toEqual({ refused: 'there is no report 9' })
    expect(join(1, report(9))).toEqual({ refused: 'there is no report 9' })
    expect(join(1, report(2))).toEqual({ refused: 'that is the report itself' })
    expect(join(1, problem)).toEqual({ refused: 'there is no problem 1' })
    reports.decide(3, 'repair', now)
    act(3, take)
    expect(join(3, report(1))).toEqual({ refused: 'an agent has it' })
    act(3, done)
    expect(join(3, report(1))).toEqual({ refused: 'it was answered already' })
    end(1)
  })

  it('is joined by its agent, or taken off the queue by a person', () => {
    const { reports, act, send, queue, report: at } = joined()
    send()
    send()
    const join = { does: 'join', agent, to: report(1), isNew: false } as const
    for (const number of [3, 4]) reports.decide(number, 'repair', now)
    act(3, take)
    expect(act(3, { ...join, to: report(9) })).toHaveProperty('refused')
    expect(act(3, join)).toMatchObject({ task: { state: 'taken back' }, joined: report(1) })
    expect(at(3)?.history.at(-1)?.did).toEqual(join)
    reports.join(4, { to: report(1), isNew: false }, now)
    expect(queue(now).reports).toEqual([])
  })
})

describe('a report that goes with a problem', () => {
  it('is proposed by the known sentence in its errors, while that is open', () => {
    const { fail, send, report: at, decide } = open()
    send(met)
    expect(at(1)?.mayGoWith).toBeNull()
    fail('1.4.2', now)
    expect(at(1)?.mayGoWith).toBe(1)
    send()
    expect(at(2)?.mayGoWith).toBeNull()

    decide(1, 'close', now)
    expect(at(1)?.mayGoWith).toBeNull()
  })

  it('is told of on the pages of that problem', () => {
    const { whole, news, report: at } = withProblem()

    expect(at(1)?.mayGoWith).toBeNull()
    expect(whole(1, now)).toMatchObject({ wrote: [{ number: 1 }], problem: { wrote: 1 } })
    expect(news(now - DAY, now, 9).problems.new.first[0]?.wrote).toBe(1)
  })

  it('reads what its repair is ended with, which needs words for that', () => {
    const { repair, actOnProblem, seen, send, reports } = withProblem()
    expect(actOnProblem(take, now)).toHaveProperty('refused')
    send({ reporter: ben })
    expect(repair()).toEqual({
      refused: 'somebody wrote about it, so say what they read: --tell "<words>"',
    })
    reports.join(2, { to: problem, isNew: false }, now)
    expect(actOnProblem(repaired, now)).toEqual({
      refused: '2 people wrote about it, so say what they read: --tell "<words>"',
    })
    expect(seen().reports[0]?.stands).toBe('looking')
  })

  it('hears of another version of that repair by the same words', () => {
    const { repair, actOnProblem, seen, visit, reports, send } = withProblem()
    expect(repair({ tell: ' ' })).toHaveProperty('refused')
    expect(actOnProblem({ ...repaired, version: 'soon', tell }, now)).toHaveProperty('refused')
    expect(actOnProblem({ ...repaired, version: '1.4.4', tell }, now)).toMatchObject({ tells: 1 })
    expect(seen().reports[0]?.stands).toBe('looking')

    actOnProblem(repaired, now)
    visit('1.4.3', now)
    expect(seen().reports[0]).toMatchObject({
      stands: 'done',
      points: 1,
      answers: [{ words: tell }],
    })
    expect(actOnProblem({ ...repaired, agent: 'another' }, now)).toHaveProperty('refused')

    send({ reporter: ben })
    expect(reports.join(2, { to: problem, isNew: false }, now)).toEqual({
      refused: 'that is repaired in 1.4.3, so end this with that version',
    })
  })

  it('comes back with an error of that, and is answered again', () => {
    const { repair, actOnProblem, visit, fail, seen, star, report: at, news } = withProblem()
    repair()
    actOnProblem({ ...repaired, tell }, now)
    visit('1.4.3', now)
    fail('1.4.3', now + 1)
    fail('1.4.3', now + 2)

    expect(seen()).toMatchObject({ points: { all: 0 }, reports: [{ stands: 'back' }] })
    expect(news(now, now + 2, 9).reports.asking.all).toBe(0)
    expect(at(1)?.report.joined).toEqual(problem)

    repair({ tell, version: '1.4.4' }, now + 3)
    visit('1.4.4', now + 4)
    expect(seen().reports[0]).toMatchObject({ stands: 'done', answers: [{}, {}] })

    fail('1.4.4', now + 5)
    star(1, 5, 'It is fine here.', now + 6)
    expect(at(1)?.report.isSettled).toBe(true)
  })

  it('needs somebody again once nobody is asked to repair it', () => {
    const { decide, news, reports, report: at } = withProblem()
    decide(1, 'only count', now)

    expect(at(1)?.report.joined).toBeNull()
    expect(news(now, now, 9).reports.asking.all).toBe(1)
    expect(reports.join(1, { to: problem, isNew: false }, now)).toEqual({
      refused: 'nobody is asked to repair that, so nobody would answer here',
    })
  })
})
