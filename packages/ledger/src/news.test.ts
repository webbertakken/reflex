import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const start = Date.parse('2026-12-01T00:00:00Z')

const vocabulary = {
  users: 'visits',
  steps: Array.from({ length: 20 }, (_, page) => `/page/${page}`),
  sentences: [
    { words: "can't load [file]", owner: 'project', repair: 'a file that is gone' },
    { words: 'not your file: [file]', owner: 'user' },
  ],
}

const agent = 'mender-1'
const gone = (page: number) => ({ step: `/page/${page}`, words: "can't load [file]" })

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), start - 40 * DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  return {
    ...kept,
    visit: (now: number, errors: object[] = [], version = '1.0.0') => {
      const message = { place: 'browser', version, by: 'person', runs: 1, errors }
      expect(kept.take(JSON.stringify(message), now)).toMatchObject({ counted: true })
    },
    repair: (number: number, version: string, now: number) => {
      kept.decide(number, 'repair', now)
      kept.act(number, { does: 'take', agent }, now)
      kept.act(number, { does: 'done', agent, version }, now)
    },
    /** The numbers of the problems in each state, as the first page tells of them. */
    numbers: (since: number, now: number, most = 10) =>
      Object.fromEntries(
        Object.entries(kept.news(since, now, most).problems)
          .filter(([, { all }]) => all > 0)
          .map(([state, { first }]) => [state, first.map(({ number }) => number)]),
      ),
  }
}

describe('the news of a project', () => {
  it('is that nothing ever came, before its first message', () => {
    const news = open().news(start, start, 10)

    expect(news).toMatchObject({ users: 'visits', lastMessage: null, came: 0, trusts: [] })
    expect(news.pulse.ran.concat(news.pulse.errors)).toEqual(Array.from({ length: 48 }, () => 0))
  })

  it('tells when the last message came, whichever place or version it came from', () => {
    const ledger = open()
    ledger.visit(start + 10 * MINUTE)
    ledger.take('{"place":"machine","version":"1.0.4","by":"pipeline"}', start + 20 * MINUTE)
    // A new problem begins a stretch of its own, in its own place alone.
    ledger.visit(start + 15 * MINUTE, [gone(1)])

    expect(ledger.news(start, start + HOUR, 10).lastMessage).toBe(start + 20 * MINUTE)
  })

  it('takes no test for a message, and says when one came where nothing else did', () => {
    const ledger = open()
    const check = (now: number, version = '1.0.0') =>
      ledger.take(JSON.stringify({ place: 'browser', version, by: 'test', runs: 1 }), now)
    const heard = () => {
      const { lastMessage, onlyChecked } = ledger.news(start, start + 9 * HOUR, 10)
      return { lastMessage, onlyChecked }
    }
    check(start + MINUTE)
    check(start + 2 * MINUTE, '0.9.0')
    expect(heard()).toEqual({ lastMessage: null, onlyChecked: start + 2 * MINUTE })

    ledger.visit(start + HOUR)
    check(start + 5 * HOUR)
    check(start + 6 * HOUR, '1.0.1')
    expect(heard()).toEqual({ lastMessage: start + HOUR, onlyChecked: undefined })

    ledger.visit(start + 6 * HOUR + MINUTE)
    expect(heard().lastMessage).toBe(start + 6 * HOUR + MINUTE)
  })

  it('counts what came, what was proven and what did not hold since a moment', () => {
    const ledger = open()
    ledger.visit(start, [gone(1)])
    ledger.visit(start + HOUR, [gone(2)])
    ledger.repair(1, '1.0.1', start + HOUR)
    ledger.visit(start + 2 * HOUR, [gone(1)], '1.0.1')

    expect(ledger.news(start + 1, start + 2 * HOUR, 10)).toMatchObject({
      came: 1,
      proven: 0,
      failed: 1,
    })
  })
})

