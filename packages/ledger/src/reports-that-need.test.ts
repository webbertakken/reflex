import { describe, expect, it } from 'vitest'
import { ada, agent, ben, DAY, done, now, open, take, tell } from './reported.ts'

const question = { words: 'Which day?', choices: ['Today', 'The last one'], pick: 1 }

const numbersIn = ({ first }: { readonly first: readonly { readonly number: number }[] }) =>
  first.map(({ number }) => number)

const opened = () => {
  const its = open()
  const inNews = (most = 9) => its.news(now - DAY, now, most).reports
  const asking = () => numbersIn(inNews().asking)
  return { ...its, inNews, asking }
}

// docs/specs/016-reports/reports.md, "Whose turn it is"
describe('a report that needs a person', () => {
  it('does until somebody chose, and again once that is taken back', () => {
    const { send, reports, asking } = opened()
    send()
    send()
    send()
    expect(asking()).toEqual([3, 2, 1])

    reports.decide(1, 'leave', now)
    reports.decide(2, 'repair', now)
    expect(asking()).toEqual([3])

    reports.decide(1, 'undo', now)
    reports.decide(2, 'undo', now)
    expect(asking()).toEqual([3, 2, 1])
  })

  it('does no more once it was answered, and does again when it came back', () => {
    const { send, visit, end, star, asking } = opened()
    visit('1.4.3', now)
    send()
    end(1)
    send()
    expect(asking()).toEqual([2])

    star(1, 2)
    expect(asking()).toEqual([2])
    star(1, 2, 'It still jumps.')
    expect(asking()).toEqual([1, 2])
    star(1, 4)
    expect(asking()).toEqual([2])
  })

  it('does so first when its agent asks something', () => {
    const { send, act, reports, asking, inNews } = opened()
    send()
    send()
    reports.decide(1, 'repair', now)
    act(1, take)
    reports.decide(2, 'repair', now)
    expect(numbersIn(inNews()['in hand'])).toEqual([1])
    expect(numbersIn(inNews().waiting)).toEqual([2])
    reports.decide(2, 'undo', now)

    act(1, { does: 'ask', agent, question })
    expect(asking()).toEqual([1, 2])
    expect(inNews()['in hand']).toEqual({ all: 0, first: [] })
    expect(inNews(1).asking).toMatchObject({ all: 2, first: [{ number: 1 }] })
  })

  it('is on the page of its project as well', () => {
    const { send, project } = opened()
    send()

    expect(project(now, 9).news.reports.asking.all).toBe(1)
  })
})

// "The answer"
describe('the answer of a person', () => {
  it('ends a report without an agent, and takes it off the queue', () => {
    const { send, visit, reports, asking, seen, queue } = opened()
    visit('1.4.3', now)
    send()
    reports.decide(1, 'repair', now)

    const said = { words: ` ${tell} `, version: '1.4.3', points: 2 }
    expect(reports.answer(1, said, now)).toEqual({ done: true })
    expect(queue(now).reports).toEqual([])
    expect(asking()).toEqual([])
    expect(seen()).toMatchObject({
      points: { all: 2 },
      reports: [{ stands: 'done', answers: [{ words: tell }] }],
    })
  })

  it('may be that it will not be done, and ends one that was left', () => {
    const { send, reports, seen, report } = opened()
    send()
    reports.decide(1, 'leave', now)
    reports.answer(1, { words: 'It is meant so.', version: null }, now)

    expect(report(1)?.report.isLeft).toBe(false)
    expect(seen().reports[0]).toMatchObject({ stands: 'declined', points: 0 })
  })

  it('names another version when that was the wrong one', () => {
    const { send, visit, reports, stands, seen } = opened()
    visit('1.4.3', now)
    send()
    reports.answer(1, { words: tell, version: '1.4.4' }, now)
    expect(stands(1)).toBe('looking')

    reports.answer(1, { words: tell, version: '1.4.3' }, now)
    expect(stands(1)).toBe('done')
    expect(seen().reports[0]?.answers).toHaveLength(1)
  })

  it('is refused without words, by a version that is none, and while an agent has it', () => {
    const { send, act, reports } = opened()
    send()
    const said = { words: tell, version: '1.4.3' }

    expect(reports.answer(9, said, now)).toEqual({ refused: 'there is no report 9' })
    expect(reports.answer(1, { ...said, words: ' ' }, now)).toHaveProperty('refused')
    expect(reports.answer(1, { ...said, version: 'soon' }, now)).toHaveProperty('refused')
    expect(reports.answer(1, { ...said, points: 4 }, now)).toHaveProperty('refused')
    reports.decide(1, 'repair', now)
    act(1, take)
    expect(reports.answer(1, said, now)).toEqual({ refused: 'an agent has it' })
  })
})

describe('a report that somebody looks at', () => {
  it('tells what was done about it, and which version is the newest', () => {
    const { send, visit, end, report } = opened()
    send()
    expect(report(1)).toMatchObject({ history: [], newest: null })
    expect(report(2)).toBeNull()

    visit('1.4.2', now - DAY)
    visit('1.4.3', now)
    end(1)
    expect(report(1)).toMatchObject({
      newest: '1.4.3',
      history: [{ did: { does: 'put', byItself: false } }, { did: take }, { did: done }],
    })
  })
})

describe('the list of all reports', () => {
  it('has the newest first, and goes on before the last one that was shown', () => {
    const { send, reports } = opened()
    for (let nth = 0; nth < 3; nth++) send()
    const asked = { words: [], before: null, most: 2 }

    expect(reports.list(asked)).toMatchObject({
      all: 3,
      hasMore: true,
      reports: [{ number: 3 }, { number: 2 }],
    })
    expect(reports.list({ ...asked, before: 2 })).toMatchObject({
      all: 3,
      hasMore: false,
      reports: [{ number: 1 }],
    })
  })

  it('finds one by the words, the name and the number of it', () => {
    const { send, reports } = opened()
    send({ title: 'The timetable jumps' })
    send({ title: 'A dark theme', details: 'For the 100 % night', reporter: ben })
    const by = (...words: string[]) => reports.list({ words, before: null, most: 9 }).reports

    expect(by('TIMETABLE', ada.name)).toMatchObject([{ number: 1 }])
    expect(by('100 %')).toMatchObject([{ number: 2 }])
    expect(by('ben')).toMatchObject([{ number: 2 }])
    expect(by('timetable', 'ben')).toEqual([])
  })
})