// docs/specs/008-tasks/tasks.md, "The way in for agents"
describe('the queue', () => {
  it('has every task that is open, and nothing else', () => {
    const ledger = open()
    const month = { month: 2026 * 12 + 10, name: 'used' } as const
    ledger.visit(start - DAY)
    ledger.visit(start, [1, 2, 3, 4, 5, 6].map(gone))
    for (const number of [2, 3, 4, 5]) ledger.decide(number, 'repair', start)
    ledger.act(3, { does: 'take', agent }, start)
    ledger.act(4, { does: 'take', agent }, start)
    const question = { words: 'Which mirror?', choices: ['Ours', 'Theirs'], pick: 0 }
    ledger.act(4, { does: 'ask', agent, question }, start)
    ledger.repair(5, '1.0.1', start)
    ledger.decide(6, 'only count', start)
    ledger.askWhy({ problem: 1, name: 'errors' }, start)
    ledger.askWhy(month, start)
    ledger.actOnWhy(month, { does: 'take', agent }, start)
    ledger.askWhy({ problem: 1, name: 'versions' }, start)
    const answer = { does: 'answer', agent, words: 'There is one.' } as const
    ledger.actOnWhy({ problem: 1, name: 'versions' }, { does: 'take', agent }, start)
    ledger.actOnWhy({ problem: 1, name: 'versions' }, answer, start)

    const { users, repairs, whys } = ledger.queue(start + 40 * DAY)
    expect(users).toBe('visits')
    expect(repairs.map(({ number, task }) => [number, task.state])).toEqual([
      [2, 'waiting'],
      [3, 'in hand'],
      [4, 'in hand'],
    ])
    expect(repairs[0]).toMatchObject({ step: '/page/2', rate: { errors: 0 } })
    expect(whys.map(({ fact, task }) => [fact.name, task.state])).toEqual([
      ['errors', 'waiting'],
      ['used', 'in hand'],
    ])
  })
})

describe('the problems that a page tells of', () => {
  it('stand by what is asked of a person, or goes on without one', () => {
    const ledger = open()
    const now = start + 5 * HOUR
    for (const page of [1, 2, 3, 4, 5, 6, 7]) {
      ledger.visit(start, [gone(page)])
      ledger.visit(start + page, [gone(page)])
    }
    ledger.decide(2, 'only count', start + HOUR)
    ledger.decide(3, 'repair', start + HOUR)
    ledger.decide(4, 'repair', start + HOUR)
    ledger.act(4, { does: 'take', agent }, start + HOUR)
    ledger.decide(5, 'repair', start + HOUR)
    ledger.act(5, { does: 'take', agent }, start + HOUR)
    const question = { words: 'Wait?', choices: ['Yes', 'No'], pick: 0 }
    ledger.act(5, { does: 'ask', agent, question }, start + HOUR)
    ledger.repair(6, '1.0.6', start + HOUR)
    ledger.repair(7, '1.0.7', start + HOUR)
    ledger.visit(start + 2 * HOUR, [gone(7)], '1.0.7')

    expect(ledger.numbers(start, now)).toEqual({
      new: [1],
      asking: [5],
      back: [7],
      repaired: [6],
      'in hand': [4],
      waiting: [3],
    })

    ledger.act(5, { does: 'choose', choice: 0 }, start + 3 * HOUR)
    ledger.visit(start + 3 * HOUR, [], '1.0.8')
    expect(ledger.numbers(start, now)).toMatchObject({ 'in hand': [4, 5], repaired: [6] })
  })

  it('are told as proven to whoever was away since, the last one first', () => {
    const ledger = open()
    const prove = (number: number, visits: number, now: number) => {
      ledger.repair(number, `1.0.${number}`, now)
      for (let nth = 0; nth < visits; nth++) ledger.visit(now + nth, [], `1.0.${number}`)
      ledger.settle(now + HOUR)
    }
    for (let nth = 0; nth < 5; nth++) ledger.visit(start + nth, [gone(1)])
    for (let nth = 0; nth < 5; nth++) ledger.visit(start + DAY + nth, [gone(2)])
    for (let nth = 0; nth < 5; nth++) ledger.visit(start + DAY + nth, [gone(3)])
    prove(2, 60, start + DAY + HOUR)
    prove(3, 400, start + DAY + 3 * HOUR)
    prove(1, 1000, start + 2 * DAY)

    const now = start + 3 * DAY
    expect(ledger.numbers(start, now)).toEqual({ proven: [1, 3, 2] })
    expect(ledger.numbers(start + 2 * DAY, now)).toEqual({ proven: [1] })
    expect(ledger.numbers(now, now)).toEqual({})
  })

  it('stand in the order in which they came when they cost the same', () => {
    const ledger = open()
    ledger.visit(start, [gone(3), gone(1), gone(2)])

    expect(ledger.numbers(start, start + DAY)).toEqual({ new: [1, 2, 3] })
  })

  it('are none of its users, and none that is forgotten', () => {
    const ledger = open()
    ledger.visit(start, [{ step: '/page/1', words: 'not your file: [file]' }])
    ledger.visit(start, [gone(2)])
    ledger.visit(start, [gone(3)])
    ledger.repair(3, '1.0.1', start)
    ledger.visit(start + HOUR, [gone(3)], '1.0.1')
    expect(ledger.numbers(start, start + DAY)).toEqual({ new: [2], back: [3] })

    ledger.sweep(start + 31 * DAY)
    expect(ledger.numbers(start, start + 31 * DAY)).toEqual({})
  })

  it('stand by what waiting costs, and no more of them than asked for', () => {
    const ledger = open()
    const now = start + 10 * DAY
    const tell = (page: number, from: number, errors: number, every: number) => {
      for (let nth = 0; nth < errors; nth++) ledger.visit(from + nth * every, [gone(page)])
    }
    // Two a day since long ago, one an hour since yesterday, and ten in the last hour.
    tell(1, start, 20, 12 * HOUR)
    tell(2, now - 24 * HOUR, 24, HOUR)
    tell(3, now - HOUR, 10, 5 * MINUTE)

    expect(ledger.numbers(start, now)).toEqual({ new: [3, 2, 1] })

    const { new: waiting } = ledger.news(start, now, 2).problems
    expect([waiting.all, waiting.first.map(({ number }) => number)]).toEqual([3, [3, 2]])
  })

  it('stand in the order in which they came when they cost the same', () => {
    const ledger = open()
    for (let nth = 0; nth < 2; nth++) ledger.visit(start, [gone(1), gone(2), gone(3)])

    expect(ledger.numbers(start, start + HOUR)).toEqual({ new: [1, 2, 3] })
  })

  // The first error only starts the clock, as in a proof.
  it.each([
    ['one that came once', [20 * DAY], { errors: 0, during: 20 * DAY, silentFor: 20 * DAY - HOUR }],
    [
      'the last day, when there were some',
      [0, 39 * DAY + HOUR],
      { errors: 1, during: DAY, silentFor: 22 * HOUR, pause: 39 * DAY },
    ],
    [
      'the last 30 days, when there were none',
      [0, 20 * DAY],
      { errors: 1, during: 30 * DAY, silentFor: 20 * DAY - HOUR, pause: 20 * DAY - HOUR },
    ],
    [
      'a last day that began with it',
      [39 * DAY, 39.5 * DAY],
      { errors: 1, during: DAY, silentFor: 11 * HOUR, pause: 11 * HOUR },
    ],
    [
      'all its time, when it is younger',
      [39.5 * DAY, 39.75 * DAY],
      { errors: 1, during: DAY / 2, silentFor: 5 * HOUR, pause: 5 * HOUR },
    ],
    // Ten errors in a second say nothing of the hours to come.
    [
      'an hour, however young it is',
      [40 * DAY - 2, 40 * DAY - 1, 40 * DAY],
      { errors: 2, during: HOUR, silentFor: 0, goesOn: true },
    ],
  ])('are told with how often they come: %s', (_, moments, rate) => {
    const ledger = open()
    const errors = moments.map((moment) => start + moment)
    for (const moment of errors) ledger.visit(moment, [gone(1)])
    const now = start + 40 * DAY

    expect(ledger.news(start, now, 10).problems.new.first[0]?.rate).toEqual({
      goesOn: false,
      ...rate,
    })
  })

  // docs/specs/007-problems/problems.md, "What goes on"
  it('begin with what goes on, and are counted by that', () => {
    const ledger = open()
    const [now, burst] = [start + DAY, start + 12 * HOUR]
    for (let nth = 0; nth < 40; nth++) ledger.visit(burst + nth, [gone(1)])
    for (const hour of [1, 7, 13, 19, 23]) ledger.visit(start + hour * HOUR, [gone(2)])

    const { problems, pressing } = ledger.news(start, now, 10)

    expect(problems.new.first.map(({ rate }) => rate.goesOn)).toEqual([true, false])
    expect(pressing).toEqual({ new: 1, back: 0 })
  })

  // Eleven errors, five of them 14 hours later, and two with a restart: they were quiet before.
  it('go on while they are quiet for no longer than before they came back', () => {
    const ledger = open()
    const burst = (hour: number, many: number, version: string) => {
      for (let nth = 0; nth < many; nth++)
        ledger.visit(start + hour * HOUR + nth, [gone(1)], version)
    }
    burst(0, 11, '1.0.0')
    burst(15, 5, '1.0.1')
    burst(18, 2, '1.0.2')
    const goesOnAfter = (hours: number): number => {
      const { pressing, problems } = ledger.news(start, start + (19 + hours) * HOUR, 10)
      expect(problems.new.first[0]?.rate).toMatchObject({
        silentFor: hours * HOUR,
        pause: 14 * HOUR,
      })
      return pressing.new
    }

    expect([goesOnAfter(3), goesOnAfter(4.9)]).toEqual([1, 1])
  })

  // docs/specs/007-problems/problems.md, "What hits very few"
  it('put what hits very few behind what more people meet, and do not count it as pressing', () => {
    const ledger = open()
    const [now, few, many] = [start + 9 * HOUR, gone(1), gone(2)]
    const requests = (hour: number, version: string, runs: number, errors: object[]) =>
      ledger.take(
        JSON.stringify({ place: 'server', version, by: 'person', runs, errors }),
        start + hour * HOUR,
      )
    for (const hour of [0, 2, 4, 6, 8]) {
      expect(requests(hour, '1.0.0', 1500, [few])).toMatchObject({ counted: true })
    }
    for (const hour of [0.5, 4.5, 8.5]) requests(hour, '1.0.1', 10, [many])

    const { problems, pressing } = ledger.news(start, now, 10)

    expect(problems.new.first.map(({ rate }) => rate.goesOn)).toEqual([true, true])
    expect(problems.new.first.map(({ number }) => number)).toEqual([2, 1])
    expect(pressing).toEqual({ new: 1, back: 0 })
  })

  it('no longer count as going on what only an older version still has', () => {
    const ledger = open()
    const visits = (many: number, from: number, errors: object[], version: string) => {
      for (let nth = 0; nth < many; nth++) ledger.visit(from + nth * 1000, errors, version)
    }
    visits(10, start, [gone(1)], '1.0.0')
    expect(ledger.news(start, start + HOUR, 10).pressing.new).toBe(1)

    visits(40, start + 5 * MINUTE, [], '1.0.1')
    expect(ledger.news(start, start + HOUR, 10).pressing.new).toBe(0)
  })
})

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('the problems of a project on its own page', () => {
  it('are told apart from those that nobody is asked to repair', () => {
    const ledger = open()
    ledger.visit(start, [{ step: '/page/1', words: 'not your file: [file]' }])
    ledger.visit(start, [gone(2), gone(3), gone(4)])
    ledger.visit(start + HOUR, [gone(3)])
    ledger.decide(2, 'only count', start)
    ledger.decide(3, 'only count', start)
    ledger.decide(4, 'repair', start)

    const { news, onlyCounted } = ledger.project(start + DAY, 2)

    expect(news.problems.waiting).toMatchObject({ all: 1, first: [{ number: 4 }] })
    expect(news.problems.new).toEqual({ all: 0, first: [] })
    expect(onlyCounted).toMatchObject({ all: 3, first: [{ number: 3 }, { number: 1 }] })
  })

  it('go once no error of theirs came for 30 days', () => {
    const ledger = open()
    ledger.visit(start, [gone(1), { step: '/page/2', words: 'not your file: [file]' }])
    ledger.decide(1, 'only count', start)

    expect(ledger.project(start + 29 * DAY, 9).onlyCounted.all).toBe(2)
    expect(ledger.project(start + 31 * DAY, 9).onlyCounted.all).toBe(0)
  })

  it('are told as proven for 30 days', () => {
    const ledger = open()
    for (let nth = 0; nth < 5; nth++) ledger.visit(start + nth, [gone(1)])
    ledger.repair(1, '1.0.1', start + HOUR)
    for (let nth = 0; nth < 60; nth++) ledger.visit(start + HOUR + nth, [], '1.0.1')
    ledger.settle(start + 2 * HOUR)

    const provenAfter = (days: number) =>
      ledger.project(start + 2 * HOUR + days * DAY, 9).news.problems.proven.all
    expect([provenAfter(29), provenAfter(31)]).toEqual([1, 0])
  })
})
